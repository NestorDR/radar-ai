# tests/test_models.py

# --- Python Standard Library ---
from types import SimpleNamespace

# --- Third Party Libraries ---
from pydantic import ValidationError
import pytest

# --- App modules ---
from radar_data.models import (
    RATIOS_CONFLICT_COLUMNS,
    RATIOS_PAYLOAD_COLUMNS,
    RATIOS_UNIQUE_CONSTRAINT,
    Ratios,
    SECURITIES_COLUMNS,
    SECURITIES_PAYLOAD_COLUMNS,
    Securities,
    Synonyms,
)


def test_models_reject_extra_fields() -> None:
    """
    GIVEN a domain model configured with ``extra='forbid'``
    WHEN instantiated with an undeclared keyword argument
    THEN Pydantic raises a ``ValidationError``.
    """
    with pytest.raises(ValidationError, match=r'Extra inputs are not permitted'):
        Securities(symbol='SPY', unknown_column='unexpected')  # type: ignore[call-arg]


def test_securities_load_from_attributes_and_independent_synonyms() -> None:
    """
    GIVEN an object with security attributes
    WHEN loaded via ``Securities.model_validate()`` and a synonym is appended
    THEN metadata fields are copied and ``synonyms`` lists stay independent per instance.
    """
    row_obj_ = SimpleNamespace(symbol='SPX', quote_type='INDEX', country='United States')

    first_ = Securities.model_validate(row_obj_)
    second_ = Securities()
    first_.synonyms.append(Synonyms(provider_id=1, security_id=1, ticker='^GSPC'))

    assert first_.quote_type == 'INDEX'
    assert first_.country == 'United States'
    assert len(first_.synonyms) == 1
    assert second_.synonyms == []


def test_securities_column_constants() -> None:
    """
    GIVEN ``SECURITIES_COLUMNS`` and ``SECURITIES_PAYLOAD_COLUMNS``
    WHEN compared against ``Securities.model_fields``
    THEN ``synonyms`` is excluded from columns and ``id`` is excluded from payload.
    """
    assert set(SECURITIES_COLUMNS) == set(Securities.model_fields) - {'synonyms'}
    assert SECURITIES_PAYLOAD_COLUMNS == tuple(col_ for col_ in SECURITIES_COLUMNS if col_ != 'id')


def test_ratios_column_constants() -> None:
    """
    GIVEN ``Ratios`` metadata constants
    WHEN inspected
    THEN conflict columns, payload derivation, and unique constraint match the SQL upsert contract.
    """
    assert RATIOS_CONFLICT_COLUMNS == ('symbol', 'strategy_id', 'timeframe', 'inputs', 'is_long_position')
    assert set(RATIOS_PAYLOAD_COLUMNS) == set(Ratios.model_fields) - {'id'}
    assert RATIOS_UNIQUE_CONSTRAINT == 'ratios_symbol_strategy_inputs_timeframe_islong_unique'
