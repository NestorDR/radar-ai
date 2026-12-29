# src/radar_data/models/ratios_dashboard.py

# --- Python Standard Library ---
from datetime import date
from typing import Any, ClassVar

# --- Third Party Libraries ---
from pydantic import BaseModel


class RatioItem(BaseModel):
    """Single row projected from ``public.ratios_dashboard``."""

    __viewname__: ClassVar[str] = 'ratios_dashboard'

    ratio_id: int
    symbol: str
    strategy: str
    inputs: dict[str, Any] | None
    market: str
    evaluate: str
    timeframe: str
    input_date: date
    input_price: float | None
    stop_loss: float | None
    output_price: float | None
    output_date: date | None
    last_result: float | None
    np_per_day: float | None
    gain_prob: float
    last_price: float
    current_indicators: dict[str, Any] | None
    net_change: float
    net_profit: float
    profit_vs_change: float | None
    signals: int
    from_date: date
    to_date: date
    initial_price: float
    expected_pct: float
    loss_prob: float
    average_gain: float
    average_loss: float
    payoff_ratio: float | None
    exposure_pct: float
    is_crypto: bool
    sector: str | None
