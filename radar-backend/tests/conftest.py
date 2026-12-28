# tests/conftest.py

# --- Third Party Libraries ---
from pydantic import SecretStr
import pytest

# --- App modules ---
from radar_backend.settings import Environment, Settings


@pytest.fixture
def test_settings() -> Settings:
    """Return isolated test settings with PostgreSQL disabled by default."""
    return Settings(app_env=Environment.TEST, postgres_password=None)


@pytest.fixture
def test_settings_with_db() -> Settings:
    """Return isolated test settings with all PostgreSQL connection fields configured."""
    return Settings(
        app_env=Environment.TEST,
        postgres_host='db.internal',
        postgres_port=5433,
        postgres_user='radar_reader',
        postgres_password=SecretStr('secret-value'),
        postgres_db='radar_test',
    )
