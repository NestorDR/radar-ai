# src/radar_data/models/securities.py

# --- Python Standard Library ---
from typing import ClassVar, Final, get_origin

# --- Third Party Libraries ---
from psycopg import sql
from pydantic import Field

# --- App modules ---
from radar_data.models.base_model import RadarBaseModel
from radar_data.models.synonyms import Synonyms


class Securities(RadarBaseModel):
    """Marketable financial instrument mapped to ``public.securities``."""

    __tablename__: ClassVar[str] = 'securities'

    symbol: str = ''
    description: str = ''
    is_bear: bool = False
    is_shortable: bool = False
    is_crypto: bool = False
    is_near_continuous: bool = False
    store_locally: bool = False
    quote_type: str | None = None
    exchange: str | None = None
    currency: str | None = None
    sector: str | None = None
    industry: str | None = None
    country: str | None = None
    # Direct runtime import is safe because Synonyms does not reference Securities.
    synonyms: list[Synonyms] = Field(default_factory=list)


# Exclude relational collections (e.g., list[Synonyms]) so column tuples match SQL columns.
SECURITIES_COLUMNS: Final[tuple[str, ...]] = tuple(
    name_
    for name_, field_ in Securities.model_fields.items()
    if get_origin(field_.annotation) is not list
)

SECURITIES_COLUMNS_SQL: Final[sql.Composed] = sql.SQL(', ').join(
    sql.Identifier(col_) for col_ in SECURITIES_COLUMNS
)

SECURITIES_PAYLOAD_COLUMNS: Final[tuple[str, ...]] = tuple(
    col_
    for col_ in SECURITIES_COLUMNS
    if col_ != 'id'
)

