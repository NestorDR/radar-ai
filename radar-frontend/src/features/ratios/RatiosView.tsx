/**
 * Top-level shell for the Ratios dashboard, parameterized by `mode` so Best Entries,
 * Best Exits, and All Ratios can plug into the same component tree in a follow-up change.
 * Owns URL-backed query state and passes data/callbacks down via unidirectional data flow.
 */

import { useEffect, useState } from 'react'
import type { ColumnVisibilityState } from '@tanstack/react-table'
import { AlertCircle, RotateCcw } from 'lucide-react'

import { AppHeader } from '@/components/layout/AppHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { RatiosCardList } from '@/features/ratios/RatiosCardList'
import { RatiosColumnsPopover } from '@/features/ratios/RatiosColumnsPopover'
import { RatiosFilterBar } from '@/features/ratios/RatiosFilterBar'
import { RatiosPagination } from '@/features/ratios/RatiosPagination'
import { RatiosTable } from '@/features/ratios/RatiosTable'
import { DEFAULT_COLUMN_VISIBILITY } from '@/features/ratios/ratios-columns'
import { useRatiosData } from '@/hooks/use-ratios-data'
import { useTheme } from '@/hooks/use-theme'
import {
  DEFAULT_RATIOS_QUERY,
  parseRatiosQueryFromSearch,
  serializeRatiosQueryToSearch,
} from '@/lib/ratios-url-state'
import { cn } from '@/lib/utils'
import type { RatioMode, RatiosQueryState, SortableRatioField, SortDirection } from '@/types/ratios'

interface RatiosViewProps {
  mode?: RatioMode
}

const MODE_LABELS: Record<RatioMode, string> = {
  'best-by-date': 'Best by Date',
  'best-entries': 'Best Entries',
  'best-exits': 'Best Exits',
  all: 'All Ratios',
}

function isPatchNoOp(prev: RatiosQueryState, patch: Partial<RatiosQueryState>): boolean {
  for (const [key, value] of Object.entries(patch) as [
    keyof RatiosQueryState,
    RatiosQueryState[keyof RatiosQueryState],
  ][]) {
    const prevValue = prev[key]
    if (Array.isArray(value) && Array.isArray(prevValue)) {
      if (
        value.length !== prevValue.length ||
        value.some((item, idx) => item !== prevValue[idx])
      ) {
        return false
      }
      continue
    }
    if (value !== prevValue) {
      return false
    }
  }
  return true
}

export function RatiosView({ mode = 'best-by-date' }: RatiosViewProps) {
  // useTheme manages the persisted dark/light preference and <html class="dark"> toggle.
  const { theme, toggleTheme } = useTheme()

  // useState with a lazy initializer loads filter/sort/page state from the URL once on mount.
  const [query, setQuery] = useState<RatiosQueryState>(() =>
    parseRatiosQueryFromSearch(window.location.search),
  )

  // useState keeps desktop column visibility local because table layout preferences should not
  // clutter shareable filter URLs.
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>(
    DEFAULT_COLUMN_VISIBILITY,
  )

  // useEffect keeps the browser address bar synchronized whenever React query state changes.
  useEffect(() => {
    const serialized = serializeRatiosQueryToSearch(query)
    const nextUrl = serialized ? `?${serialized}` : window.location.pathname
    window.history.replaceState(null, '', nextUrl)
  }, [query])

  // useRatiosData isolates API fetching, AbortController cleanup, and pagination state.
  const { items, total, totalPages, isLoading, error, filterOptions, filterOptionsError, retry } =
    useRatiosData(mode, query)

  function handleFilterPatch(patch: Partial<RatiosQueryState>) {
    // Functional updater avoids stale closures; skip state update on no-op clicks, otherwise reset page to 1.
    setQuery((prev) => {
      if (isPatchNoOp(prev, patch)) return prev
      return {
        ...prev,
        ...patch,
        page: 1,
      }
    })
  }

  function handleResetFilters() {
    setQuery((prev) => {
      const next: RatiosQueryState = {
        ...DEFAULT_RATIOS_QUERY,
        page_size: prev.page_size,
        sort_by: prev.sort_by,
        sort_dir: prev.sort_dir,
      }
      return isPatchNoOp(prev, next) ? prev : next
    })
  }

  function handleResetHome() {
    setQuery((prev) => (isPatchNoOp(prev, DEFAULT_RATIOS_QUERY) ? prev : DEFAULT_RATIOS_QUERY))
  }

  function setSort(field: SortableRatioField | null, dir: SortDirection = 'desc') {
    setQuery((prev) => {
      if (prev.sort_by === field && prev.sort_dir === dir) return prev
      return { ...prev, sort_by: field, sort_dir: dir, page: 1 }
    })
  }

  function handleToggleDesktopSort(field: SortableRatioField) {
    // Cycle server sort order: desc -> asc -> default multi-column backend order.
    if (query.sort_by !== field) {
      setSort(field, 'desc')
      return
    }
    if (query.sort_dir === 'desc') {
      setSort(field, 'asc')
      return
    }
    setSort(null, 'desc')
  }

  return (
    <div className="flex min-h-screen w-full flex-col md:h-dvh md:overflow-hidden">
      <AppHeader theme={theme} onToggleTheme={toggleTheme} onResetHome={handleResetHome} />

      <main className="flex min-h-0 flex-1 flex-col gap-3 px-3 py-3 sm:px-5 sm:py-4">
        {/* View-level toolbar: active view badge, total count, filter pills, and desktop column selector */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="font-medium">
              {MODE_LABELS[mode]}
            </Badge>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {isLoading ? 'Loading...' : `${total.toLocaleString()} setups`}
            </span>
            <span className="hidden h-4 w-px bg-border sm:inline-block" aria-hidden="true" />
            <RatiosFilterBar
              query={query}
              filterOptions={filterOptions}
              filterOptionsError={filterOptionsError}
              onUpdateQuery={handleFilterPatch}
              onResetFilters={handleResetFilters}
            />
          </div>

          <div className="ml-auto">
            <RatiosColumnsPopover
              columnVisibility={columnVisibility}
              onChangeColumnVisibility={setColumnVisibility}
            />
          </div>
        </div>

        {error ? (
          <div className="flex-1">
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <Button type="button" variant="outline" size="xs" onClick={retry}>
                <RotateCcw className="size-3" aria-hidden="true" />
                Retry
              </Button>
            </div>
          </div>
        ) : !isLoading && items.length === 0 ? (
          total > 0 && totalPages > 0 && query.page > totalPages ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-border bg-card px-4 py-12 text-center">
              <p className="text-sm font-medium">Page {query.page} is out of range</p>
              <p className="max-w-md text-xs text-muted-foreground">
                Only {totalPages} {totalPages === 1 ? 'page is' : 'pages are'} available for the
                active filters.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setQuery((prev) => ({ ...prev, page: totalPages }))}
              >
                Go to last page
              </Button>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-border bg-card px-4 py-12 text-center">
              <p className="text-sm font-medium">No setups match the active filters</p>
              <p className="max-w-md text-xs text-muted-foreground">
                Adjust Gain Prob, Date, or facet filters to broaden the query.
              </p>
              <Button type="button" variant="outline" size="sm" onClick={handleResetFilters}>
                Reset filters
              </Button>
            </div>
          )
        ) : (
          <div
            className={cn(
              'flex min-h-0 flex-1 flex-col',
              isLoading && items.length > 0 && 'opacity-65 transition-opacity',
            )}
          >
            <RatiosTable
              items={items}
              isLoading={isLoading}
              columnVisibility={columnVisibility}
              sortBy={query.sort_by}
              sortDir={query.sort_dir}
              onToggleSort={handleToggleDesktopSort}
            />
            <RatiosCardList
              items={items}
              isLoading={isLoading}
              sortBy={query.sort_by}
              sortDir={query.sort_dir}
              onSelectMobileSort={setSort}
            />
          </div>
        )}

        <RatiosPagination
          page={query.page}
          pageSize={query.page_size}
          visibleCount={items.length}
          total={total}
          totalPages={totalPages}
          isLoading={isLoading}
          onPageChange={(nextPage) =>
            setQuery((prev) => (prev.page === nextPage ? prev : { ...prev, page: nextPage }))
          }
          onPageSizeChange={(nextSize) =>
            setQuery((prev) =>
              prev.page_size === nextSize ? prev : { ...prev, page_size: nextSize, page: 1 },
            )
          }
        />
      </main>
    </div>
  )
}
