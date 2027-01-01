/**
 * Compact filter pill bar (Security, Time Frame, Eval, Gain Prob, Date) plus
 * More Filters popover (Strategy, Min Profit vs Change, Min Signals) and Clear reset.
 */

import { useRef, useState, type ReactNode } from 'react'
import { Calendar, ChevronDown, SlidersHorizontal, X } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { fromPercent, toPercent } from '@/lib/ratios-format'
import {
  countMoreFilterOverrides,
  DEFAULT_RATIOS_QUERY,
  getDatePresetRange,
  hasActiveFilters,
  mergeSelectedOptions,
  type DatePreset,
} from '@/lib/ratios-url-state'
import { cn } from '@/lib/utils'
import {
  isEvaluateOption,
  RATIO_MODES,
  type RatioMode,
  type RatiosFilterOptionsResponse,
  type RatiosQueryState,
} from '@/types/ratios'

interface RatiosFilterBarProps {
  mode: RatioMode
  query: RatiosQueryState
  filterOptions: RatiosFilterOptionsResponse | null
  filterOptionsError: string | null
  onRetryFilterOptions: () => void
  onUpdateQuery: (patch: Partial<RatiosQueryState>) => void
  onResetFilters: () => void
}

const GAIN_PROB_PRESETS = [0.5, 0.6, 0.7, 0.8] as const
const DATE_PRESETS: readonly { id: DatePreset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'this-week', label: 'This week' },
  { id: '7d', label: '7d' },
  { id: '10d', label: '10d' },
  { id: '30d', label: '30d' },
  { id: '90d', label: '90d' },
]

function toggleInList(list: string[], value: string, checked: boolean): string[] {
  if (checked) {
    return list.includes(value) ? list : [...list, value]
  }
  return list.filter((item) => item !== value)
}

interface FilterPopoverProps {
  active?: boolean
  onOpenChange?: (open: boolean) => void
  contentClassName: string
  trigger: ReactNode
  children: ReactNode
}

function FilterPopover({
  active = false,
  onOpenChange,
  contentClassName,
  trigger,
  children,
}: FilterPopoverProps) {
  return (
    <Popover onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className={cn(active && 'border-primary/60 bg-primary/10')}
          >
            {trigger}
          </Button>
        }
      />
      <PopoverContent align="start" className={contentClassName}>
        {children}
      </PopoverContent>
    </Popover>
  )
}

interface NumericDraftInputProps {
  value: number
  min?: number
  max?: number
  step?: number | 'any'
  onCommit: (value: number) => void
}

function NumericDraftInput({ value, min, max, step, onCommit }: NumericDraftInputProps) {
  // useState holds an in-progress numeric string (null when idle) so presets, Clear, and URL loads
  // reflect directly without a synchronizing useEffect.
  const [draft, setDraft] = useState<string | null>(null)
  // useRef prevents Escape-cancelled edits from committing on the blur fired as the Popover closes.
  const skipBlurCommitRef = useRef(false)

  function commit() {
    if (skipBlurCommitRef.current) {
      skipBlurCommitRef.current = false
      return
    }
    const trimmed = draft?.trim() ?? ''
    setDraft(null)
    if (trimmed === '') return
    const parsed = Number(trimmed)
    if (Number.isFinite(parsed)) {
      onCommit(parsed)
    }
  }

  return (
    <Input
      type="number"
      min={min}
      max={max}
      step={step}
      value={draft ?? String(value)}
      onChange={(e) => {
        skipBlurCommitRef.current = false
        setDraft(e.target.value)
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          skipBlurCommitRef.current = true
          setDraft(null)
        } else if (e.key === 'Enter') {
          commit()
        }
      }}
    />
  )
}

interface CheckboxFacetListProps {
  options: readonly string[]
  selected: readonly string[]
  emptyMessage: string
  boldItems?: boolean
  maxHeightClass?: string
  onToggle: (value: string, checked: boolean) => void
}

function CheckboxFacetList({
  options,
  selected,
  emptyMessage,
  boldItems = false,
  maxHeightClass = 'max-h-56',
  onToggle,
}: CheckboxFacetListProps) {
  if (options.length === 0) {
    return <p className="py-2 text-center text-xs text-muted-foreground">{emptyMessage}</p>
  }

  return (
    <div className={cn('space-y-1 overflow-y-auto pr-1', maxHeightClass)}>
      {options.map((option) => (
        <label
          key={option}
          className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-accent"
        >
          <Checkbox
            checked={selected.includes(option)}
            onCheckedChange={(checked) => onToggle(option, Boolean(checked))}
          />
          <span className={boldItems ? 'font-medium' : undefined}>{option}</span>
        </label>
      ))}
    </div>
  )
}

export function RatiosFilterBar({
  mode,
  query,
  filterOptions,
  filterOptionsError,
  onRetryFilterOptions,
  onUpdateQuery,
  onResetFilters,
}: RatiosFilterBarProps) {
  // useState keeps the Security search input local to this popover because typing a search
  // term should not trigger API requests or pollute the shareable URL.
  const [symbolSearch, setSymbolSearch] = useState('')

  const availableSymbols = mergeSelectedOptions(filterOptions?.symbols ?? [], query.symbols)
  const filteredSymbols = symbolSearch.trim()
    ? availableSymbols.filter((sym) => sym.toLowerCase().includes(symbolSearch.trim().toLowerCase()))
    : availableSymbols

  const availableTimeframes = mergeSelectedOptions(
    filterOptions?.timeframes ?? ['Day', 'Week'],
    query.timeframes,
  )
  const availableStrategies = mergeSelectedOptions(filterOptions?.strategies ?? [], query.strategies)
  const availableEvaluates = mergeSelectedOptions(
    filterOptions?.evaluates ?? ['Buy', 'Sell'],
    query.evaluate ? [query.evaluate] : [],
  ).filter(isEvaluateOption)
  const dateRange = filterOptions?.date_range
  const moreOverridesCount = countMoreFilterOverrides(query)
  const anyActiveFilter = hasActiveFilters(query)

  const gainProbPct = toPercent(query.min_gain_prob)
  const profitVsChangePct = toPercent(query.min_profit_vs_change)

  const isExitsView = mode === RATIO_MODES.bestExits
  const dateFieldLabel = isExitsView ? 'Exit Date' : 'Input Date'
  // Best Exits filters output_date on the backend; the other three views filter input_date.
  const minDateBound = isExitsView ? dateRange?.min_output_date : dateRange?.min_input_date
  const dateLabel =
    query.date_from || query.date_to
      ? `${dateFieldLabel}: ${query.date_from ?? '...'} → ${query.date_to ?? '...'}`
      : dateFieldLabel

  function updateDateBound(field: 'date_from' | 'date_to', rawValue: string) {
    const value = rawValue || null
    if (field === 'date_from') {
      onUpdateQuery({
        date_from: value,
        // Keep range non-inverted if the user types a From date after To.
        ...(value && query.date_to && value > query.date_to ? { date_to: value } : {}),
      })
      return
    }
    onUpdateQuery({
      date_to: value,
      ...(value && query.date_from && value < query.date_from ? { date_from: value } : {}),
    })
  }

  return (
    <section aria-label="Filters" className="flex flex-wrap items-center gap-2">
      {/* 1. Security multi-select pill */}
      <FilterPopover
        active={query.symbols.length > 0}
        onOpenChange={(open) => {
          if (!open) setSymbolSearch('')
        }}
        contentClassName="w-64 p-2"
        trigger={
          <>
            <span>Security{query.symbols.length > 0 ? ` (${query.symbols.length})` : ''}</span>
            <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
          </>
        }
      >
        <div className="space-y-2">
          <Input
            placeholder="Search ticker..."
            value={symbolSearch}
            onChange={(e) => setSymbolSearch(e.target.value)}
            aria-label="Search security ticker"
          />
          {query.symbols.length > 0 && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{query.symbols.length} selected</span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => onUpdateQuery({ symbols: [] })}
              >
                Clear
              </Button>
            </div>
          )}
          <CheckboxFacetList
            options={filteredSymbols}
            selected={query.symbols}
            emptyMessage="No symbols found"
            boldItems
            onToggle={(symbol, checked) =>
              onUpdateQuery({ symbols: toggleInList(query.symbols, symbol, checked) })
            }
          />
        </div>
      </FilterPopover>

      {/* 2. Time Frame multi-select pill */}
      <FilterPopover
        active={query.timeframes.length > 0}
        contentClassName="w-44 p-2"
        trigger={
          <>
            <span>
              Time Frame
              {query.timeframes.length > 0 ? `: ${query.timeframes.join(', ')}` : ''}
            </span>
            <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
          </>
        }
      >
        <CheckboxFacetList
          options={availableTimeframes}
          selected={query.timeframes}
          emptyMessage="No timeframes available"
          maxHeightClass="max-h-44"
          onToggle={(tf, checked) =>
            onUpdateQuery({ timeframes: toggleInList(query.timeframes, tf, checked) })
          }
        />
      </FilterPopover>

      {/* 3. Eval single-select pill */}
      <FilterPopover
        active={Boolean(query.evaluate)}
        contentClassName="w-36 p-1.5"
        trigger={
          <>
            <span>{query.evaluate ? `Eval: ${query.evaluate}` : 'Eval'}</span>
            <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
          </>
        }
      >
        <div className="flex flex-col gap-1">
          {([null, ...availableEvaluates] as const).map((option) => (
            <Button
              key={option ?? 'all'}
              type="button"
              variant={query.evaluate === option ? 'secondary' : 'ghost'}
              size="xs"
              className="justify-start"
              onClick={() => onUpdateQuery({ evaluate: option })}
            >
              {option ?? 'All'}
            </Button>
          ))}
        </div>
      </FilterPopover>

      {/* 4. Gain Prob threshold pill (defaults to >= 60%) */}
      <FilterPopover
        active={query.min_gain_prob !== DEFAULT_RATIOS_QUERY.min_gain_prob}
        contentClassName="w-64 space-y-2.5 p-2.5"
        trigger={
          <>
            <span className="font-mono tabular-nums">Gain Prob ≥ {gainProbPct}%</span>
            <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
          </>
        }
      >
        <div className="flex gap-1.5">
          {GAIN_PROB_PRESETS.map((preset) => (
            <Button
              key={preset}
              type="button"
              size="xs"
              variant={query.min_gain_prob === preset ? 'default' : 'outline'}
              onClick={() => onUpdateQuery({ min_gain_prob: preset })}
            >
              ≥ {Math.round(preset * 100)}%
            </Button>
          ))}
        </div>
        <label className="block space-y-1 text-xs">
          <span className="text-muted-foreground">Custom minimum (%)</span>
          <NumericDraftInput
            min={0}
            max={100}
            step={0.5}
            value={gainProbPct}
            onCommit={(num) => {
              const clamped = Math.min(100, Math.max(0, num))
              onUpdateQuery({ min_gain_prob: fromPercent(clamped) })
            }}
          />
        </label>
      </FilterPopover>

      {/* 5. Date range pill (unfiltered by default) */}
      <FilterPopover
        active={Boolean(query.date_from || query.date_to)}
        contentClassName="w-68 space-y-2.5 p-2.5"
        trigger={
          <>
            <Calendar className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span>{dateLabel}</span>
          </>
        }
      >
        <div className="flex flex-wrap gap-1.5">
          {DATE_PRESETS.map((preset) => (
            <Button
              key={preset.id}
              type="button"
              variant="outline"
              size="xs"
              onClick={() => onUpdateQuery(getDatePresetRange(preset.id))}
            >
              {preset.label}
            </Button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">From</span>
            <Input
              type="date"
              min={minDateBound ?? undefined}
              max={query.date_to ?? undefined}
              value={query.date_from ?? ''}
              onChange={(e) => updateDateBound('date_from', e.target.value)}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">To</span>
            <Input
              type="date"
              min={query.date_from ?? minDateBound ?? undefined}
              value={query.date_to ?? ''}
              onChange={(e) => updateDateBound('date_to', e.target.value)}
            />
          </label>
        </div>
        {(query.date_from || query.date_to) && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="w-full"
            onClick={() => onUpdateQuery({ date_from: null, date_to: null })}
          >
            Clear dates
          </Button>
        )}
      </FilterPopover>

      {/* More filters popover: Strategy, Min Profit vs Change, Min Signals */}
      <FilterPopover
        active={moreOverridesCount > 0}
        contentClassName="w-68 space-y-3 p-3"
        trigger={
          <>
            <SlidersHorizontal className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span>More filters</span>
            {moreOverridesCount > 0 && (
              <Badge variant="secondary" className="h-4 px-1.5 text-[11px]">
                {moreOverridesCount}
              </Badge>
            )}
          </>
        }
      >
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">Strategy</span>
          <CheckboxFacetList
            options={availableStrategies}
            selected={query.strategies}
            emptyMessage="No strategies available"
            maxHeightClass="max-h-36"
            onToggle={(strategy, checked) =>
              onUpdateQuery({ strategies: toggleInList(query.strategies, strategy, checked) })
            }
          />
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-border pt-2.5">
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">Min Profit vs Chg (%)</span>
            <NumericDraftInput
              step="any"
              value={profitVsChangePct}
              onCommit={(num) => onUpdateQuery({ min_profit_vs_change: fromPercent(num) })}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">Min Signals</span>
            <NumericDraftInput
              min={0}
              step={1}
              value={query.min_signals}
              onCommit={(num) => onUpdateQuery({ min_signals: Math.max(0, Math.round(num)) })}
            />
          </label>
        </div>
      </FilterPopover>

      {anyActiveFilter && (
        <Button type="button" variant="ghost" size="sm" onClick={onResetFilters}>
          <X className="size-3.5" aria-hidden="true" />
          <span>Clear</span>
        </Button>
      )}

      {filterOptionsError && (
        <div
          role="alert"
          className="flex items-center gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1 text-xs text-destructive"
        >
          <span className="max-w-52 truncate" title={filterOptionsError}>
            Filter options unavailable: {filterOptionsError}
          </span>
          <Button type="button" variant="ghost" size="xs" onClick={onRetryFilterOptions}>
            Retry
          </Button>
        </div>
      )}
    </section>
  )
}
