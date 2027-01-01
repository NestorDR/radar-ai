import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'

import {
  buildFilterOptionsApiUrl,
  buildRatiosApiUrl,
  fetchRatios,
  RatiosApiError,
} from '../../src/lib/ratios-api.ts'
import { DEFAULT_RATIOS_QUERY } from '../../src/lib/ratios-url-state.ts'

const SYMBOL_PRIMARY = 'AKAM'
const SYMBOL_SECONDARY = 'SPX'
const SERVICE_UNAVAILABLE_DETAIL = 'Database service unavailable'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('ratios-api', () => {
  it('builds relative /api/v1 URLs for listing and filter options', () => {
    const rawUrl = buildRatiosApiUrl('best-by-date', {
      ...DEFAULT_RATIOS_QUERY,
      symbols: [SYMBOL_PRIMARY, SYMBOL_SECONDARY],
      evaluate: 'Buy',
      sort_by: 'gain_prob',
      sort_dir: 'desc',
    })
    const parsed = new URL(rawUrl, 'http://localhost')
    assert.equal(parsed.pathname, '/api/v1/ratios/best-by-date')
    assert.deepEqual(parsed.searchParams.getAll('symbols'), [SYMBOL_PRIMARY, SYMBOL_SECONDARY])
    assert.equal(parsed.searchParams.get('min_gain_prob'), String(DEFAULT_RATIOS_QUERY.min_gain_prob))
    assert.equal(parsed.searchParams.get('evaluate'), 'Buy')
    assert.equal(parsed.searchParams.get('sort_by'), 'gain_prob')

    const optionsUrl = new URL(
      buildFilterOptionsApiUrl({
        min_gain_prob: DEFAULT_RATIOS_QUERY.min_gain_prob,
        min_profit_vs_change: DEFAULT_RATIOS_QUERY.min_profit_vs_change,
        min_signals: DEFAULT_RATIOS_QUERY.min_signals,
      }),
      'http://localhost',
    )
    assert.equal(optionsUrl.pathname, '/api/v1/ratios/filter-options')
    assert.equal(
      optionsUrl.searchParams.get('min_gain_prob'),
      String(DEFAULT_RATIOS_QUERY.min_gain_prob),
    )
    assert.equal(
      optionsUrl.searchParams.get('min_signals'),
      String(DEFAULT_RATIOS_QUERY.min_signals),
    )
  })

  it('surfaces backend HTTP 503 detail and malformed JSON responses via RatiosApiError', async () => {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ detail: SERVICE_UNAVAILABLE_DETAIL }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      })

    await assert.rejects(
      () => fetchRatios('best-by-date', DEFAULT_RATIOS_QUERY),
      (err: unknown) =>
        err instanceof RatiosApiError &&
        err.status === 503 &&
        err.detail === SERVICE_UNAVAILABLE_DETAIL,
    )

    globalThis.fetch = async () =>
      new Response('<html>proxy down</html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      })

    await assert.rejects(
      () => fetchRatios('best-by-date', DEFAULT_RATIOS_QUERY),
      (err: unknown) =>
        err instanceof RatiosApiError &&
        err.status === 200 &&
        err.detail === 'Invalid JSON response from server',
    )
  })
})
