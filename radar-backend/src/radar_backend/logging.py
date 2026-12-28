# src/radar_backend/logging.py

# --- Python Standard Library ---
import logging
import logging.handlers
from pathlib import Path

# --- Third Party Libraries ---
import structlog
from structlog.processors import CallsiteParameter, CallsiteParameterAdder

# --- App modules ---
from radar_backend.settings import Environment, Settings


def configure_logging(settings: Settings) -> None:
    """
    Configure ``structlog`` and standard library logging handlers for console and optional file output.

    :param settings: Application settings controlling log level, JSON formatting, and file output.
    """
    log_level_ = getattr(logging, settings.log_level.upper(), logging.INFO)
    use_json_ = settings.json_logging or (settings.app_env == Environment.PROD)

    shared_processors_: list[structlog.types.Processor] = [
        structlog.contextvars.merge_contextvars,
        structlog.stdlib.add_log_level,
        structlog.stdlib.add_logger_name,
        CallsiteParameterAdder(
            {
                CallsiteParameter.FILENAME,
                CallsiteParameter.LINENO,
                CallsiteParameter.FUNC_NAME,
            }
        ),
        structlog.processors.TimeStamper(fmt='iso'),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.format_exc_info,
    ]

    structlog.configure(
        processors=[*shared_processors_, structlog.stdlib.ProcessorFormatter.wrap_for_formatter],
        logger_factory=structlog.stdlib.LoggerFactory(),
        wrapper_class=structlog.stdlib.BoundLogger,
        context_class=dict,
        cache_logger_on_first_use=settings.app_env == Environment.PROD,
    )

    console_renderer_ = structlog.processors.JSONRenderer() if use_json_ else structlog.dev.ConsoleRenderer(colors=True)
    console_formatter_ = structlog.stdlib.ProcessorFormatter(
        foreign_pre_chain=shared_processors_,
        processors=[structlog.stdlib.ProcessorFormatter.remove_processors_meta, console_renderer_],
    )

    console_handler_ = logging.StreamHandler()
    console_handler_.setFormatter(console_formatter_)
    handlers_: list[logging.Handler] = [console_handler_]

    if settings.enable_file_logging:
        log_dir_ = Path(__file__).resolve().parents[2] / 'logs'
        log_dir_.mkdir(parents=True, exist_ok=True)
        log_file_ = log_dir_ / ('app.log' if settings.app_env == Environment.PROD else 'dev.log')

        file_renderer_ = structlog.processors.JSONRenderer() if use_json_ else structlog.dev.ConsoleRenderer(colors=False)
        file_formatter_ = structlog.stdlib.ProcessorFormatter(
            foreign_pre_chain=shared_processors_,
            processors=[structlog.stdlib.ProcessorFormatter.remove_processors_meta, file_renderer_],
        )
        file_handler_ = logging.handlers.RotatingFileHandler(
            filename=log_file_,
            maxBytes=5 * 1024 * 1024,
            backupCount=3,
            encoding='utf-8',
        )
        file_handler_.setFormatter(file_formatter_)
        handlers_.append(file_handler_)

    root_logger_ = logging.getLogger()
    root_logger_.handlers.clear()
    for handler_ in handlers_:
        root_logger_.addHandler(handler_)
    root_logger_.setLevel(log_level_)

    logging.getLogger('asyncio').setLevel(logging.WARNING)
    logging.getLogger('psycopg').setLevel(logging.WARNING)
    logging.getLogger('uvicorn.error').setLevel(logging.WARNING)
    logging.getLogger('uvicorn.access').setLevel(logging.WARNING)
