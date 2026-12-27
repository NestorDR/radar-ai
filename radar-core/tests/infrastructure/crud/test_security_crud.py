# tests/infrastructure/crud/test_security_crud.py

# --- Python Standard Library ---
from unittest.mock import MagicMock, patch

# --- Third Party Libraries ---
import pytest

# --- App modules ---
from radar_core.infrastructure.crud import SecurityCrud
from radar_data.models import Securities
from tests.constants import QQQ, SOXS, SPX, SPY, SQQQ


def test_security_crud_get_by_symbol_existing(
    mock_connection_scope: tuple[MagicMock, MagicMock, MagicMock],
) -> None:
    """
    GIVEN an existing security symbol
    WHEN get_by_symbol is called
    THEN it returns the mapped security.
    """
    _, cursor_, read_scope_ = mock_connection_scope
    cursor_.fetchone.return_value = (
        1,                # id
        SPX,              # symbol
        'S&P 500 Index',  # description
        False,            # is_bear
        False,            # is_shortable
        False,            # is_crypto
        False,            # is_near_continuous
        True,             # store_locally
        'INDEX',          # quote_type
        'SNP',            # exchange
        'USD',            # currency
        None,             # sector
        None,             # industry
        'United States',  # country
    )

    with patch(
            'radar_core.infrastructure.crud.security_crud.read_connection_scope',
            return_value=read_scope_
    ):
        security_ = SecurityCrud().get_by_symbol(SPX)

    assert security_ is not None
    assert security_.id == 1
    assert security_.symbol == SPX
    assert security_.store_locally is True
    assert security_.quote_type == 'INDEX'
    assert security_.exchange == 'SNP'
    assert security_.currency == 'USD'
    assert security_.sector is None
    assert security_.industry is None
    assert security_.country == 'United States'


def test_security_crud_get_by_symbol_nonexistent(
    mock_connection_scope: tuple[MagicMock, MagicMock, MagicMock],
) -> None:
    """
    GIVEN a non-existent security symbol
    WHEN get_by_symbol is called
    THEN it returns None without performing a synonym lookup.
    """
    _, cursor_, scope_ = mock_connection_scope
    cursor_.fetchone.return_value = None

    with patch(
            'radar_core.infrastructure.crud.security_crud.read_connection_scope',
            return_value=scope_
    ):
        security_ = SecurityCrud().get_by_symbol('UNKNOWN_SYMBOL')

    assert security_ is None
    cursor_.execute.assert_called_once()


@pytest.mark.parametrize(
    'synonym_row',
    [
        (10, 1, 1, '^GSPC'),
        None,
    ],
    ids=['with_synonym', 'without_synonym'],
)
def test_security_crud_get_by_symbol_with_provider_synonym(
    mock_connection_scope: tuple[MagicMock, MagicMock, MagicMock],
    synonym_row: tuple[int, int, int, str] | None,
) -> None:
    """
    GIVEN an existing security and provider identifier, with or without a matching synonym
    WHEN get_by_symbol is called
    THEN it maps all Synonyms fields when present and leaves synonyms empty otherwise.
    """
    _, cursor_, read_scope_ = mock_connection_scope
    cursor_.fetchone.side_effect = [
        (1, 'SPX', 'S&P 500 Index', False, False, False, False, True, 'INDEX', 'SNP', 'USD', None, None, 'United States'),
        synonym_row,
    ]

    with patch(
            'radar_core.infrastructure.crud.security_crud.read_connection_scope',
            return_value=read_scope_
    ):
        security_ = SecurityCrud().get_by_symbol(
            'SPX',
            provider_id=1
        )

    assert security_ is not None
    if synonym_row is None:
        assert security_.synonyms == []
    else:
        # Validates full Synonyms field mapping
        assert len(security_.synonyms) == 1
        assert security_.synonyms[0].id == 10
        assert security_.synonyms[0].provider_id == 1
        assert security_.synonyms[0].security_id == 1
        assert security_.synonyms[0].ticker == '^GSPC'


def test_security_crud_get_tickers_by_symbols_preserves_order(
    mock_connection_scope: tuple[MagicMock, MagicMock, MagicMock],
) -> None:
    """
    GIVEN symbols returned by the database in a different order
    WHEN get_tickers_by_symbols is called
    THEN the result follows the input symbol order.
    """
    _, cursor_, read_scope_ = mock_connection_scope
    symbols_ = ['AAPL', 'GOOGL', 'MSFT']
    values_ = [(symbol, symbol) for symbol in symbols_]

    cursor_.fetchall.return_value = values_

    with patch(
            'radar_core.infrastructure.crud.security_crud.read_connection_scope',
            return_value=read_scope_
    ):
        result_ = SecurityCrud.get_tickers_by_symbols(
            symbols_,
            provider_id=1
        )

    assert list(result_.items()) == values_


@pytest.mark.parametrize(
    ('returned_row', 'expected_id'),
    [
        ((42,), 42),
        (None, None),
    ],
    ids=['generated_id', 'no_row_returned'],
)
def test_security_crud_add_security(
    mock_connection_scope: tuple[MagicMock, MagicMock, MagicMock],
    returned_row: tuple[int] | None,
    expected_id: int | None,
) -> None:
    """
    GIVEN a new security and an INSERT that returns or omits a generated id
    WHEN add_security is called
    THEN it assigns the returned identifier (or keeps None) and inserts all payload columns.
    """
    _, cursor_, write_scope_ = mock_connection_scope
    cursor_.fetchone.return_value = returned_row
    security_ = Securities(
        symbol='TEST-STOCK',
        description='Test Stock Description'
    )

    with patch(
            'radar_core.infrastructure.crud.security_crud.connection_scope',
            return_value=write_scope_
    ):
        SecurityCrud.add_security(security_)

    assert security_.id == expected_id
    assert cursor_.execute.call_args.args[1] == (
        security_.symbol,
        security_.description,
        security_.is_bear,
        security_.is_shortable,
        security_.is_crypto,
        security_.is_near_continuous,
        security_.store_locally,
        security_.quote_type,
        security_.exchange,
        security_.currency,
        security_.sector,
        security_.industry,
        security_.country,
    )


@pytest.mark.parametrize(
    ('method_name', 'kwargs', 'expected'),
    [
        ('get_shortable_symbols', {}, set()),
        ('get_bear_symbols', {}, set()),
        ('get_tickers_by_symbols', {'provider_id': 1}, {}),
    ],
    ids=['shortable_symbols', 'bear_symbols', 'tickers_by_symbols'],
)
def test_security_crud_empty_symbol_list_returns_empty_without_connection(
    method_name: str,
    kwargs: dict[str, int],
    expected: set[str] | dict[str, str],
) -> None:
    """
    GIVEN an empty list of symbols
    WHEN a symbol classification or ticker query is called on SecurityCrud
    THEN an empty result is returned without opening a read connection.
    """
    with patch(
            'radar_core.infrastructure.crud.security_crud.read_connection_scope'
    ) as read_scope_:
        result_ = getattr(SecurityCrud, method_name)([], **kwargs)

    assert result_ == expected
    read_scope_.assert_not_called()


@pytest.mark.parametrize(
    ('method_name', 'mock_rows', 'query_symbols', 'expected_set'),
    [
        ('get_shortable_symbols', [(SPY,), (QQQ,)], [SPY, 'UNKNOWN', QQQ], {SPY, QQQ}),
        ('get_bear_symbols', [(SQQQ,), (SOXS,)], [SQQQ, SPY, SOXS], {SQQQ, SOXS}),
    ],
    ids=['shortable_symbols', 'bear_symbols'],
)
def test_security_crud_symbol_filtering_methods_filter_correctly(
    mock_connection_scope: tuple[MagicMock, MagicMock, MagicMock],
    method_name: str,
    mock_rows: list[tuple[str]],
    query_symbols: list[str],
    expected_set: set[str],
) -> None:
    """
    GIVEN a list of symbols and database rows matching the boolean flag
    WHEN symbol classification queries are called on SecurityCrud
    THEN a set containing only the matching symbols is returned.
    """
    _, cursor_, read_scope_ = mock_connection_scope
    cursor_.fetchall.return_value = mock_rows

    with patch(
            'radar_core.infrastructure.crud.security_crud.read_connection_scope',
            return_value=read_scope_
    ):
        result_ = getattr(SecurityCrud, method_name)(query_symbols)

    assert result_ == expected_set
