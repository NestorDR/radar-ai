# src/radar_data/models/synonyms.py

# --- Python Standard Library ---
from typing import ClassVar

# --- App modules ---
from radar_data.models.base_model import RadarBaseModel


class Synonyms(RadarBaseModel):
    """Quote-provider ticker synonym mapped to ``public.synonyms``."""

    __tablename__: ClassVar[str] = 'synonyms'

    provider_id: int = 0
    security_id: int = 0
    ticker: str = ''
