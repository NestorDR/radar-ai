# src/radar_data/models/ratios.py

# --- Python Standard Library ---
import datetime
from decimal import Decimal
from typing import ClassVar, Final

# --- Third Party Libraries ---
from pydantic import Field

# --- App modules ---
from radar_data.models.base_model import RadarBaseModel


class Ratios(RadarBaseModel):
    """Strategy evaluation metrics mapped to ``public.ratios``.

    Permissive defaults allow incremental population during strategy runs before
    PostgreSQL enforces ``NOT NULL`` constraints on persistence.
    """

    __tablename__: ClassVar[str] = 'ratios'

    # json_schema_extra={'conflict': True} marks the natural-key columns used by ON CONFLICT upserts.
    symbol: str = Field(default='', json_schema_extra={'conflict': True})
    strategy_id: int = Field(default=0, json_schema_extra={'conflict': True})
    timeframe: int = Field(default=0, json_schema_extra={'conflict': True})
    inputs: str = Field(default='', json_schema_extra={'conflict': True})
    is_long_position: bool = Field(default=True, json_schema_extra={'conflict': True})
    is_in_process: bool = False
    from_date: datetime.date | None = None
    to_date: datetime.date | None = None
    initial_price: Decimal | float = 0.0
    final_price: Decimal | float = 0.0
    current_indicators: str | None = None
    net_change: float = 0.0
    signals: int = 0
    winnings: float = 0.0
    losses: float = 0.0
    net_profit: float = 0.0
    expected_percentage: float = 0.0
    win_probability: float = 0.0
    loss_probability: float = 0.0
    average_win_percentage: float = 0.0
    average_loss_percentage: float = 0.0
    total_sessions: int = 0
    winning_sessions: int = 0
    losing_sessions: int = 0
    percentage_exposure: float = 0.0
    first_input_date: datetime.date | None = None
    last_input_date: datetime.date | None = None
    last_output_date: datetime.date | None = None
    last_input_price: Decimal | float | None = None
    last_output_price: Decimal | float | None = None
    last_stop_loss: Decimal | float | None = None


RATIOS_CONFLICT_COLUMNS: Final[tuple[str, ...]] = tuple(
    name_
    for name_, field_ in Ratios.model_fields.items()
    if isinstance(field_.json_schema_extra, dict) and field_.json_schema_extra.get('conflict') is True
)

RATIOS_PAYLOAD_COLUMNS: Final[tuple[str, ...]] = tuple(
    name_
    for name_ in Ratios.model_fields
    if name_ != 'id'
)

RATIOS_UNIQUE_CONSTRAINT: Final[str] = 'ratios_symbol_strategy_inputs_timeframe_islong_unique'
