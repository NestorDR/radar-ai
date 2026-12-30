# src/radar_backend/settings.py

# --- Python Standard Library ---
from enum import StrEnum
from functools import lru_cache
import importlib.metadata
from os import environ
from pathlib import Path
from typing import Final

# --- Third Party Libraries ---
from pydantic import Field, SecretStr, ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict
import structlog

log: Final[structlog.stdlib.BoundLogger] = structlog.get_logger()


class Environment(StrEnum):
    """Supported runtime environments."""

    DEV = 'dev'
    PROD = 'prod'
    TEST = 'test'


def _get_app_version() -> str:
    """Return the installed package version, or a fallback for local development."""
    try:
        return importlib.metadata.version("radar-backend")
    except importlib.metadata.PackageNotFoundError:
        return "0.0.0"


class Settings(BaseSettings):
    """Application settings loaded from environment variables and an optional ``.env.{app_env}`` file."""

    # Application settings
    app_env: Environment = Environment.DEV
    app_version: str = Field(default_factory=_get_app_version)

    # Logging settings
    log_level: str = 'INFO'
    json_logging: bool = False
    enable_file_logging: bool = False

    # Server settings
    radar_backend_host: str = 'localhost'
    radar_backend_port: int = Field(default=8000, gt=0, le=65535)

    # PostgreSQL settings
    postgres_host: str = 'localhost'
    postgres_port: int = Field(default=5432, gt=0, le=65535)
    postgres_user: str = 'radar'
    postgres_password: SecretStr | None = None
    postgres_db: str = 'radar'

    model_config = SettingsConfigDict(
        env_file_encoding='utf-8',
        extra='ignore',
        case_sensitive=False,
        populate_by_name=True,
    )

    def __init__(self, **kwargs) -> None:
        """
        Initialize settings and load ``.env.{app_env}`` when present next to this module.

        :param kwargs: Keyword overrides passed directly to Pydantic settings initialization.
        :raises ValidationError: If any setting fails validation.
        """
        raw_env_ = kwargs.get('app_env') or environ.get('APP_ENV', Environment.DEV.value)
        environment_ = raw_env_ if isinstance(raw_env_, Environment) else Environment(str(raw_env_).lower())

        env_file_ = Path(__file__).resolve().parent / f'.env.{environment_.value}'
        if env_file_.exists():
            kwargs.setdefault('_env_file', str(env_file_))
            log.info('env_file_load_completed', env_path=str(env_file_))
        else:
            log.warning('env_file_load_skipped', env_path=str(env_file_))

        try:
            super().__init__(**kwargs)
        except ValidationError as e_:
            log.exception('settings_load_failed', exc_info=e_)
            raise

        log.info('settings_load_completed', app_env=self.app_env.value, app_version=self.app_version)

    def get_database_kwargs(self) -> dict[str, str | int] | None:
        """
        Return PostgreSQL connection keyword arguments when ``postgres_password`` is configured.

        :return: Connection dictionary for ``psycopg_pool``, or ``None`` when no password is set.
        """
        if self.postgres_password is None:
            return None

        return {
            'host': self.postgres_host,
            'port': self.postgres_port,
            'user': self.postgres_user,
            'password': self.postgres_password.get_secret_value(),
            'dbname': self.postgres_db,
        }


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """
    Return the process-local cached ``Settings`` instance.

    :return: Cached ``Settings`` singleton.
    """
    return Settings()
