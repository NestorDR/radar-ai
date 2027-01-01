import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  countMoreFilterOverrides,
  DEFAULT_RATIOS_QUERY,
  getDatePresetRange,
  getPaginationRange,
  hasActiveFilters,
  mergeSelectedOptions,
  parseRatioModeFromSearch,
  parseRatiosQueryFromSearch,
  serializeRatiosQueryToSearch,
} from '../../src/lib/ratios-url-state.ts'
import { DEFAULT_RATIO_MODE, RATIO_MODE_LIST, RATIO_MODES } from '../../src/types/ratios.ts'

const SYMBOL_PRIMARY = 'AKAM'
const SYMBOL_SECONDARY = 'SPX'
const STRATEGY_SAMPLE = 'RSI(14) 2B'
const MID_WEEK_REF_DATE = new Date('2026-12-30T18:30:00Z')

describe('ratios-url-state', () => {
  it('returns defaults when search string is empty and ignores invalid or internal sort values', () => {
    assert.deepEqual(parseRatiosQueryFromSearch(''), DEFAULT_RATIOS_QUERY)
    const invalid = parseRatiosQueryFromSearch(
      '?page=0&page_size=999&evaluate=Hold&sort_by=ratio_id',
    )
    assert.deepEqual(invalid, DEFAULT_RATIOS_QUERY)
    assert.equal(parseRatioModeFromSearch(''), DEFAULT_RATIO_MODE)
    assert.equal(parseRatioModeFromSearch('?view=unknown'), DEFAULT_RATIO_MODE)
    for (const mode of RATIO_MODE_LIST) {
      assert.equal(parseRatioModeFromSearch(`?view=${mode}`), mode)
    }
    assert.equal(serializeRatiosQueryToSearch(DEFAULT_RATIOS_QUERY), 'view=best-by-date')

    const parsedEdge = parseRatiosQueryFromSearch(
      '?date_from=2026-02-31&date_to=2024-02-29&min_gain_prob=0.6001&min_profit_vs_change=0.01001',
    )
    assert.equal(parsedEdge.date_from, null)
    assert.equal(parsedEdge.date_to, '2024-02-29')
    assert.equal(parsedEdge.min_gain_prob, 0.6)
    assert.equal(parsedEdge.min_profit_vs_change, 0.01)

    const invertedDates = parseRatiosQueryFromSearch('?date_from=2026-12-31&date_to=2026-01-01')
    assert.equal(invertedDates.date_from, '2026-01-01')
    assert.equal(invertedDates.date_to, '2026-12-31')
  })

  it('round-trips active view, filters, sorting, and pagination through URL search params', () => {
    const state = {
      ...DEFAULT_RATIOS_QUERY,
      page: 2,
      page_size: 100,
      sort_by: 'gain_prob' as const,
      sort_dir: 'asc' as const,
      symbols: [SYMBOL_PRIMARY, SYMBOL_SECONDARY],
      timeframes: ['Week'],
      strategies: [STRATEGY_SAMPLE],
      evaluate: 'Buy' as const,
      min_gain_prob: 0.7,
      min_profit_vs_change: 0.5,
      min_signals: 5,
      date_from: '2026-01-01',
      date_to: '2026-12-31',
    }
    const serialized = serializeRatiosQueryToSearch(state, RATIO_MODES.bestExits)
    assert.equal(parseRatioModeFromSearch(`?${serialized}`), RATIO_MODES.bestExits)
    assert.deepEqual(parseRatiosQueryFromSearch(`?${serialized}`), state)
    assert.equal(hasActiveFilters(state), true)
    assert.equal(countMoreFilterOverrides(state), 3)
  })

  it('computes UTC date preset ranges cleanly', () => {
    assert.deepEqual(getDatePresetRange('today', MID_WEEK_REF_DATE), {
      date_from: '2026-12-30',
      date_to: '2026-12-30',
    })
    assert.deepEqual(getDatePresetRange('this-week', MID_WEEK_REF_DATE), {
      date_from: '2026-12-28',
      date_to: '2027-01-03',
    })
    assert.deepEqual(getDatePresetRange('7d', MID_WEEK_REF_DATE), {
      date_from: '2026-12-23',
      date_to: '2026-12-30',
    })
    assert.deepEqual(getDatePresetRange('10d', MID_WEEK_REF_DATE), {
      date_from: '2026-12-20',
      date_to: '2026-12-30',
    })
  })

  it('merges stale selected options and bounds out-of-range pagination ranges', () => {
    assert.deepEqual(mergeSelectedOptions([SYMBOL_SECONDARY], [SYMBOL_PRIMARY, SYMBOL_SECONDARY]), [
      SYMBOL_PRIMARY,
      SYMBOL_SECONDARY,
    ])
    assert.deepEqual(getPaginationRange(5, 50, 100, 0), { start: 0, end: 0 })
    assert.deepEqual(getPaginationRange(2, 50, 100, 50), { start: 51, end: 100 })
  })
})
