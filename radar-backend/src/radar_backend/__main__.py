# src/radar_backend/__main__.py

# --- Python Standard Library ---
import sys
from typing import Final

# --- Third Party Libraries ---
import structlog
import uvicorn

# --- App modules ---
from radar_backend.logging import configure_logging
from radar_backend.settings import Environment, get_settings

log: Final[structlog.stdlib.BoundLogger] = structlog.get_logger()


def main() -> None:
    """Start the FastAPI application with Uvicorn."""
    settings_ = get_settings()
    # Configure logging before uvicorn.run (log_config=None) so launcher and reloader logs use structlog.
    configure_logging(settings_)
    reload_enabled_ = settings_.app_env != Environment.PROD
    # On Windows without --reload, Uvicorn's "auto" loop selects ProactorEventLoop, which psycopg async rejects.
    loop_setting_ = 'asyncio:SelectorEventLoop' if sys.platform == 'win32' and not reload_enabled_ else 'auto'

    log.info(
        'uvicorn_server_start_started',
        radar_backend_host=settings_.radar_backend_host,
        radar_backend_port=settings_.radar_backend_port,
        app_env=settings_.app_env.value,
    )

    uvicorn.run(
        app='radar_backend.server:create_app',
        factory=True,
        host=settings_.radar_backend_host,
        port=settings_.radar_backend_port,
        loop=loop_setting_,
        log_level=settings_.log_level.lower(),
        reload=reload_enabled_,
        reload_dirs=['src/radar_backend'],
        log_config=None,
    )


if __name__ == '__main__':
    main()
