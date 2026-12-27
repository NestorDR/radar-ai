# src/radar_data/models/base_model.py

# --- Python Standard Library ---
from typing import ClassVar

# --- Third Party Libraries ---
from pydantic import BaseModel as PydanticBaseModel, ConfigDict


class BaseModel(PydanticBaseModel):
    """Shared Pydantic v2 base model for ``public`` database table entities."""

    # extra='forbid' rejects unknown fields when loading rows;
    # from_attributes=True allows loading from objects with attributes (e.g., namedtuple rows);
    # instances stay mutable so callers can update fields or append synonyms.
    model_config = ConfigDict(extra='forbid', from_attributes=True)

    __tablename__: ClassVar[str]

    id: int | None = None
