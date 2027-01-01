/**
 * Pure URL query-parameter parsing and serialization for the ratios dashboard.
 * Keeps filter, sort, and pagination state shareable and reload-safe without a router library.
 */

import {
  DEFAULT_RATIO_MODE,
  isEvaluateOption,
  isRatioMode,
  SORTABLE_RATIO_FIELD_LIST,
  type EvaluateOption,
  type RatioMode,
  type RatiosQueryState,
  type SortableRatioField,
  type SortDirection,
} from '../types/ratios.ts'
import { parseIsoDateParts } from './ratios-format.ts'

export const PAGE_SIZE_OPTIONS = [25, 50, 100, 200] as const

export const DEFAULT_RATIOS_QUERY: RatiosQueryState = {
  page: 1,
  page_size: 50,
  sort_by: null,
  sort_dir: 'desc',
  symbols: [],
  timeframes: [],
  strategies: [],
  evaluate: null,
  min_gain_prob: 0.6,
  min_profit_vs_change: 0.0,
  min_signals: 2,
  date_from: null,
  date_to: null,
}

function parsePositiveInt(raw: string | null, fallback: number, min = 1, max = Infinity): number {
  if (!raw) return fallback
  const parsed = Number(raw)
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return fallback
  return parsed
}

function parseFiniteFloat(raw: string | null, fallback: number, min = -Infinity, max = Infinity): number {
  if (raw === null || raw.trim() === '') return fallback
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return fallback
  return parsed
}

function parseStringList(params: URLSearchParams, key: string): string[] {
  const values = params
    .getAll(key)
    .flatMap((entry) => entry.split(','))
    .map((entry) => entry.trim())
    .filter(Boolean)
  return Array.from(new Set(values))
}

function parseEvaluate(raw: string | null): EvaluateOption | null {
  return raw && isEvaluateOption(raw) ? raw : null
}

function parseSortDirection(raw: string | null): SortDirection {
  return raw === 'asc' ? 'asc' : 'desc'
}

function parseSortBy(raw: string | null): SortableRatioField | null {
  return raw ? (SORTABLE_RATIO_FIELD_LIST.find((field) => field === raw) ?? null) : null
}

function parseIsoDate(raw: string | null): string | null {
  return raw && parseIsoDateParts(raw) ? raw : null
}

function roundThreshold(value: number): number {
  return Math.round(value * 1000) / 1000
}

/** Parse `?view=` into a validated `RatioMode`, falling back to `DEFAULT_RATIO_MODE`. */
export function parseRatioModeFromSearch(search: string): RatioMode {
  const raw = new URLSearchParams(search).get('view')
  return raw && isRatioMode(raw) ? raw : DEFAULT_RATIO_MODE
}

/** Parse `window.location.search` into a validated `RatiosQueryState` with defaults. */
export function parseRatiosQueryFromSearch(search: string): RatiosQueryState {
  const params = new URLSearchParams(search)
  const rawPageSize = parsePositiveInt(params.get('page_size'), DEFAULT_RATIOS_QUERY.page_size)
  const pageSize = PAGE_SIZE_OPTIONS.includes(rawPageSize as (typeof PAGE_SIZE_OPTIONS)[number])
    ? rawPageSize
    : DEFAULT_RATIOS_QUERY.page_size
  const rawDateFrom = parseIsoDate(params.get('date_from'))
  const rawDateTo = parseIsoDate(params.get('date_to'))

  return {
    page: parsePositiveInt(params.get('page'), DEFAULT_RATIOS_QUERY.page, 1),
    page_size: pageSize,
    sort_by: parseSortBy(params.get('sort_by')),
    sort_dir: parseSortDirection(params.get('sort_dir')),
    symbols: parseStringList(params, 'symbols'),
    timeframes: parseStringList(params, 'timeframes'),
    strategies: parseStringList(params, 'strategies'),
    evaluate: parseEvaluate(params.get('evaluate')),
    min_gain_prob: roundThreshold(
      parseFiniteFloat(
        params.get('min_gain_prob'),
        DEFAULT_RATIOS_QUERY.min_gain_prob,
        0,
        1,
      ),
    ),
    min_profit_vs_change: roundThreshold(
      parseFiniteFloat(
        params.get('min_profit_vs_change'),
        DEFAULT_RATIOS_QUERY.min_profit_vs_change,
      ),
    ),
    min_signals: parsePositiveInt(
      params.get('min_signals'),
      DEFAULT_RATIOS_QUERY.min_signals,
      0,
    ),
    date_from: rawDateFrom && rawDateTo && rawDateFrom > rawDateTo ? rawDateTo : rawDateFrom,
    date_to: rawDateFrom && rawDateTo && rawDateFrom > rawDateTo ? rawDateFrom : rawDateTo,
  }
}

/**
 * Append optional filter and sort parameters shared by both browser URL serialization
 * and /api/v1/ratios/* request URLs.
 */
export function appendOptionalRatioParams(
  params: URLSearchParams,
  state: RatiosQueryState,
): void {
  if (state.sort_by) {
    params.set('sort_by', state.sort_by)
    params.set('sort_dir', state.sort_dir)
  }
  for (const symbol of state.symbols) {
    params.append('symbols', symbol)
  }
  for (const timeframe of state.timeframes) {
    params.append('timeframes', timeframe)
  }
  for (const strategy of state.strategies) {
    params.append('strategies', strategy)
  }
  if (state.evaluate) {
    params.set('evaluate', state.evaluate)
  }
  if (state.date_from) {
    params.set('date_from', state.date_from)
  }
  if (state.date_to) {
    params.set('date_to', state.date_to)
  }
}

/**
 * Serialize `mode` and `RatiosQueryState` to a query string (without leading `?`),
 * always including `view` and omitting filter/pagination fields that match defaults.
 */
export function serializeRatiosQueryToSearch(
  state: RatiosQueryState,
  mode: RatioMode = DEFAULT_RATIO_MODE,
): string {
  const params = new URLSearchParams()
  params.set('view', mode)

  if (state.page !== DEFAULT_RATIOS_QUERY.page) {
    params.set('page', String(state.page))
  }
  if (state.page_size !== DEFAULT_RATIOS_QUERY.page_size) {
    params.set('page_size', String(state.page_size))
  }
  if (state.min_gain_prob !== DEFAULT_RATIOS_QUERY.min_gain_prob) {
    params.set('min_gain_prob', String(state.min_gain_prob))
  }
  if (state.min_profit_vs_change !== DEFAULT_RATIOS_QUERY.min_profit_vs_change) {
    params.set('min_profit_vs_change', String(state.min_profit_vs_change))
  }
  if (state.min_signals !== DEFAULT_RATIOS_QUERY.min_signals) {
    params.set('min_signals', String(state.min_signals))
  }

  appendOptionalRatioParams(params, state)
  return params.toString()
}

/** Return true when two query states produce the same canonical serialized query string. */
export function isSameRatiosQuery(a: RatiosQueryState, b: RatiosQueryState): boolean {
  return serializeRatiosQueryToSearch(a) === serializeRatiosQueryToSearch(b)
}

/** Return true when any filter differs from `DEFAULT_RATIOS_QUERY` (excluding page/sort). */
export function hasActiveFilters(state: RatiosQueryState): boolean {
  return (
    state.symbols.length > 0 ||
    state.timeframes.length > 0 ||
    state.strategies.length > 0 ||
    state.evaluate !== null ||
    state.min_gain_prob !== DEFAULT_RATIOS_QUERY.min_gain_prob ||
    state.min_profit_vs_change !== DEFAULT_RATIOS_QUERY.min_profit_vs_change ||
    state.min_signals !== DEFAULT_RATIOS_QUERY.min_signals ||
    state.date_from !== null ||
    state.date_to !== null
  )
}

/** Count overrides inside the "More filters" popover for its badge indicator. */
export function countMoreFilterOverrides(state: RatiosQueryState): number {
  let count = 0
  if (state.strategies.length > 0) count += 1
  if (state.min_profit_vs_change !== DEFAULT_RATIOS_QUERY.min_profit_vs_change) count += 1
  if (state.min_signals !== DEFAULT_RATIOS_QUERY.min_signals) count += 1
  return count
}

export type DatePreset = 'today' | 'this-week' | '7d' | '10d' | '30d' | '90d'

const DATE_PRESET_OFFSETS: Record<Exclude<DatePreset, 'this-week'>, number> = {
  today: 0,
  '7d': 7,
  '10d': 10,
  '30d': 30,
  '90d': 90,
}

/** Compute UTC `YYYY-MM-DD` `[date_from, date_to]` bounds for quick date presets. */
export function getDatePresetRange(
  preset: DatePreset,
  referenceDate: Date = new Date(),
): { date_from: string; date_to: string } {
  const today = new Date(
    Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth(), referenceDate.getUTCDate()),
  )

  if (preset === 'this-week') {
    // Include Monday through Sunday of the current week so Friday-dated weekly setups are captured.
    const daysSinceMonday = (today.getUTCDay() + 6) % 7
    const monday = new Date(today)
    monday.setUTCDate(today.getUTCDate() - daysSinceMonday)
    const sunday = new Date(monday)
    sunday.setUTCDate(monday.getUTCDate() + 6)

    return {
      date_from: monday.toISOString().slice(0, 10),
      date_to: sunday.toISOString().slice(0, 10),
    }
  }

  const start = new Date(today)
  start.setUTCDate(start.getUTCDate() - DATE_PRESET_OFFSETS[preset])

  return {
    date_from: start.toISOString().slice(0, 10),
    date_to: today.toISOString().slice(0, 10),
  }
}

/**
 * Keep currently selected facet values visible even when threshold changes exclude them from
 * `/filter-options`, so users can always uncheck stale selections without hitting Clear.
 */
export function mergeSelectedOptions(
  available: readonly string[],
  selected: readonly string[],
): string[] {
  const merged = new Set(available)
  for (const item of selected) {
    merged.add(item)
  }
  return Array.from(merged).sort((a, b) => a.localeCompare(b))
}

/** Compute bounded 1-based display indices so out-of-range pages never invert (e.g. "201–100"). */
export function getPaginationRange(
  page: number,
  pageSize: number,
  total: number,
  visibleCount: number,
): { start: number; end: number } {
  const offset = (page - 1) * pageSize
  if (total <= 0 || visibleCount <= 0 || offset >= total) {
    return { start: 0, end: 0 }
  }
  return {
    start: offset + 1,
    end: Math.min(total, offset + visibleCount),
  }
}
