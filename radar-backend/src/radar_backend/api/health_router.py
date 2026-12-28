# src/radar_backend/api/health_router.py

# --- Python Standard Library ---
from typing import Annotated, Final

# --- Third Party Libraries ---
from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import JSONResponse
import psycopg
import structlog

# --- App modules ---
from radar_backend.settings import Settings, get_settings

log: Final[structlog.stdlib.BoundLogger] = structlog.get_logger(__name__)

router = APIRouter(
    prefix='',
    tags=['Status'],
)


@router.get('/health')
async def get_status(
    request: Request,
    settings: Annotated[Settings, Depends(get_settings)],
) -> JSONResponse:
    """
    Check API health and verify PostgreSQL connectivity with ``SELECT 1``.

    :param request: Incoming HTTP request holding ``app.state.db_pool``.
    :param settings: Injected application settings.
    :return: JSON response with HTTP 200 when healthy or HTTP 503 when unconfigured or unavailable.
    """
    db_pool_ = getattr(request.app.state, 'db_pool', None)
    if db_pool_ is None:
        log.warning('health_check_unconfigured', database='unconfigured', version=settings.app_version)
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={'status': 'unhealthy', 'database': 'unconfigured', 'version': settings.app_version},
        )

    try:
        async with db_pool_.connection() as connection_:
            await connection_.execute('SELECT 1')
    except (psycopg.Error, OSError, TimeoutError) as e_:
        log.error('health_check_failed', error=repr(e_), version=settings.app_version)
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={'status': 'unhealthy', 'database': 'unavailable', 'version': settings.app_version},
        )

    log.info('health_check_completed', status='healthy', database='ok', version=settings.app_version)
    return JSONResponse(
        status_code=status.HTTP_200_OK,
        content={'status': 'healthy', 'database': 'ok', 'version': settings.app_version},
    )
