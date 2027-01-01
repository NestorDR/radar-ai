/**
 * HTTP client for radar-backend's /api/v1/ratios/* endpoints.
 * Uses relative URLs so Vite's dev proxy and production Caddy work identically.
 */

import type {
  BaseRatiosThresholds,
  PaginatedRatiosResponse,
  RatioMode,
  RatiosFilterOptionsResponse,
  RatiosQueryState,
} from '../types/ratios.ts'
import { appendOptionalRatioParams } from './ratios-url-state.ts'

export class RatiosApiError extends Error {
  readonly status: number
  readonly detail: string

  constructor(status: number, detail: string) {
    super(detail)
    this.name = 'RatiosApiError'
    this.status = status
    this.detail = detail
  }
}

/** Build the `/api/v1/ratios/{mode}` URL with all active query parameters. */
export function buildRatiosApiUrl(mode: RatioMode, state: RatiosQueryState): string {
  const params = new URLSearchParams({
    page: String(state.page),
    page_size: String(state.page_size),
    min_gain_prob: String(state.min_gain_prob),
    min_profit_vs_change: String(state.min_profit_vs_change),
    min_signals: String(state.min_signals),
  })

  appendOptionalRatioParams(params, state)
  return `/api/v1/ratios/${mode}?${params.toString()}`
}

/** Build `/api/v1/ratios/filter-options` URL scoped to the three base thresholds. */
export function buildFilterOptionsApiUrl(thresholds: BaseRatiosThresholds): string {
  const params = new URLSearchParams({
    min_gain_prob: String(thresholds.min_gain_prob),
    min_profit_vs_change: String(thresholds.min_profit_vs_change),
    min_signals: String(thresholds.min_signals),
  })
  return `/api/v1/ratios/filter-options?${params.toString()}`
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' },
  })

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`
    try {
      const body = (await response.json()) as { detail?: unknown }
      if (typeof body.detail === 'string' && body.detail.trim()) {
        detail = body.detail
      }
    } catch {
      // Ignore non-JSON error payloads and keep status fallback message.
    }
    throw new RatiosApiError(response.status, detail)
  }

  try {
    return (await response.json()) as T
  } catch {
    throw new RatiosApiError(response.status, 'Invalid JSON response from server')
  }
}

export function fetchRatiosByUrl(
  url: string,
  signal?: AbortSignal,
): Promise<PaginatedRatiosResponse> {
  return fetchJson<PaginatedRatiosResponse>(url, signal)
}

export function fetchRatios(
  mode: RatioMode,
  state: RatiosQueryState,
  signal?: AbortSignal,
): Promise<PaginatedRatiosResponse> {
  return fetchRatiosByUrl(buildRatiosApiUrl(mode, state), signal)
}

export function fetchFilterOptions(
  thresholds: BaseRatiosThresholds,
  signal?: AbortSignal,
): Promise<RatiosFilterOptionsResponse> {
  return fetchJson<RatiosFilterOptionsResponse>(buildFilterOptionsApiUrl(thresholds), signal)
}
