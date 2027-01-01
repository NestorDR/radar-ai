/**
 * Domain types mirroring radar-backend's public /api/v1/ratios contracts.
 * Kept framework-free so pure utilities, hooks, and UI components share one contract.
 */

export const RATIO_MODES = {
  bestByDate: 'best-by-date',
  bestEntries: 'best-entries',
  bestExits: 'best-exits',
  all: 'all',
} as const

export type RatioMode = (typeof RATIO_MODES)[keyof typeof RATIO_MODES]

export const RATIO_MODE_LIST: readonly RatioMode[] = Object.values(RATIO_MODES)

export const DEFAULT_RATIO_MODE: RatioMode = RATIO_MODES.bestByDate

export function isRatioMode(value: string): value is RatioMode {
  return (RATIO_MODE_LIST as readonly string[]).includes(value)
}

export type EvaluateOption = 'Buy' | 'Sell'

export type SortDirection = 'asc' | 'desc'

export interface RatioItem {
  ratio_id: number
  symbol: string
  strategy: string
  inputs: Record<string, number | string> | null
  market: string
  evaluate: string
  timeframe: string
  input_date: string
  input_price: number | null
  stop_loss: number | null
  output_price: number | null
  output_date: string | null
  last_result: number | null
  np_per_day: number | null
  gain_prob: number
  last_price: number
  current_indicators: Record<string, number | string> | null
  net_change: number
  net_profit: number
  profit_vs_change: number | null
  signals: number
  from_date: string
  to_date: string
  initial_price: number
  expected_pct: number
  loss_prob: number
  average_gain: number
  average_loss: number
  payoff_ratio: number | null
  exposure_pct: number
  is_crypto: boolean
  sector: string | null
}

export type RatioColumnId = Exclude<keyof RatioItem, 'ratio_id'>

interface RatioColumnMeta {
  readonly id: RatioColumnId
  readonly label: string
  readonly align?: 'right'
  readonly defaultVisible?: boolean
  readonly sortable?: boolean
  readonly hideable?: boolean
}

/**
 * Single framework-free source of truth for all UI ratio columns (order, labels,
 * default visibility, sortability, and alignment). Both pure-Node URL validation and
 * TanStack Table definitions derive from this list.
 */
export const RATIO_COLUMNS_META: readonly RatioColumnMeta[] = [
  { id: 'symbol', label: 'Security', hideable: false },
  { id: 'strategy', label: 'Strategy' },
  { id: 'inputs', label: 'Inputs', sortable: false },
  { id: 'market', label: 'Market' },
  { id: 'evaluate', label: 'Eval' },
  { id: 'timeframe', label: 'Frame' },
  { id: 'input_date', label: 'Input Date' },
  { id: 'input_price', label: 'Input Price ($)', align: 'right' },
  { id: 'stop_loss', label: 'Stop Loss ($)', align: 'right' },
  { id: 'output_price', label: 'Output Price ($)', align: 'right' },
  { id: 'output_date', label: 'Output Date' },
  { id: 'last_result', label: 'Last Result', align: 'right' },
  { id: 'np_per_day', label: 'NP Per Day', align: 'right' },
  { id: 'gain_prob', label: 'Gain Prob', align: 'right' },
  { id: 'expected_pct', label: 'Expected %', align: 'right' },
  { id: 'last_price', label: 'Current Price ($)', align: 'right' },
  { id: 'current_indicators', label: 'Indicators', sortable: false },
  { id: 'profit_vs_change', label: 'Profit vs Change', align: 'right' },
  { id: 'net_profit', label: 'Net Profit', align: 'right' },
  { id: 'net_change', label: 'Net Change', align: 'right' },
  // --- Optional columns (hidden by default; toggleable via the Columns menu) ---
  { id: 'signals', label: 'Signals', align: 'right', defaultVisible: false },
  { id: 'from_date', label: 'From Date', defaultVisible: false },
  { id: 'to_date', label: 'To Date', defaultVisible: false },
  { id: 'initial_price', label: 'Initial Price ($)', align: 'right', defaultVisible: false },
  { id: 'loss_prob', label: 'Loss Prob', align: 'right', defaultVisible: false },
  { id: 'average_gain', label: 'Average Gain', align: 'right', defaultVisible: false },
  { id: 'average_loss', label: 'Average Loss', align: 'right', defaultVisible: false },
  { id: 'payoff_ratio', label: 'Payoff Ratio', align: 'right', defaultVisible: false },
  { id: 'exposure_pct', label: '% Exposure', align: 'right', defaultVisible: false },
  { id: 'sector', label: 'Sector', defaultVisible: false },
  { id: 'is_crypto', label: 'Crypto', defaultVisible: false },
]

export type SortableRatioField = Exclude<RatioColumnId, 'inputs' | 'current_indicators'>

export const SORTABLE_RATIO_FIELD_LIST: readonly SortableRatioField[] = RATIO_COLUMNS_META.filter(
  (col): col is RatioColumnMeta & { id: SortableRatioField } => col.sortable !== false,
).map((col) => col.id)

export function isEvaluateOption(value: string): value is EvaluateOption {
  return value === 'Buy' || value === 'Sell'
}

export interface PaginatedRatiosResponse {
  items: RatioItem[]
  total: number
  page: number
  page_size: number
  total_pages: number
}

interface FilterOptionsDateRange {
  min_input_date: string | null
  max_input_date: string | null
  min_output_date: string | null
  max_output_date: string | null
}

export interface RatiosFilterOptionsResponse {
  symbols: string[]
  timeframes: string[]
  strategies: string[]
  evaluates: string[]
  date_range: FilterOptionsDateRange
}

export interface BaseRatiosThresholds {
  min_gain_prob: number
  min_profit_vs_change: number
  min_signals: number
}

export interface RatiosQueryState extends BaseRatiosThresholds {
  page: number
  page_size: number
  sort_by: SortableRatioField | null
  sort_dir: SortDirection
  symbols: string[]
  timeframes: string[]
  strategies: string[]
  evaluate: EvaluateOption | null
  date_from: string | null
  date_to: string | null
}
