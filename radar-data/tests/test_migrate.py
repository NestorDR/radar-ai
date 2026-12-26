# tests/test_migrate.py

# --- Python Standard Library ---
from unittest.mock import MagicMock

# --- Third Party Libraries ---
import psycopg
import pytest

# --- App modules ---
from radar_data.migrate import apply_migrations, list_migration_scripts


def test_list_migration_scripts_returns_ordered_sql_files() -> None:
    """
    GIVEN packaged SQL migration scripts in ``radar_data.migrations``
    WHEN ``list_migration_scripts()`` is called
    THEN it returns only ``.sql`` files sorted lexicographically.
    """
    filenames_ = [name_ for name_, _ in list_migration_scripts()]

    assert filenames_ == sorted(filenames_)
    assert all(name_.endswith('.sql') for name_ in filenames_)


def test_apply_migrations_applies_only_pending(monkeypatch: pytest.MonkeyPatch) -> None:
    """
    GIVEN a database where the first migration script is already recorded
    WHEN ``apply_migrations()`` runs
    THEN only the remaining pending scripts are applied in order.
    """
    all_names_ = [name_ for name_, _ in list_migration_scripts()]
    
    conn_ = MagicMock()
    conn_.__enter__.return_value = conn_
    conn_.execute.return_value.fetchall.return_value = [(all_names_[0],)]
    
    monkeypatch.setenv('POSTGRES_OPTIONS', '-c search_path=public')
    monkeypatch.setattr(psycopg, 'connect', lambda **_: conn_)

    assert apply_migrations() == all_names_[1:]


def test_apply_migrations_reraises_on_error(monkeypatch: pytest.MonkeyPatch) -> None:
    """
    GIVEN a failing PostgreSQL connection
    WHEN ``apply_migrations()`` runs
    THEN it logs the failure and re-raises the original error.
    """
    monkeypatch.delenv('POSTGRES_OPTIONS', raising=False)
    monkeypatch.setattr(psycopg, 'connect', MagicMock(side_effect=psycopg.OperationalError('db down')))

    with pytest.raises(psycopg.OperationalError, match=r'db down'):
        apply_migrations()
