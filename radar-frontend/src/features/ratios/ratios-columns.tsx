/**
 * Module-scoped TanStack Table v9 feature set, column definitions (20 default + 11 optional),
 * and mobile sort options. Defined at module scope so references remain stable across renders.
 */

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
} from '@/lib/ratios-format'
import { cn } from '@/lib/utils'
import type { RatioItem, SortableRatioField } from '@/types/ratios'

// Register only visibility and sorting; client row models are omitted because sorting/paging run on the server.
export const ratiosTableFeatures = tableFeatures({
  columnVisibilityFeature,
  rowSortingFeature,
})

// Hide the 11 secondary backtest/metadata columns by default while keeping them one click away.
export const DEFAULT_COLUMN_VISIBILITY: ColumnVisibilityState = {
  signals: false,
  from_date: false,
  to_date: false,
  initial_price: false,
  loss_prob: false,
  average_gain: false,
  average_loss: false,
  payoff_ratio: false,
  exposure_pct: false,
  sector: false,
  is_crypto: false,
}

export const COLUMN_LABELS: Record<string, string> = {
  symbol: 'Security',
  strategy: 'Strategy',
  inputs: 'Inputs',
  market: 'Market',
  evaluate: 'Eval',
  timeframe: 'Frame',
  input_date: 'Input Date',
  input_price: 'Input Price ($)',
  stop_loss: 'Stop Loss ($)',
  output_price: 'Output Price ($)',
  output_date: 'Output Date',
  last_result: 'Last Result',
  np_per_day: 'NP Per Day',
  gain_prob: 'Gain Prob',
  expected_pct: 'Expected %',
  last_price: 'Current Price ($)',
  current_indicators: 'Indicators',
  profit_vs_change: 'Profit vs Change',
  net_profit: 'Net Profit',
  net_change: 'Net Change',
  signals: 'Signals',
  from_date: 'From Date',
  to_date: 'To Date',
  initial_price: 'Initial Price ($)',
  loss_prob: 'Loss Prob',
  average_gain: 'Average Gain',
  average_loss: 'Average Loss',
  payoff_ratio: 'Payoff Ratio',
  exposure_pct: '% Exposure',
  sector: 'Sector',
  is_crypto: 'Crypto',
}

export const TOGGLEABLE_COLUMN_IDS: readonly string[] = Object.keys(COLUMN_LABELS).filter(
  (id) => id !== 'symbol',
)

const MOBILE_SORT_FIELDS: readonly SortableRatioField[] = [
  'input_date',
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
    label: COLUMN_LABELS[field] ?? field,
  }))

function numericHeader(label: string) {
  return <span className="ml-auto block text-right">{label}</span>
}

function numericCell(value: string, extraClass?: string) {
  return <span className={cn('block text-right font-mono tabular-nums', extraClass)}>{value}</span>
}

export const ratiosColumns: ColumnDef<typeof ratiosTableFeatures, RatioItem>[] = [
  {
    id: 'symbol',
    accessorKey: 'symbol',
    header: COLUMN_LABELS.symbol,
    enableHiding: false,
    cell: ({ row }) => <SecurityLink symbol={row.original.symbol} />,
  },
  {
    id: 'strategy',
    accessorKey: 'strategy',
    header: COLUMN_LABELS.strategy,
    cell: ({ row }) => <span className="whitespace-nowrap">{row.original.strategy}</span>,
  },
  {
    id: 'inputs',
    accessorKey: 'inputs',
    header: COLUMN_LABELS.inputs,
    enableSorting: false,
    cell: ({ row }) => {
      const text = formatInputs(row.original.inputs)
      return (
        <span className="block max-w-44 truncate text-muted-foreground" title={text}>
          {text}
        </span>
      )
    },
  },
  {
    id: 'market',
    accessorKey: 'market',
    header: COLUMN_LABELS.market,
    cell: ({ row }) => <MarketBadge market={row.original.market} />,
  },
  {
    id: 'evaluate',
    accessorKey: 'evaluate',
    header: COLUMN_LABELS.evaluate,
    cell: ({ row }) => <EvaluateLabel value={row.original.evaluate} />,
  },
  {
    id: 'timeframe',
    accessorKey: 'timeframe',
    header: COLUMN_LABELS.timeframe,
    cell: ({ row }) => <span className="text-muted-foreground">{row.original.timeframe}</span>,
  },
  {
    id: 'input_date',
    accessorKey: 'input_date',
    header: COLUMN_LABELS.input_date,
    cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.input_date)}</span>,
  },
  {
    id: 'input_price',
    accessorKey: 'input_price',
    header: () => numericHeader(COLUMN_LABELS.input_price),
    cell: ({ row }) => numericCell(formatPrice(row.original.input_price)),
  },
  {
    id: 'stop_loss',
    accessorKey: 'stop_loss',
    header: () => numericHeader(COLUMN_LABELS.stop_loss),
    cell: ({ row }) => numericCell(formatPrice(row.original.stop_loss), 'text-muted-foreground'),
  },
  {
    id: 'output_price',
    accessorKey: 'output_price',
    header: () => numericHeader(COLUMN_LABELS.output_price),
    cell: ({ row }) => numericCell(formatPrice(row.original.output_price)),
  },
  {
    id: 'output_date',
    accessorKey: 'output_date',
    header: COLUMN_LABELS.output_date,
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-muted-foreground">
        {formatDate(row.original.output_date)}
      </span>
    ),
  },
  {
    id: 'last_result',
    accessorKey: 'last_result',
    header: () => numericHeader(COLUMN_LABELS.last_result),
    cell: ({ row }) => {
      const val = row.original.last_result
      const isNonZero = val !== null && val !== 0
      return numericCell(
        formatPercent(val, 2, true),
        isNonZero ? 'font-bold' : 'font-bold text-muted-foreground',
      )
    },
  },
  {
    id: 'np_per_day',
    accessorKey: 'np_per_day',
    header: () => numericHeader(COLUMN_LABELS.np_per_day),
    cell: ({ row }) => numericCell(formatPercent(row.original.np_per_day, 2)),
  },
  {
    id: 'gain_prob',
    accessorKey: 'gain_prob',
    header: () => numericHeader(COLUMN_LABELS.gain_prob),
    cell: ({ row }) => numericCell(formatPercent(row.original.gain_prob, 1), 'font-medium'),
  },
  {
    id: 'expected_pct',
    accessorKey: 'expected_pct',
    header: () => numericHeader(COLUMN_LABELS.expected_pct),
    cell: ({ row }) => numericCell(formatPercent(row.original.expected_pct, 1)),
  },
  {
    id: 'last_price',
    accessorKey: 'last_price',
    header: () => numericHeader(COLUMN_LABELS.last_price),
    cell: ({ row }) => numericCell(formatPrice(row.original.last_price), 'font-medium'),
  },
  {
    id: 'current_indicators',
    accessorKey: 'current_indicators',
    header: COLUMN_LABELS.current_indicators,
    enableSorting: false,
    cell: ({ row }) => {
      const text = formatIndicators(row.original.current_indicators)
      return (
        <span className="block max-w-52 truncate text-muted-foreground" title={text}>
          {text}
        </span>
      )
    },
  },
  {
    id: 'profit_vs_change',
    accessorKey: 'profit_vs_change',
    header: () => numericHeader(COLUMN_LABELS.profit_vs_change),
    cell: ({ row }) => <ProfitVsChangeBar value={row.original.profit_vs_change} />,
  },
  {
    id: 'net_profit',
    accessorKey: 'net_profit',
    header: () => numericHeader(COLUMN_LABELS.net_profit),
    cell: ({ row }) => numericCell(formatPercent(row.original.net_profit, 0)),
  },
  {
    id: 'net_change',
    accessorKey: 'net_change',
    header: () => numericHeader(COLUMN_LABELS.net_change),
    cell: ({ row }) => numericCell(formatPercent(row.original.net_change, 0)),
  },
  // --- Optional columns (hidden by default; toggleable via the Columns menu) ---
  {
    id: 'signals',
    accessorKey: 'signals',
    header: () => numericHeader(COLUMN_LABELS.signals),
    cell: ({ row }) => numericCell(String(row.original.signals)),
  },
  {
    id: 'from_date',
    accessorKey: 'from_date',
    header: COLUMN_LABELS.from_date,
    cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.from_date)}</span>,
  },
  {
    id: 'to_date',
    accessorKey: 'to_date',
    header: COLUMN_LABELS.to_date,
    cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.to_date)}</span>,
  },
  {
    id: 'initial_price',
    accessorKey: 'initial_price',
    header: () => numericHeader(COLUMN_LABELS.initial_price),
    cell: ({ row }) => numericCell(formatPrice(row.original.initial_price)),
  },
  {
    id: 'loss_prob',
    accessorKey: 'loss_prob',
    header: () => numericHeader(COLUMN_LABELS.loss_prob),
    cell: ({ row }) => numericCell(formatPercent(row.original.loss_prob, 2)),
  },
  {
    id: 'average_gain',
    accessorKey: 'average_gain',
    header: () => numericHeader(COLUMN_LABELS.average_gain),
    cell: ({ row }) => numericCell(formatPercent(row.original.average_gain, 1)),
  },
  {
    id: 'average_loss',
    accessorKey: 'average_loss',
    header: () => numericHeader(COLUMN_LABELS.average_loss),
    cell: ({ row }) => numericCell(formatPercent(row.original.average_loss, 1)),
  },
  {
    id: 'payoff_ratio',
    accessorKey: 'payoff_ratio',
    header: () => numericHeader(COLUMN_LABELS.payoff_ratio),
    cell: ({ row }) => numericCell(formatDecimal(row.original.payoff_ratio, 1)),
  },
  {
    id: 'exposure_pct',
    accessorKey: 'exposure_pct',
    header: () => numericHeader(COLUMN_LABELS.exposure_pct),
    cell: ({ row }) => numericCell(formatPercent(row.original.exposure_pct, 1)),
  },
  {
    id: 'sector',
    accessorKey: 'sector',
    header: COLUMN_LABELS.sector,
    cell: ({ row }) => (
      <span className="block max-w-44 truncate text-muted-foreground" title={row.original.sector ?? ''}>
        {row.original.sector ?? ''}
      </span>
    ),
  },
  {
    id: 'is_crypto',
    accessorKey: 'is_crypto',
    header: COLUMN_LABELS.is_crypto,
    cell: ({ row }) => (row.original.is_crypto ? 'Yes' : 'No'),
  },
]
