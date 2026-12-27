# tests/infrastructure/test_security_repository.py

# --- Python Standard Library ---
from unittest.mock import patch

# --- Third Party Libraries ---
import pytest

# --- App modules ---
from radar_core.infrastructure.crud import SecurityCrud
from radar_core.infrastructure.security_repository import SecurityRepository
from radar_data.models import Securities, Synonyms
from tests.constants import AAPL, BTC_USD, NVDA, QQQ, SOXS, SPX, SPY, SQQQ


def _create_missing_security(symbol: str, quote_info: dict[str, object]) -> Securities:
    """
    Creates a missing security with the given symbol and quote information.

    :param symbol: The symbol of the security.
    :param quote_info: The quote information of the security.

    :return: The created security.
    """
    repo_ = SecurityRepository()

    with patch.object(SecurityCrud, 'get_tickers_by_symbols', return_value={}), \
        patch.object(SecurityCrud, 'get_by_symbol', return_value=None), \
        patch.object(SecurityCrud, 'get_synonym', return_value=None), \
        patch.object(SecurityCrud, 'add_security') as mock_add_, \
        patch('yfinance.Ticker') as mock_ticker_cls_:
        mock_ticker_cls_.return_value.info = quote_info

        repo_.map_symbol_to_ticker([symbol])

    mock_add_.assert_called_once()
    return mock_add_.call_args.args[0]


def test_missing_security_is_created_with_structural_metadata() -> None:
    """
    GIVEN a missing security symbol with Yahoo Finance structural metadata
    WHEN map_symbol_to_ticker is called
    THEN the security is created with normalized quote_type and all six metadata fields.
    """
    added_ = _create_missing_security(
        NVDA,
        {
            'longName': 'NVIDIA Corporation',
            'quoteType': 'equity',
            'exchange': ' NMS ',
            'currency': 'USD',
            'sector': 'Technology',
            'industry': 'Semiconductors',
            'country': 'United States',
        },
    )

    assert added_.symbol == NVDA
    assert added_.description == 'NVIDIA Corporation'
    assert added_.is_crypto is False
    assert added_.is_near_continuous is False
    assert added_.quote_type == 'EQUITY'
    assert added_.exchange == 'NMS'
    assert added_.currency == 'USD'
    assert added_.sector == 'Technology'
    assert added_.industry == 'Semiconductors'
    assert added_.country == 'United States'


def test_missing_crypto_sets_crypto_and_near_continuous_flags() -> None:
    """
    GIVEN a missing cryptocurrency symbol
    WHEN map_symbol_to_ticker is called
    THEN quote_type is CRYPTOCURRENCY, is_crypto and is_near_continuous are True, and other metadata fields falls back to None.
    """
    added_ = _create_missing_security(
        BTC_USD,
        {
            'longName': 'Bitcoin USD',
            'quoteType': 'CRYPTOCURRENCY',
        },
    )

    assert added_.quote_type == 'CRYPTOCURRENCY'
    assert added_.is_crypto is True
    assert added_.is_near_continuous is True
    assert added_.exchange is None
    assert added_.currency is None
    assert added_.sector is None
    assert added_.industry is None
    assert added_.country is None

@pytest.mark.parametrize(
    ('method_name', 'expected_symbols'),
    [
        ('get_shortable_symbols', {SPY, QQQ}),
        ('get_bear_symbols', {SQQQ, SOXS}),
    ],
    ids=['shortable_symbols', 'bear_symbols'],
)
def test_security_repository_symbol_queries_delegate_to_crud(method_name: str, expected_symbols: set[str]) -> None:
    """
    GIVEN a list of symbols containing one non-matching symbol
    WHEN a symbol classification query is called on SecurityRepository
    THEN it delegates the full list to the corresponding SecurityCrud method and returns its result.
    """
    repo_ = SecurityRepository()
    input_symbols_ = list(expected_symbols) + [AAPL]

    with patch.object(SecurityCrud, method_name, return_value=expected_symbols) as mock_get_:
        result_ = getattr(repo_, method_name)(input_symbols_)

    assert result_ == expected_symbols
    mock_get_.assert_called_once_with(input_symbols_)


def test_map_symbol_to_ticker_auto_creates_missing_symbols() -> None:
    """
    GIVEN symbols [SPY, 'NEW_SYMBOL'] where 'NEW_SYMBOL' is missing from DB but found on Yahoo Finance
    WHEN map_symbol_to_ticker is called
    THEN missing symbols are created and mapped successfully.
    """
    repo_ = SecurityRepository()
    new_symbol_ = 'NEW_SYMBOL'
    input_symbols_ = [SPY, new_symbol_]

    with patch.object(SecurityCrud, 'get_tickers_by_symbols', return_value={SPY: SPY}), \
        patch.object(SecurityCrud, 'get_by_symbol', return_value=None), \
        patch.object(SecurityCrud, 'get_synonym', return_value=None), \
        patch.object(SecurityCrud, 'add_security'), \
        patch('yfinance.Ticker') as mock_ticker_cls_:
        mock_ticker_cls_.return_value.info = {'longName': 'New Symbol Inc'}

        result_ = repo_.map_symbol_to_ticker(input_symbols_)

    assert result_ == {symbol: symbol for symbol in input_symbols_}
    mock_ticker_cls_.assert_called_once_with(new_symbol_)


def test_map_symbol_to_ticker_omits_symbols_not_in_yahoo() -> None:
    """
    GIVEN a symbol 'INVALID_SYMBOL' not in DB and not found on Yahoo Finance
    WHEN map_symbol_to_ticker is called
    THEN the invalid symbol is omitted from the returned mapping and no security is added.
    """
    repo_ = SecurityRepository()

    with patch.object(SecurityCrud, 'get_tickers_by_symbols', return_value={}), \
        patch.object(SecurityCrud, 'get_by_symbol', return_value=None), \
        patch.object(SecurityCrud, 'add_security') as mock_add_, \
        patch('yfinance.Ticker') as mock_ticker_cls_:
        mock_ticker_cls_.return_value.info = {}

        result_ = repo_.map_symbol_to_ticker(['INVALID_SYMBOL'])

    assert result_ == {}
    mock_add_.assert_not_called()


def test_map_symbol_to_ticker_empty_list_returns_empty() -> None:
    """
    GIVEN an empty symbol list
    WHEN map_symbol_to_ticker is called
    THEN it returns an empty mapping without querying SecurityCrud.
    """
    with patch.object(SecurityCrud, 'get_tickers_by_symbols') as mock_lookup_:
        result_ = SecurityRepository().map_symbol_to_ticker([])

    assert result_ == {}
    mock_lookup_.assert_not_called()


def test_map_symbol_to_ticker_resolves_and_caches_synonym_for_existing_security() -> None:
    """
    GIVEN an existing security returned by get_by_symbol and a synonym stored in DB
    WHEN map_symbol_to_ticker and _resolve_ticker are called
    THEN Yahoo Finance is skipped, the synonym is loaded once, and subsequent resolution reuses the cached synonym.
    """
    existing_ = Securities(id=1, symbol=SPX)
    synonym_ = Synonyms(id=10, provider_id=1, security_id=1, ticker='^GSPC')
    repo_ = SecurityRepository()

    with patch.object(SecurityCrud, 'get_tickers_by_symbols', return_value={}), \
        patch.object(SecurityCrud, 'get_by_symbol', return_value=existing_), \
        patch.object(SecurityCrud, 'get_synonym', return_value=synonym_) as mock_get_synonym_, \
        patch('yfinance.Ticker') as mock_ticker_cls_:
        result_ = repo_.map_symbol_to_ticker([SPX])
        cached_ticker_ = repo_._resolve_ticker(existing_)

    assert result_ == {SPX: '^GSPC'}
    assert cached_ticker_ == '^GSPC'
    mock_ticker_cls_.assert_not_called()
    mock_get_synonym_.assert_called_once_with(1, 1)


@pytest.mark.parametrize(
    'failing_stage',
    ['yfinance_error', 'db_error'],
    ids=['yfinance_error', 'db_error'],
)
def test_map_symbol_to_ticker_omits_symbol_on_provider_or_db_error(failing_stage: str) -> None:
    """
    GIVEN a missing symbol whose Yahoo Finance lookup or database insert raises an exception
    WHEN map_symbol_to_ticker is called
    THEN the failure is handled and the symbol is omitted from the returned mapping.
    """
    repo_ = SecurityRepository()

    with patch.object(SecurityCrud, 'get_tickers_by_symbols', return_value={}), \
        patch.object(SecurityCrud, 'get_by_symbol', return_value=None), \
        patch.object(SecurityCrud, 'add_security') as mock_add_, \
        patch('yfinance.Ticker') as mock_ticker_cls_:
        if failing_stage == 'yfinance_error':
            mock_ticker_cls_.side_effect = RuntimeError('provider error')
        else:
            mock_ticker_cls_.return_value.info = {'longName': 'New Symbol Inc'}
            mock_add_.side_effect = RuntimeError('db error')

        result_ = repo_.map_symbol_to_ticker(['ERR_SYM'])

    assert result_ == {}
