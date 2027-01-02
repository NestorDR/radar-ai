# src/radar_data/models/daily_data.py

# --- Python Standard Library ---
import datetime
from decimal import Decimal
from typing import ClassVar

# --- App modules ---
from radar_data.models.base_model import RadarBaseModel


class DailyData(RadarBaseModel):
    """Daily OHLCV price record mapped to ``public.daily_data``."""

    __tablename__: ClassVar[str] = 'daily_data'

    security_id: int = 0
    date: datetime.date | None = None
    open: Decimal | None = None
    high: Decimal | None = None
    low: Decimal | None = None
    close: Decimal | None = None
    volume: int = 0
    percent_change: Decimal | None = None
