# tests/api/market/conftest.py

# --- Python Standard Library ---
from collections.abc import Callable
from datetime import date
from typing import Any

# --- Third Party Libraries ---
import pytest


@pytest.fixture
def make_ratio_row() -> Callable[..., dict[str, Any]]:
    """Return a factory building sample ``public.ratios_dashboard`` row dicts."""

    def _factory(ratio_id: int = 101, symbol: str = 'SPX') -> dict[str, Any]:
        return {
            'ratio_id': ratio_id,
            'symbol': symbol,
            'strategy': 'RSI(14) 2B',
            'inputs': {'period': 14, 'in': 30, 'out': 70},
            'market': 'Bull',
            'evaluate': 'Buy',
            'timeframe': 'Day',
            'input_date': date(2026, 12, 18),
            'input_price': 5900.25,
            'stop_loss': 5780.0,
            'output_price': None,
            'output_date': None,
            'last_result': 0.0185,
            'np_per_day': 0.0012,
            'gain_prob': 0.72,
            'last_price': 6009.4,
            'current_indicators': {'rsi': 48.5},
            'net_change': 0.14,
            'net_profit': 0.42,
            'profit_vs_change': 2.0,
            'signals': 8,
            'from_date': date(2024, 1, 2),
            'to_date': date(2026, 12, 26),
            'initial_price': 4742.83,
            'expected_pct': 0.031,
            'loss_prob': 0.28,
            'average_gain': 0.052,
            'average_loss': -0.021,
            'payoff_ratio': 2.48,
            'exposure_pct': 0.19,
            'is_crypto': False,
            'sector': 'Large Blend',
        }

    return _factory
