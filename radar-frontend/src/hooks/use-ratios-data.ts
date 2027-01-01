/**
 * Data-fetching hook decoupling API calls and pagination state from UI components.
 * Isolating fetchRatios here allows replacing pagination with continuous scroll later
 * without modifying table, card, or filter components.
 */

import { useEffect, useState } from 'react'

import { fetchFilterOptions, fetchRatios } from '@/lib/ratios-api'
import type {
  RatioItem,
  RatioMode,
  RatiosFilterOptionsResponse,
  RatiosQueryState,
} from '@/types/ratios'

interface RatiosListState {
  items: RatioItem[]
  total: number
  totalPages: number
  settledKey: string
  error: string | null
}

const INITIAL_LIST_STATE: RatiosListState = {
  items: [],
  total: 0,
  totalPages: 0,
  settledKey: '',
  error: null,
}

export function useRatiosData(mode: RatioMode, query: RatiosQueryState) {
  const requestKey = `${mode}:${JSON.stringify(query)}`

  // useState with a single state object keeps items, total, totalPages, settledKey, and error
  // updating atomically per fetch without the boilerplate of a reducer.
  const [listState, setListState] = useState<RatiosListState>(INITIAL_LIST_STATE)

  // useState holds filter-bar dropdown options independently because they only refresh on
  // base-threshold changes, not on every facet/sort/page change.
  const [filterOptions, setFilterOptions] = useState<RatiosFilterOptionsResponse | null>(null)

  // useState surfaces /filter-options failures separately so filter popovers can explain why
  // options failed to load instead of showing empty lists silently.
  const [filterOptionsError, setFilterOptionsError] = useState<string | null>(null)

  // useState counter lets the Retry button re-trigger both fetch effects without mutating query.
  const [retryToken, setRetryToken] = useState(0)

  const activeKey = `${requestKey}:${retryToken}`

  // useEffect fetches the current page whenever activeKey changes;
  // AbortController cancels superseded requests on rapid filter clicks and StrictMode remounts.
  useEffect(() => {
    const controller = new AbortController()

    fetchRatios(mode, query, controller.signal)
      .then((response) => {
        setListState({
          items: response.items,
          total: response.total,
          totalPages: response.total_pages,
          settledKey: activeKey,
          error: null,
        })
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        const message = err instanceof Error ? err.message : 'Failed to load ratios'
        // Clear stale rows/totals on error so failed requests never display old filter results.
        setListState({
          items: [],
          total: 0,
          totalPages: 0,
          settledKey: activeKey,
          error: message,
        })
      })

    return () => {
      controller.abort()
    }
  }, [activeKey, mode, query])

  // useEffect refreshes /filter-options only when the three base thresholds change, avoiding
  // redundant option queries when paging, sorting, or toggling facet pills.
  useEffect(() => {
    const controller = new AbortController()
    const thresholds = {
      min_gain_prob: query.min_gain_prob,
      min_profit_vs_change: query.min_profit_vs_change,
      min_signals: query.min_signals,
    }

    fetchFilterOptions(thresholds, controller.signal)
      .then((options) => {
        setFilterOptions(options)
        setFilterOptionsError(null)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setFilterOptionsError(
          err instanceof Error ? err.message : 'Failed to load filter options',
        )
      })

    return () => {
      controller.abort()
    }
  }, [query.min_gain_prob, query.min_profit_vs_change, query.min_signals, retryToken])

  function retry() {
    setRetryToken((token) => token + 1)
  }

  // Derive isLoading during render so useEffect never calls setState synchronously.
  const isLoading = listState.settledKey !== activeKey

  return {
    items: listState.items,
    total: listState.total,
    totalPages: listState.totalPages,
    isLoading,
    error: isLoading ? null : listState.error,
    filterOptions,
    filterOptionsError,
    retry,
  }
}
