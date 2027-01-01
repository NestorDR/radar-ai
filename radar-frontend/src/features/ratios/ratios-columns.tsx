/**
 * Module-scoped TanStack Table v9 feature set, column definitions derived from RATIO_COLUMNS_META,
 * and mobile sort options. Defined at module scope so references remain stable across renders.
 */

import type { ReactNode } from 'react'
import {
  columnVisibilityFeature,
  rowSortingFeature,
  tableFeatures,
  type ColumnDef,
  type ColumnVisibilityState,
} from '@tanstack/react-table'

import {
  EvaluateLabel,
  MarketBadge,
  ProfitVsChangeBar,
  SecurityLink,
} from '@/features/ratios/ratios-cells'
import {
  formatDate,
  formatDecimal,
  formatIndicators,
  formatInputs,
  formatPercent,
  formatPrice,
  getResultTone,
} from '@/lib/ratios-format'
import { cn } from '@/lib/utils'
import {
  RATIO_COLUMNS_META,
  type RatioColumnId,
  type RatioItem,
  type SortableRatioField,
} from '@/types/ratios'

// Register only visibility and sorting; client row models are omitted because sorting/paging run on the server.
export const ratiosTableFeatures = tableFeatures({
  columnVisibilityFeature,
  rowSortingFeature,
})

// Hide secondary backtest/metadata columns by default while keeping them one click away.
export const DEFAULT_COLUMN_VISIBILITY: ColumnVisibilityState = Object.fromEntries(
  RATIO_COLUMNS_META.filter((col) => col.defaultVisible === false).map((col) => [col.id, false]),
)

export const COLUMN_LABELS = Object.fromEntries(
  RATIO_COLUMNS_META.map((col) => [col.id, col.label]),
) as Record<RatioColumnId, string>

export const TOGGLEABLE_COLUMN_IDS: readonly RatioColumnId[] = RATIO_COLUMNS_META.filter(
  (col) => col.hideable !== false,
).map((col) => col.id)

const MOBILE_SORT_FIELDS: readonly SortableRatioField[] = [
  'input_date',
  'output_date',
  'gain_prob',
  'profit_vs_change',
  'expected_pct',
  'last_result',
  'np_per_day',
  'net_profit',
  'symbol',
]

export const MOBILE_SORT_OPTIONS: readonly { field: SortableRatioField; label: string }[] =
  MOBILE_SORT_FIELDS.map((field) => ({
    field,
    label: COLUMN_LABELS[field],
  }))

function numericHeader(label: string) {
  return <span className="ml-auto block text-right">{label}</span>
}

function numericCell(value: string, extraClass?: string) {
  return <span className={cn('block text-right font-mono tabular-nums', extraClass)}>{value}</span>
}

const CELL_RENDERERS: Record<RatioColumnId, (item: RatioItem) => ReactNode> = {
  symbol: (item) => <SecurityLink symbol={item.symbol} />,
  strategy: (item) => <span className="whitespace-nowrap">{item.strategy}</span>,
  inputs: (item) => {
    const text = formatInputs(item.inputs)
    return (
      <span className="block max-w-44 truncate text-muted-foreground" title={text}>
        {text}
      </span>
    )
  },
  market: (item) => <MarketBadge market={item.market} />,
  evaluate: (item) => <EvaluateLabel value={item.evaluate} />,
  timeframe: (item) => <span className="text-muted-foreground">{item.timeframe}</span>,
  input_date: (item) => <span className="whitespace-nowrap">{formatDate(item.input_date)}</span>,
  input_price: (item) => numericCell(formatPrice(item.input_price)),
  stop_loss: (item) => numericCell(formatPrice(item.stop_loss), 'text-muted-foreground'),
  output_price: (item) => numericCell(formatPrice(item.output_price)),
  output_date: (item) => (
    <span className="whitespace-nowrap text-muted-foreground">{formatDate(item.output_date)}</span>
  ),
  last_result: (item) => {
    const val = item.last_result
    return numericCell(
      formatPercent(val, 2, true),
      getResultTone(val) !== 'neutral' ? 'font-bold' : 'font-bold text-muted-foreground',
    )
  },
  np_per_day: (item) => numericCell(formatPercent(item.np_per_day, 2)),
  gain_prob: (item) => numericCell(formatPercent(item.gain_prob, 1), 'font-medium'),
  expected_pct: (item) => numericCell(formatPercent(item.expected_pct, 1)),
  last_price: (item) => numericCell(formatPrice(item.last_price), 'font-medium'),
  current_indicators: (item) => {
    const text = formatIndicators(item.current_indicators)
    return (
      <span className="block max-w-52 truncate text-muted-foreground" title={text}>
        {text}
      </span>
    )
  },
  profit_vs_change: (item) => <ProfitVsChangeBar value={item.profit_vs_change} />,
  net_profit: (item) => numericCell(formatPercent(item.net_profit, 0)),
  net_change: (item) => numericCell(formatPercent(item.net_change, 0)),
  signals: (item) => numericCell(String(item.signals)),
  from_date: (item) => <span className="whitespace-nowrap">{formatDate(item.from_date)}</span>,
  to_date: (item) => <span className="whitespace-nowrap">{formatDate(item.to_date)}</span>,
  initial_price: (item) => numericCell(formatPrice(item.initial_price)),
  loss_prob: (item) => numericCell(formatPercent(item.loss_prob, 2)),
  average_gain: (item) => numericCell(formatPercent(item.average_gain, 1)),
  average_loss: (item) => numericCell(formatPercent(item.average_loss, 1)),
  payoff_ratio: (item) => numericCell(formatDecimal(item.payoff_ratio, 1)),
  exposure_pct: (item) => numericCell(formatPercent(item.exposure_pct, 1)),
  sector: (item) => (
    <span className="block max-w-44 truncate text-muted-foreground" title={item.sector ?? ''}>
      {item.sector ?? ''}
    </span>
  ),
  is_crypto: (item) => (item.is_crypto ? 'Yes' : 'No'),
}

export const ratiosColumns: ColumnDef<typeof ratiosTableFeatures, RatioItem>[] =
  RATIO_COLUMNS_META.map((col) => ({
    id: col.id,
    // Keep accessorKey so TanStack Table v9 creates accessorFn and enables column.getCanSort().
    accessorKey: col.id,
    header: col.align === 'right' ? () => numericHeader(col.label) : col.label,
    enableSorting: col.sortable !== false,
    enableHiding: col.hideable !== false,
    cell: ({ row }) => CELL_RENDERERS[col.id](row.original),
  }))
