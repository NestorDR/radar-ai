import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  formatDate,
  formatDecimal,
  formatIndicators,
  formatInputs,
  formatPercent,
  formatPrice,
  getPerplexityFinanceUrl,
  getProfitVsChangeBarWidth,
} from '../../src/lib/ratios-format.ts'

const SAMPLE_PRICE = 203.9
const SAMPLE_SYMBOL = 'AKAM'
const DOT_SYMBOL = 'BRK.B'

describe('ratios-format', () => {
  it('formats ISO dates as dd-mmm-yy without timezone drift', () => {
    assert.equal(formatDate('2026-12-31'), '31-Dec-26')
    assert.equal(formatDate('2026-01-05T00:00:00.000Z'), '05-Jan-26')
    assert.equal(formatDate('2026-02-99'), '2026-02-99')
    assert.equal(formatDate('2026-02--5'), '2026-02--5')
    assert.equal(formatDate(null), '')
  })

  it('formats prices, decimals, and percentages matching Metabase rules', () => {
    assert.equal(formatPrice(SAMPLE_PRICE), SAMPLE_PRICE.toFixed(2))
    assert.equal(formatPrice(null), '')
    assert.equal(formatDecimal(5.24, 1), '5.2')
    assert.equal(formatPercent(0.5789, 1), '57.9%')
    assert.equal(formatPercent(-0.0076, 2), '-0.76%')
    assert.equal(formatPercent(0.0565, 2, true), '+5.65%')
    assert.equal(formatPercent(4.12, 0), '412%')
  })

  it('formats inputs omitting period when other keys exist and formats indicators compactly', () => {
    assert.equal(formatInputs({ period: 14, out: 67, in: 59 }), 'in: 59, out: 67')
    assert.equal(formatInputs({ period: 20 }), 'period: 20')
    assert.equal(formatInputs({ period: 200 }), 'period: 200')
    assert.equal(
      formatIndicators({ low: 94.2, rsi: 59.3, up: 129.9 }),
      'rsi: 59.3, up: 129.9, low: 94.2',
    )
  })

  it('scales Profit vs Change bar monotonically and caps at 100', () => {
    assert.equal(getProfitVsChangeBarWidth(null), 0)
    assert.equal(getProfitVsChangeBarWidth(-0.5), 0)
    const moderate = getProfitVsChangeBarWidth(1.74)
    const high = getProfitVsChangeBarWidth(25.91)
    assert.ok(moderate > 40 && moderate < high)
    assert.equal(getProfitVsChangeBarWidth(100), 100)
  })

  it('builds Perplexity Finance URLs safely', () => {
    assert.equal(getPerplexityFinanceUrl(SAMPLE_SYMBOL), `https://www.perplexity.ai/finance/${SAMPLE_SYMBOL}`)
    assert.equal(getPerplexityFinanceUrl(DOT_SYMBOL), `https://www.perplexity.ai/finance/${DOT_SYMBOL}`)
  })
})
