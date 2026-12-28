# tests/test_settings.py

# --- App modules ---
from radar_backend.settings import Settings


def test_get_database_kwargs_returns_none_without_password(test_settings: Settings) -> None:
    """
    GIVEN no postgres_password
    WHEN get_database_kwargs is called
    THEN it returns None.
    """
    assert test_settings.get_database_kwargs() is None


def test_get_database_kwargs_returns_connection_dict(test_settings_with_db: Settings) -> None:
    """
    GIVEN complete PostgreSQL settings
    WHEN get_database_kwargs is called
    THEN it returns matching kwargs.
    """
    assert test_settings_with_db.postgres_password is not None
    assert test_settings_with_db.get_database_kwargs() == {
        'host': test_settings_with_db.postgres_host,
        'port': test_settings_with_db.postgres_port,
        'user': test_settings_with_db.postgres_user,
        'password': test_settings_with_db.postgres_password.get_secret_value(),
        'dbname': test_settings_with_db.postgres_db,
    }
