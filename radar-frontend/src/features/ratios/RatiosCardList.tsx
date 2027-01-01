/**
 * Mobile (< 768px) card list replacing the wide desktop table.
 * Displays Bull/Bear left accent border, key decision metrics + Profit vs Change bar,
 * an expandable View details section, and a server-side Sort by control.
 */

import { useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  EvaluateLabel,
  LastResultPill,
  MarketBadge,
  ProfitVsChangeBar,
  SecurityLink,
} from '@/features/ratios/ratios-cells'
import { COLUMN_LABELS, MOBILE_SORT_OPTIONS } from '@/features/ratios/ratios-columns'
import {
  formatDate,
  formatIndicators,
  formatInputs,
  formatPercent,
  formatPrice,
  isBullMarket,
} from '@/lib/ratios-format'
import { cn } from '@/lib/utils'
import type { RatioItem, SortableRatioField, SortDirection } from '@/types/ratios'

interface RatiosCardListProps {
  items: RatioItem[]
  isLoading: boolean
  sortBy: SortableRatioField | null
  sortDir: SortDirection
  onSelectMobileSort: (field: SortableRatioField | null, dir: SortDirection) => void
}

const SKELETON_CARDS = 4

export function RatiosCardList({
  items,
  isLoading,
  sortBy,
  sortDir,
  onSelectMobileSort,
}: RatiosCardListProps) {
  // useState tracks which cards have expanded secondary metrics locally in the UI without
  // writing transient disclosure state into the URL.
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({})

  function toggleCardDetails(ratioId: number) {
    setExpandedIds((prev) => ({
      ...prev,
      [ratioId]: !prev[ratioId],
    }))
  }

  function handleSortFieldChange(value: string | null) {
    if (!value || value === 'default') {
      onSelectMobileSort(null, 'desc')
      return
    }
    onSelectMobileSort(value as SortableRatioField, sortDir)
  }

  function toggleDirection() {
    if (!sortBy) return
    onSelectMobileSort(sortBy, sortDir === 'desc' ? 'asc' : 'desc')
  }

  // Keep mobile Select valid even when desktop sorting picked a column outside the mobile presets.
  const sortOptions =
    sortBy && !MOBILE_SORT_OPTIONS.some((opt) => opt.field === sortBy)
      ? [{ field: sortBy, label: COLUMN_LABELS[sortBy] }, ...MOBILE_SORT_OPTIONS]
      : MOBILE_SORT_OPTIONS

  const activeSortLabel = sortBy ? COLUMN_LABELS[sortBy] : 'Default order'
  const showInitialSkeleton = isLoading && items.length === 0

  return (
    <div className="space-y-3 md:hidden">
      {/* Mobile Sort by bar */}
      <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2">
        <span className="text-xs font-medium text-muted-foreground">Sort by</span>
        <div className="flex items-center gap-1.5">
          <Select value={sortBy ?? 'default'} onValueChange={handleSortFieldChange}>
            <SelectTrigger size="sm" aria-label="Sort field">
              <SelectValue>{activeSortLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent align="end">
              <SelectItem value="default">Default order</SelectItem>
              {sortOptions.map((opt) => (
                <SelectItem key={opt.field} value={opt.field}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleDirection}
            aria-label={`Sort direction: ${sortDir}`}
            disabled={!sortBy}
          >
            {sortDir === 'asc' ? (
              <ArrowUp className="size-3.5" aria-hidden="true" />
            ) : (
              <ArrowDown className="size-3.5" aria-hidden="true" />
            )}
            <span className="text-xs uppercase">{sortDir}</span>
          </Button>
        </div>
      </div>

      {/* Setup cards or initial loading skeleton */}
      <div className="space-y-2.5">
        {showInitialSkeleton
          ? Array.from({ length: SKELETON_CARDS }, (_, idx) => (
              <div
                key={`skeleton-card-${idx}`}
                className="space-y-2.5 rounded-lg border border-border bg-card p-3"
              >
                <div className="flex justify-between">
                  <div className="h-4 w-32 animate-pulse rounded bg-muted" />
                  <div className="h-4 w-20 animate-pulse rounded bg-muted" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="h-6 animate-pulse rounded bg-muted" />
                  <div className="h-6 animate-pulse rounded bg-muted" />
                </div>
              </div>
            ))
          : items.map((item) => {
              const isBull = isBullMarket(item.market)
              const isExpanded = Boolean(expandedIds[item.ratio_id])
              const outputPriceText = formatPrice(item.output_price)

              return (
                <article
                  key={item.ratio_id}
                  className={cn(
                    'overflow-hidden rounded-lg border border-border border-l-4 bg-card shadow-xs',
                    isBull ? 'border-l-radar-bull' : 'border-l-radar-bear',
                  )}
                >
                  {/* Card header */}
                  <div
                    className={cn(
                      'border-b border-border/70 px-3 py-2.5',
                      isBull ? 'bg-radar-bull-bg/45' : 'bg-radar-bear-bg/45',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <SecurityLink symbol={item.symbol} className="text-sm" />
                        <MarketBadge market={item.market} className="text-[11px]" />
                        <EvaluateLabel value={item.evaluate} asBadge className="text-[11px]" />
                        <Badge variant="outline" className="bg-card/80 text-[11px]">
                          {item.timeframe}
                        </Badge>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatDate(item.input_date)}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>{item.strategy}</span>
                      <span>
                        {item.output_date
                          ? `Closed ${formatDate(item.output_date)}${outputPriceText ? ` · ${outputPriceText}` : ''}`
                          : 'Open position'}
                      </span>
                    </div>
                  </div>

                  {/* Card body */}
                  <div className="px-3 py-2.5">
                    {/* Core decision metrics grid */}
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <div className="flex items-center justify-between rounded bg-radar-current-bg px-1.5 py-0.5">
                        <span className="text-radar-current/90">Current ($)</span>
                        <span className="font-mono font-semibold tabular-nums text-radar-current">
                          {formatPrice(item.last_price)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-1">
                        <span className="text-muted-foreground">Last Result</span>
                        <LastResultPill value={item.last_result} />
                      </div>

                      <div className="flex items-center justify-between px-1">
                        <span className="text-muted-foreground">Input ($)</span>
                        <span className="font-mono tabular-nums">{formatPrice(item.input_price)}</span>
                      </div>
                      <div className="flex items-center justify-between px-1">
                        <span className="text-muted-foreground">Stop Loss ($)</span>
                        <span className="font-mono tabular-nums text-muted-foreground">
                          {formatPrice(item.stop_loss)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between px-1">
                        <span className="text-muted-foreground">Gain Prob</span>
                        <span className="font-mono font-medium tabular-nums">
                          {formatPercent(item.gain_prob, 1)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-1">
                        <span className="text-muted-foreground">Expected %</span>
                        <span className="font-mono tabular-nums">
                          {formatPercent(item.expected_pct, 1)}
                        </span>
                      </div>
                    </div>

                    {/* Always-visible Profit vs Change bar */}
                    <div className="mt-2 flex items-center justify-between gap-3 border-t border-border/70 pt-2 text-xs">
                      <span className="text-muted-foreground">Profit vs Change</span>
                      <ProfitVsChangeBar value={item.profit_vs_change} barWidthClass="w-16" />
                    </div>

                    {/* Expandable secondary details */}
                    <div className="mt-2 border-t border-border/50 pt-1.5">
                      <button
                        type="button"
                        onClick={() => toggleCardDetails(item.ratio_id)}
                        aria-expanded={isExpanded}
                        className="flex w-full cursor-pointer items-center justify-between py-0.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                      >
                        <span>View details</span>
                        {isExpanded ? (
                          <ChevronUp className="size-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="size-3.5" aria-hidden="true" />
                        )}
                      </button>

                      {isExpanded && (
                        <dl className="mt-2 space-y-1 text-xs">
                          <div className="flex justify-between gap-2">
                            <dt className="text-muted-foreground">Inputs</dt>
                            <dd className="text-right font-mono">{formatInputs(item.inputs)}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-muted-foreground">Indicators</dt>
                            <dd className="text-right font-mono">
                              {formatIndicators(item.current_indicators)}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-muted-foreground">NP Per Day</dt>
                            <dd className="font-mono tabular-nums">{formatPercent(item.np_per_day, 2)}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-muted-foreground">Net Profit</dt>
                            <dd className="font-mono tabular-nums">{formatPercent(item.net_profit, 0)}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-muted-foreground">Net Change</dt>
                            <dd className="font-mono tabular-nums">{formatPercent(item.net_change, 0)}</dd>
                          </div>
                        </dl>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
      </div>
    </div>
  )
}
