# tests/test__main__.py

# --- Python Standard Library ---
from unittest.mock import patch

# --- Third Party Libraries ---
import pytest

# --- App modules ---
from radar_backend.__main__ import main
from radar_backend.settings import Environment, Settings


@pytest.mark.parametrize(
    ('app_env', 'platform', 'expected_reload', 'expected_loop'),
    [
        (Environment.DEV, 'win32', True, 'auto'),
        (Environment.PROD, 'win32', False, 'asyncio:SelectorEventLoop'),
        (Environment.PROD, 'linux', False, 'auto'),
    ],
    ids=['dev_win32', 'prod_win32_selector_loop', 'prod_linux'],
)
def test_main_invokes_uvicorn_run(
    app_env: Environment,
    platform: str,
    expected_reload: bool,
    expected_loop: str,
) -> None:
    """GIVEN environment and platform WHEN main runs THEN uvicorn.run receives matching arguments."""
    settings_ = Settings(app_env=app_env, postgres_password=None, log_level='WARNING')

    with (
        patch('radar_backend.__main__.get_settings', return_value=settings_),
        patch('radar_backend.__main__.configure_logging') as configure_logging_mock_,
        patch('radar_backend.__main__.sys.platform', platform),
        patch('radar_backend.__main__.uvicorn.run') as uvicorn_run_mock_,
    ):
        main()

    configure_logging_mock_.assert_called_once_with(settings_)
    uvicorn_run_mock_.assert_called_once_with(
        app='radar_backend.server:create_app',
        factory=True,
        host=settings_.radar_backend_host,
        port=settings_.radar_backend_port,
        loop=expected_loop,
        log_level=settings_.log_level.lower(),
        reload=expected_reload,
        reload_dirs=['src/radar_backend'],
        log_config=None,
    )
