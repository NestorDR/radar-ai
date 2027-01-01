/**
 * Pure formatting helpers aligned with Metabase's Ratios display rules.
 * Framework-free so both UI components and Node unit tests can import them directly.
 */

const MONTH_ABBREVS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

const PREFERRED_INPUT_KEYS = ['in', 'over', 'out'] as const
const PREFERRED_INDICATOR_KEYS = ['rsi', 'up', 'low'] as const

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** Validate a `YYYY-MM-DD` string against the real calendar and return its numeric parts. */
export function parseIsoDateParts(raw: string): { year: number; month: number; day: number } | null {
  if (!ISO_DATE_RE.test(raw)) return null
  const [year, month, day] = raw.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }
  return { year, month, day }
}

/** Format an ISO date string (`YYYY-MM-DD` or timestamp) as `dd-mmm-yy` without timezone drift. */
export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return ''
  }
  const parts = parseIsoDateParts(isoDate.slice(0, 10))
  if (!parts) {
    return isoDate
  }
  return `${String(parts.day).padStart(2, '0')}-${MONTH_ABBREVS[parts.month - 1]}-${String(parts.year).slice(-2)}`
}

function isMissingNumber(value: number | null | undefined): value is null | undefined {
  return value === null || value === undefined || Number.isNaN(value)
}

/** Format a price with 2 decimals and no currency symbol (column headers show `($)`). */
export function formatPrice(value: number | null | undefined): string {
  if (isMissingNumber(value)) {
    return ''
  }
  return value.toFixed(2)
}

/** Format a decimal ratio (e.g. `0.5789` -> `57.9%`, `4.12` -> `412%`) as a percentage. */
export function formatPercent(
  value: number | null | undefined,
  decimals: number,
  showPlusSign = false,
): string {
  if (isMissingNumber(value)) {
    return ''
  }
  const pct = value * 100
  const prefix = showPlusSign && pct > 0 ? '+' : ''
  return `${prefix}${pct.toFixed(decimals)}%`
}

/** Convert a stored fraction (e.g. `0.6`) to a 1-decimal percent (e.g. `60`). */
export function toPercent(fraction: number): number {
  return Number((fraction * 100).toFixed(1))
}

/** Convert a user-entered percent (e.g. `55.5`) to a 3-decimal fraction (e.g. `0.555`). */
export function fromPercent(percent: number): number {
  return Math.round(percent * 10) / 1000
}

/** Format a plain decimal number (e.g. `payoff_ratio` with 1 decimal). */
export function formatDecimal(value: number | null | undefined, decimals = 1): string {
  if (isMissingNumber(value)) {
    return ''
  }
  return value.toFixed(decimals)
}

function formatOrderedRecord(
  record: Record<string, number | string> | null | undefined,
  preferredOrder: readonly string[],
  ignoredKeys: ReadonlySet<string> = new Set(),
): string {
  if (!record) {
    return ''
  }
  const keys = Object.keys(record).filter((key) => !ignoredKeys.has(key))
  if (keys.length === 0) {
    return ''
  }
  keys.sort((a, b) => {
    const idxA = preferredOrder.indexOf(a)
    const idxB = preferredOrder.indexOf(b)
    if (idxA !== -1 && idxB !== -1) return idxA - idxB
    if (idxA !== -1) return -1
    if (idxB !== -1) return 1
    return a.localeCompare(b)
  })
  return keys.map((key) => `${key}: ${record[key]}`).join(', ')
}

/**
 * Format strategy `inputs` JSON, omitting `period` only when other parameter keys exist
 * (single-key strategies like `SMA` and `RSI(14) SMA` rely on `period` to identify the MA length).
 */
export function formatInputs(inputs: Record<string, number | string> | null | undefined): string {
  if (!inputs) {
    return ''
  }
  const ignoredKeys = Object.keys(inputs).length > 1 ? new Set(['period']) : new Set<string>()
  return formatOrderedRecord(inputs, PREFERRED_INPUT_KEYS, ignoredKeys)
}

/** Format `current_indicators` JSON into a compact single-line summary. */
export function formatIndicators(
  indicators: Record<string, number | string> | null | undefined,
): string {
  return formatOrderedRecord(indicators, PREFERRED_INDICATOR_KEYS)
}

/**
 * Compute a compressed 0..100 bar width for `profit_vs_change` using log scaling.
 * Keeps 100%-300% setups visually distinct instead of being dwarfed by 3000%+ outliers.
 */
export function getProfitVsChangeBarWidth(value: number | null | undefined): number {
  if (isMissingNumber(value) || value <= 0) {
    return 0
  }
  const pct = value * 100
  const scaled = (Math.log10(1 + pct) / Math.log10(1 + 5000)) * 100
  return Math.min(100, Math.max(0, Math.round(scaled * 10) / 10))
}

type ResultTone = 'positive' | 'negative' | 'neutral'

export function isBullMarket(market: string): boolean {
  return market === 'Bull'
}

export function getResultTone(value: number | null): ResultTone {
  if (value === null || value === 0) return 'neutral'
  return value > 0 ? 'positive' : 'negative'
}

/** Build the external Perplexity Finance URL for a security ticker symbol. */
export function getPerplexityFinanceUrl(symbol: string): string {
  return `https://www.perplexity.ai/finance/${encodeURIComponent(symbol)}`
}
