# src/radar_data/migrate.py

"""Versioned raw-SQL migration runner for PostgreSQL schema evolution."""

# --- Python Standard Library ---
import logging
import os
from importlib import resources
from typing import Final

# --- Third Party Libraries ---
import psycopg

_LOGGER: Final[logging.Logger] = logging.getLogger(__name__)
_MIGRATIONS_PACKAGE: Final[str] = 'radar_data.migrations'

_CREATE_SCHEMA_MIGRATIONS_SQL: Final[str] = """
CREATE TABLE IF NOT EXISTS public.schema_migrations
(
    version    text        PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
);
"""
_SELECT_APPLIED_MIGRATIONS_SQL: Final[str] = 'SELECT version FROM public.schema_migrations;'
_INSERT_MIGRATION_SQL: Final[str] = 'INSERT INTO public.schema_migrations (version) VALUES (%s);'


def get_connection_kwargs() -> dict[str, str | int]:
    """
    Build PostgreSQL connection keyword arguments from ``POSTGRES_*`` environment variables.

    :return: Dictionary of connection parameters for ``psycopg.connect``.
    """
    kwargs_: dict[str, str | int] = {
        'host': os.getenv('POSTGRES_HOST', 'localhost'),
        'port': int(os.getenv('POSTGRES_PORT', '5432')),
        'dbname': os.getenv('POSTGRES_DB', 'radar'),
        'user': os.getenv('POSTGRES_USER', 'postgres'),
        'password': os.getenv('POSTGRES_PASSWORD', ''),
        'sslmode': os.getenv('POSTGRES_SSL_MODE', 'prefer'),
    }
    options_ = os.getenv('POSTGRES_OPTIONS')
    if options_:
        kwargs_['options'] = options_
    return kwargs_


def list_migration_scripts() -> list[tuple[str, str]]:
    """
    Load ordered SQL migration scripts packaged under ``radar_data.migrations``.

    :return: List of ``(version_filename, sql_content)`` pairs sorted lexicographically.
    """
    package_root_ = resources.files(_MIGRATIONS_PACKAGE)
    sql_entries_ = sorted(
        (entry_ for entry_ in package_root_.iterdir() if entry_.is_file() and entry_.name.endswith('.sql')),
        key=lambda entry_: entry_.name,
    )
    return [(entry_.name, entry_.read_text(encoding='utf-8')) for entry_ in sql_entries_]


def apply_migrations(conn_kwargs: dict[str, str | int] | None = None) -> list[str]:
    """
    Apply all pending versioned SQL scripts sequentially inside PostgreSQL transactions.

    :param conn_kwargs: Optional connection keyword arguments. Defaults to ``get_connection_kwargs()``.
    :return: Ordered list of migration versions applied during this invocation.
    :raises psycopg.Error: If connecting or executing any migration script fails.
    """
    # Allow integration tests to pass explicit connection parameters without mutating os.environ.
    resolved_kwargs_ = conn_kwargs if conn_kwargs is not None else get_connection_kwargs()
    scripts_ = list_migration_scripts()
    applied_now_: list[str] = []

    try:
        with psycopg.connect(**resolved_kwargs_) as conn_:
            with conn_.transaction():
                conn_.execute(_CREATE_SCHEMA_MIGRATIONS_SQL)
                rows_ = conn_.execute(_SELECT_APPLIED_MIGRATIONS_SQL).fetchall()
                already_applied_ = {row_[0] for row_ in rows_}

            pending_ = [(version_, sql_) for version_, sql_ in scripts_ if version_ not in already_applied_]
            _LOGGER.info('Migration started: total=%d pending=%d', len(scripts_), len(pending_))

            for version_, sql_ in pending_:
                # Execute DDL and record the version in one transaction so partial failures roll back cleanly.
                with conn_.transaction():
                    conn_.execute(sql_)
                    conn_.execute(_INSERT_MIGRATION_SQL, (version_,))
                applied_now_.append(version_)
                _LOGGER.info('Migration applied: version=%s', version_)

        _LOGGER.info('Migration completed: applied=%d', len(applied_now_))
        return applied_now_
    except Exception:
        _LOGGER.exception('Migration failed')
        raise


def main() -> None:
    """CLI entrypoint applying pending SQL migrations from ``POSTGRES_*`` environment settings."""
    logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(name)s: %(message)s')
    apply_migrations()


if __name__ == '__main__':
    main()
