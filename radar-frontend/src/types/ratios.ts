/**
 * Domain types mirroring radar-backend's public /api/v1/ratios contracts.
 * Kept framework-free so pure utilities, hooks, and UI components share one contract.
 */

export type RatioMode = 'best-by-date' | 'best-entries' | 'best-exits' | 'all'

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

/**
 * Single source of truth for the 29 UI-sortable columns on RatioItem
 * (excludes ratio_id, which is internal, and inputs/current_indicators JSON objects).
 */
export const SORTABLE_RATIO_FIELD_LIST = [
  'symbol',
  'strategy',
  'market',
  'evaluate',
  'timeframe',
  'input_date',
  'input_price',
  'stop_loss',
  'output_price',
  'output_date',
  'last_result',
  'np_per_day',
  'gain_prob',
  'last_price',
  'net_change',
  'net_profit',
  'profit_vs_change',
  'signals',
  'from_date',
  'to_date',
  'initial_price',
  'expected_pct',
  'loss_prob',
  'average_gain',
  'average_loss',
  'payoff_ratio',
  'exposure_pct',
  'is_crypto',
  'sector',
] as const

export type SortableRatioField = (typeof SORTABLE_RATIO_FIELD_LIST)[number]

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

export interface FilterOptionsDateRange {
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
