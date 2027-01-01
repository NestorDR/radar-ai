/**
 * Shared semantic cell components reused across both the desktop table (ratios-columns.tsx)
 * and mobile setup cards (RatiosCardList.tsx) to keep formatting and colors DRY.
 */

import { Badge } from '@/components/ui/badge'
import {
  formatPercent,
  getPerplexityFinanceUrl,
  getProfitVsChangeBarWidth,
} from '@/lib/ratios-format'
import { cn } from '@/lib/utils'

export function SecurityLink({ symbol, className }: { symbol: string; className?: string }) {
  return (
    <a
      href={getPerplexityFinanceUrl(symbol)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn('font-semibold text-primary hover:underline', className)}
    >
      {symbol}
    </a>
  )
}

export function MarketBadge({ market, className }: { market: string; className?: string }) {
  const isBull = market === 'Bull'
  return (
    <Badge
      variant="outline"
      className={cn(
        'border-transparent font-medium',
        isBull ? 'bg-radar-bull-bg text-radar-bull' : 'bg-radar-bear-bg text-radar-bear',
        className,
      )}
    >
      {market}
    </Badge>
  )
}

export function EvaluateLabel({
  value,
  asBadge = false,
  className,
}: {
  value: string
  asBadge?: boolean
  className?: string
}) {
  const isBuy = value === 'Buy'
  const colorClass = isBuy ? 'text-radar-bull' : 'text-radar-bear'
  if (asBadge) {
    return (
      <Badge variant="outline" className={cn('border-transparent', colorClass, className)}>
        {value}
      </Badge>
    )
  }
  return <span className={cn('font-medium', colorClass, className)}>{value}</span>
}

export function LastResultPill({
  value,
  className,
}: {
  value: number | null
  className?: string
}) {
  const isNegative = value !== null && value < 0
  const isPositive = value !== null && value > 0
  return (
    <span
      className={cn(
        'rounded px-1.5 py-0.5 font-mono font-bold tabular-nums',
        isNegative && 'bg-radar-bear-bg text-radar-bear',
        isPositive && 'bg-radar-bull-bg text-radar-bull',
        !isNegative && !isPositive && 'text-muted-foreground',
        className,
      )}
    >
      {formatPercent(value, 2, true)}
    </span>
  )
}

export function ProfitVsChangeBar({
  value,
  barWidthClass = 'w-14',
}: {
  value: number | null
  barWidthClass?: string
}) {
  const width = getProfitVsChangeBarWidth(value)
  return (
    <div className="flex items-center justify-end gap-2 font-mono tabular-nums">
      <span>{formatPercent(value, 0)}</span>
      <span
        className={cn(
          'h-1.5 shrink-0 overflow-hidden rounded-full bg-radar-bar-track',
          barWidthClass,
        )}
        aria-hidden="true"
      >
        <span
          className="block h-full rounded-full bg-radar-bar"
          style={{ width: `${width}%` }}
        />
      </span>
    </div>
  )
}
