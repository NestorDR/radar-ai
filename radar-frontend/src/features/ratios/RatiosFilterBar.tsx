/**
 * Compact filter pill bar (Security, Time Frame, Eval, Gain Prob, Date) plus
 * More Filters popover (Strategy, Min Profit vs Change, Min Signals) and Clear reset.
 */

import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { Calendar, ChevronDown, SlidersHorizontal, X } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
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
  type RatiosFilterOptionsResponse,
  type RatiosQueryState,
} from '@/types/ratios'

interface RatiosFilterBarProps {
  query: RatiosQueryState
  filterOptions: RatiosFilterOptionsResponse | null
  filterOptionsError: string | null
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

function pillTriggerClass(active: boolean): string | undefined {
  return cn(active && 'border-primary/60 bg-primary/10')
}

interface FilterPopoverProps {
  active?: boolean
  contentClassName: string
  trigger: ReactNode
  children: ReactNode
}

function FilterPopover({ active = false, contentClassName, trigger, children }: FilterPopoverProps) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button variant="outline" size="sm" className={pillTriggerClass(active)}>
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

function parseDraftNumber(draft: string | null): number | null {
  if (draft === null) return null
  const trimmed = draft.trim()
  if (trimmed === '') return null
  const num = Number(trimmed)
  return Number.isFinite(num) ? num : null
}

interface CheckboxFacetListProps {
  options: readonly string[]
  selected: readonly string[]
  emptyMessage: string
  errorMessage?: string | null
  boldItems?: boolean
  maxHeightClass?: string
  onToggle: (value: string, checked: boolean) => void
}

function CheckboxFacetList({
  options,
  selected,
  emptyMessage,
  errorMessage,
  boldItems = false,
  maxHeightClass = 'max-h-56',
  onToggle,
}: CheckboxFacetListProps) {
  if (options.length === 0) {
    return (
      <p className="py-2 text-center text-xs text-muted-foreground">
        {errorMessage ? `Unable to load options: ${errorMessage}` : emptyMessage}
      </p>
    )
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
  query,
  filterOptions,
  filterOptionsError,
  onUpdateQuery,
  onResetFilters,
}: RatiosFilterBarProps) {
  // useState keeps the Security search input local to this popover because typing a search
  // term should not trigger API requests or pollute the shareable URL.
  const [symbolSearch, setSymbolSearch] = useState('')

  // useState holds optional in-progress numeric drafts (null when not editing) so presets,
  // Clear, and URL loads reflect directly without a synchronizing useEffect.
  const [gainProbDraft, setGainProbDraft] = useState<string | null>(null)
  // useState holds the Min Profit vs Change (%) draft while typing until Enter or blur.
  const [profitVsChangeDraft, setProfitVsChangeDraft] = useState<string | null>(null)
  // useState holds the Min Signals integer draft while typing until Enter or blur.
  const [minSignalsDraft, setMinSignalsDraft] = useState<string | null>(null)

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

  const gainProbPct = Number((query.min_gain_prob * 100).toFixed(1))
  const profitVsChangePct = Math.round(query.min_profit_vs_change * 100)

  const dateLabel =
    query.date_from || query.date_to
      ? `${query.date_from ?? '...'} → ${query.date_to ?? '...'}`
      : 'Date'

  function commitGainProbDraft() {
    const num = parseDraftNumber(gainProbDraft)
    setGainProbDraft(null)
    if (num === null) return
    const clamped = Math.min(100, Math.max(0, num))
    // Support up to 1 decimal percent (e.g. 55.5% -> 0.555) without rounding to whole integers.
    onUpdateQuery({ min_gain_prob: Math.round(clamped * 10) / 1000 })
  }

  function commitProfitVsChangeDraft() {
    const num = parseDraftNumber(profitVsChangeDraft)
    setProfitVsChangeDraft(null)
    if (num === null) return
    onUpdateQuery({ min_profit_vs_change: num / 100 })
  }

  function commitMinSignalsDraft() {
    const num = parseDraftNumber(minSignalsDraft)
    setMinSignalsDraft(null)
    if (num === null || !Number.isInteger(num) || num < 0) return
    onUpdateQuery({ min_signals: num })
  }

  function handleEnterCommit(event: KeyboardEvent<HTMLInputElement>, commit: () => void) {
    if (event.key === 'Enter') {
      commit()
    }
  }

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
            errorMessage={filterOptionsError}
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
          <Input
            type="number"
            min={0}
            max={100}
            step={0.5}
            value={gainProbDraft ?? String(gainProbPct)}
            onChange={(e) => setGainProbDraft(e.target.value)}
            onBlur={commitGainProbDraft}
            onKeyDown={(e) => handleEnterCommit(e, commitGainProbDraft)}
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
              min={dateRange?.min_input_date ?? undefined}
              max={query.date_to ?? undefined}
              value={query.date_from ?? ''}
              onChange={(e) => updateDateBound('date_from', e.target.value)}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">To</span>
            <Input
              type="date"
              min={query.date_from ?? dateRange?.min_input_date ?? undefined}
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
            errorMessage={filterOptionsError}
            maxHeightClass="max-h-36"
            onToggle={(strategy, checked) =>
              onUpdateQuery({ strategies: toggleInList(query.strategies, strategy, checked) })
            }
          />
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-border pt-2.5">
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">Min Profit vs Chg (%)</span>
            <Input
              type="number"
              step={5}
              value={profitVsChangeDraft ?? String(profitVsChangePct)}
              onChange={(e) => setProfitVsChangeDraft(e.target.value)}
              onBlur={commitProfitVsChangeDraft}
              onKeyDown={(e) => handleEnterCommit(e, commitProfitVsChangeDraft)}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">Min Signals</span>
            <Input
              type="number"
              min={0}
              step={1}
              value={minSignalsDraft ?? String(query.min_signals)}
              onChange={(e) => setMinSignalsDraft(e.target.value)}
              onBlur={commitMinSignalsDraft}
              onKeyDown={(e) => handleEnterCommit(e, commitMinSignalsDraft)}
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
    </section>
  )
}
