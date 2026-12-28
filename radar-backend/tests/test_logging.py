# tests/test_logging.py

# --- Python Standard Library ---
import logging
import logging.handlers
from pathlib import Path
from unittest.mock import patch

# --- App modules ---
from radar_backend.logging import configure_logging
from radar_backend.settings import Environment, Settings


def test_configure_logging_creates_rotating_file_handler(tmp_path: Path) -> None:
    """
    GIVEN enable_file_logging is True
    WHEN configure_logging runs
    THEN a RotatingFileHandler targeting dev.log is attached to the root logger.
    """
    fake_module_path_ = tmp_path / 'src' / 'radar_backend' / 'logging.py'
    settings_ = Settings(app_env=Environment.DEV, postgres_password=None, enable_file_logging=True)
    root_logger_ = logging.getLogger()
    previous_handlers_ = list(root_logger_.handlers)

    try:
        with patch('radar_backend.logging.__file__', str(fake_module_path_)):
            configure_logging(settings_)

        file_handlers_ = [
            handler_ for handler_ in root_logger_.handlers
            if isinstance(handler_, logging.handlers.RotatingFileHandler)
        ]
        assert len(file_handlers_) == 1
        assert Path(file_handlers_[0].baseFilename) == tmp_path / 'logs' / 'dev.log'
    finally:
        for handler_ in root_logger_.handlers:
            if handler_ not in previous_handlers_:
                handler_.close()
        root_logger_.handlers[:] = previous_handlers_
