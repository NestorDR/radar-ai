# src/radar_backend/server.py

# --- Python Standard Library ---
from collections.abc import Awaitable, Callable
from contextlib import asynccontextmanager
from typing import Any, Final
from uuid import uuid4

# --- Third Party Libraries ---
from fastapi import FastAPI, Request, Response, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import psycopg
import structlog

# --- App modules ---
from radar_backend.api import health_router
from radar_backend.api.market import ratios_router, securities_router
from radar_backend.foundation.database import close_pool, open_pool
from radar_backend.logging import configure_logging
from radar_backend.settings import Settings, get_settings


class Server:
    """FastAPI server configuration and lifecycle setup."""

    def __init__(self, settings: Settings | None = None) -> None:
        """
        Initialize server settings, logging, and the FastAPI application instance.

        :param settings: Optional settings override; defaults to ``get_settings()``.
        """
        self.settings: Settings = settings if settings is not None else get_settings()
        # Configure logging here too so ASGI/worker startups that bypass __main__.py still use structlog.
        configure_logging(self.settings)
        self.log: Final[structlog.stdlib.BoundLogger] = structlog.get_logger(__name__)
        self.app: FastAPI = self._setup_fastapi()

    def _setup_fastapi(self) -> FastAPI:
        app_ = FastAPI(
            title='API - Radar',
            description='REST API for radar-ai quantitative analytics.',
            version=self.settings.app_version,
            lifespan=self.lifespan,
        )

        # Starlette wraps middlewares in LIFO order: registering request_id_middleware after CORS
        # makes it outermost so every response, including preflight and errors, gets X-Request-ID.
        self._register_routers(app_)
        self._register_exception_handlers(app_)
        self._register_cors_middleware(app_)
        self._register_request_id_middleware(app_)

        return app_

    @asynccontextmanager
    async def lifespan(self, app: FastAPI):
        """
        Manage application startup and shutdown resources on ``app.state``.

        :param app: FastAPI application instance.
        :raises RuntimeError: If startup fails while opening the database connection pool or unexpectedly.
        """
        app.state.db_pool = None
        app.state.settings = self.settings
        try:
            self.log.info('api_startup_started', app_version=self.settings.app_version)
            if self.settings.get_database_kwargs() is not None:
                app.state.db_pool = await open_pool(self.settings)
            else:
                self.log.info('database_pool_open_skipped')
            yield
        except ConnectionError as exc:
            raise RuntimeError('Application startup failed to establish database connection pool.') from exc
        except Exception as exc:
            self.log.critical('api_startup_failed', error=repr(exc), exc_info=exc)
            raise RuntimeError(f'Application startup failed due to an unexpected error: {exc!r}.') from exc
        finally:
            self.log.info('api_shutdown_started')
            await close_pool(app.state.db_pool)
            app.state.db_pool = None
            self.log.info('api_shutdown_completed')

    def _register_routers(self, app: FastAPI) -> None:
        app.include_router(health_router.router)
        app.include_router(ratios_router.router)
        app.include_router(securities_router.router)

        @app.get('/', tags=['Root'])
        async def read_root() -> dict[str, str]:
            return {
                'status': 'OK',
                'message': f'Welcome to the Radar API version {self.settings.app_version}!',
            }

    def _register_exception_handlers(self, app: FastAPI) -> None:
        @app.exception_handler(RequestValidationError)
        async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
            self.log.warning('request_validation_failed', errors=exc.errors())
            return JSONResponse(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                content=jsonable_encoder({'detail': 'Validation Error', 'errors': exc.errors()}),
            )

        @app.exception_handler(ConnectionError)
        async def db_connection_exception_handler(request: Request, exc: ConnectionError) -> JSONResponse:
            self.log.exception('database_connection_failed', error=repr(exc), exc_info=exc)
            return JSONResponse(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                content={'detail': 'Database service unavailable'},
            )

        @app.exception_handler(psycopg.Error)
        async def psycopg_exception_handler(request: Request, exc: psycopg.Error) -> JSONResponse:
            self.log.exception('database_error_failed', error=repr(exc), sqlstate=exc.sqlstate, exc_info=exc)
            return JSONResponse(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                content={'detail': 'Database service unavailable'},
            )

        @app.exception_handler(Exception)
        async def general_exception_handler(request: Request, exc: Exception) -> JSONResponse:
            request_id_ = getattr(request.state, 'request_id', None)
            log_kwargs_: dict[str, Any] = {'error': repr(exc), 'exc_info': exc}
            headers_: dict[str, str] | None = None
            if isinstance(request_id_, str) and request_id_:
                log_kwargs_['request_id'] = request_id_
                headers_ = {'X-Request-ID': request_id_}
            self.log.exception('request_handling_failed', **log_kwargs_)
            return JSONResponse(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                content={'detail': 'Unexpected server error'},
                headers=headers_,
            )

    def _register_cors_middleware(self, app: FastAPI) -> None:
        origins_ = [
            'http://localhost',
            'http://localhost:5173',
            'http://127.0.0.1',
            'http://127.0.0.1:5173',
        ]
        app.add_middleware(
            CORSMiddleware,
            allow_origins=origins_,
            allow_credentials=True,
            allow_methods=['*'],
            allow_headers=['*'],
            expose_headers=['X-Request-ID'],
        )
        self.log.info('cors_middleware_register_completed')

    def _register_request_id_middleware(self, app: FastAPI) -> None:
        @app.middleware('http')
        async def request_id_middleware(
            request: Request,
            call_next: Callable[[Request], Awaitable[Response]],
        ) -> Response:
            raw_header_ = request.headers.get('X-Request-ID', '').strip()
            request_id_ = raw_header_ or str(uuid4())
            request.state.request_id = request_id_
            structlog.contextvars.bind_contextvars(request_id=request_id_)
            try:
                response_ = await call_next(request)
            finally:
                structlog.contextvars.unbind_contextvars('request_id')
            response_.headers['X-Request-ID'] = request_id_
            return response_


def create_app(settings: Settings | None = None) -> FastAPI:
    """
    Create and return a configured FastAPI application instance.

    :param settings: Optional settings override; defaults to ``get_settings()``.
    :return: Configured ``FastAPI`` application instance.
    """
    return Server(settings=settings).app
