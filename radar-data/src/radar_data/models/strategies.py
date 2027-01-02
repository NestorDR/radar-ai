# src/radar_data/models/strategies.py

# --- Python Standard Library ---
from typing import ClassVar

# --- App modules ---
from radar_data.models.base_model import RadarBaseModel


class Strategies(RadarBaseModel):
    """Speculation/investment strategy definition mapped to ``public.strategies``."""

    __tablename__: ClassVar[str] = 'strategies'

    name: str = ''
    acronym: str = ''
    pool: str = ''
    unit_label: str = ''
