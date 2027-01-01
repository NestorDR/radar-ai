/**
 * Top-level shell for the Ratios dashboard, supporting Best by Date, Best Entries,
 * Best Exits, and All Ratios via a compact toolbar selector and URL ?view= state.
 * Owns URL-backed mode/query state and passes data/callbacks down via unidirectional data flow.
 */

import { useEffect, useRef, useState } from 'react'
import type { ColumnVisibilityState } from '@tanstack/react-table'
import { AlertCircle, Check, ChevronDown, RotateCcw } from 'lucide-react'

import { AppHeader } from '@/components/layout/AppHeader'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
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
  isSameRatiosQuery,
  parseRatioModeFromSearch,
  parseRatiosQueryFromSearch,
  serializeRatiosQueryToSearch,
} from '@/lib/ratios-url-state'
import { cn } from '@/lib/utils'
import {
  DEFAULT_RATIO_MODE,
  RATIO_MODE_LIST,
  RATIO_MODES,
  type RatioMode,
  type RatiosQueryState,
  type SortableRatioField,
  type SortDirection,
} from '@/types/ratios'

const VIEW_META: Record<RatioMode, { label: string; description: string }> = {
  [RATIO_MODES.bestByDate]: {
    label: 'Best by Date',
    description: 'Open & closed · best per day',
  },
  [RATIO_MODES.bestEntries]: {
    label: 'Best Entries',
    description: 'Open positions · best per day',
  },
  [RATIO_MODES.bestExits]: {
    label: 'Best Exits',
    description: 'Closed positions · best per day',
  },
  [RATIO_MODES.all]: {
    label: 'All Ratios',
    description: 'All setups · ungrouped',
  },
}

export function RatiosView() {
  // useTheme manages the persisted dark/light preference and <html class="dark"> toggle.
  const { theme, toggleTheme } = useTheme()

  // useState with a lazy initializer reads the active view from ?view= once on mount.
  const [mode, setMode] = useState<RatioMode>(() =>
    parseRatioModeFromSearch(window.location.search),
  )

  // useState controls the view-selector Popover open state so choosing a view closes it.
  const [viewMenuOpen, setViewMenuOpen] = useState(false)

  // useState with a lazy initializer loads filter/sort/page state from the URL once on mount.
  const [query, setQuery] = useState<RatiosQueryState>(() =>
    parseRatiosQueryFromSearch(window.location.search),
  )

  // useRef tracks whether the next URL sync should push a history entry (view switch)
  // or replace the current one (filter/sort/page).
  const historyActionRef = useRef<'replace' | 'push'>('replace')

  // useState keeps desktop column visibility local because table layout preferences should not
  // clutter shareable filter URLs.
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>(
    DEFAULT_COLUMN_VISIBILITY,
  )

  // useEffect keeps the browser address bar synchronized whenever view or query state changes.
  useEffect(() => {
    const action = historyActionRef.current
    historyActionRef.current = 'replace'

    const serialized = serializeRatiosQueryToSearch(query, mode)
    const nextSearch = `?${serialized}`
    if (nextSearch === window.location.search) return

    if (action === 'push') {
      window.history.pushState(null, '', nextSearch)
    } else {
      window.history.replaceState(null, '', nextSearch)
    }
  }, [mode, query])

  // useEffect listens for browser Back/Forward navigation so view switches restore cleanly.
  useEffect(() => {
    function handlePopState() {
      setMode(parseRatioModeFromSearch(window.location.search))
      setQuery(parseRatiosQueryFromSearch(window.location.search))
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  // useRatiosData isolates API fetching, AbortController cleanup, and pagination state.
  const {
    items,
    total,
    totalPages,
    settledPage,
    settledPageSize,
    isLoading,
    error,
    filterOptions,
    filterOptionsError,
    retry,
    retryFilterOptions,
  } = useRatiosData(mode, query)

  const activeViewLabel = VIEW_META[mode].label

  // useEffect keeps the browser tab title aligned with the active ratios view.
  useEffect(() => {
    document.title = `Radar AI — ${activeViewLabel}`
  }, [activeViewLabel])

  function handleFilterPatch(patch: Partial<RatiosQueryState>) {
    // Functional updater avoids stale closures; skip state update on no-op clicks, otherwise reset page to 1.
    setQuery((prev) => {
      const next = { ...prev, ...patch }
      return isSameRatiosQuery(next, prev) ? prev : { ...next, page: 1 }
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
      return isSameRatiosQuery(prev, next) ? prev : next
    })
  }

  function handleSelectMode(nextMode: RatioMode) {
    setViewMenuOpen(false)
    if (nextMode === mode) return

    historyActionRef.current = 'push'
    setMode(nextMode)
    // Keep active filters and page_size across views, but reset page and custom sort so
    // each view opens on page 1 with its own backend default ordering.
    setQuery((prev) => ({
      ...prev,
      page: 1,
      sort_by: null,
      sort_dir: 'desc',
    }))
  }

  function handleResetHome() {
    if (mode !== DEFAULT_RATIO_MODE) {
      historyActionRef.current = 'push'
      setMode(DEFAULT_RATIO_MODE)
    }
    setQuery((prev) => (isSameRatiosQuery(prev, DEFAULT_RATIOS_QUERY) ? prev : DEFAULT_RATIOS_QUERY))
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
        {/* View-level toolbar: view selector, total count, filter pills, and desktop column selector */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Popover open={viewMenuOpen} onOpenChange={setViewMenuOpen}>
              <PopoverTrigger
                render={
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label="Select ratios view"
                    className="font-medium"
                  >
                    <span>{activeViewLabel}</span>
                    <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  </Button>
                }
              />
              <PopoverContent align="start" className="w-64 p-1.5">
                <div className="flex flex-col gap-0.5">
                  {RATIO_MODE_LIST.map((optionMode) => {
                    const option = VIEW_META[optionMode]
                    const selected = optionMode === mode
                    return (
                      <button
                        key={optionMode}
                        type="button"
                        aria-current={selected ? 'true' : undefined}
                        onClick={() => handleSelectMode(optionMode)}
                        className={cn(
                          'flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left transition-colors hover:bg-accent',
                          selected && 'bg-accent/80',
                        )}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-foreground">{option.label}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {option.description}
                          </div>
                        </div>
                        {selected && (
                          <Check className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                        )}
                      </button>
                    )
                  })}
                </div>
              </PopoverContent>
            </Popover>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {isLoading ? 'Loading...' : `${total.toLocaleString()} setups`}
            </span>
            <span className="hidden h-4 w-px bg-border sm:inline-block" aria-hidden="true" />
            <RatiosFilterBar
              mode={mode}
              query={query}
              filterOptions={filterOptions}
              filterOptionsError={filterOptionsError}
              onRetryFilterOptions={retryFilterOptions}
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
              key={`${mode}:${query.page}`}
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
          displayPage={settledPage}
          displayPageSize={settledPageSize}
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
