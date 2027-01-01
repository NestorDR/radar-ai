/**
 * Server-side pagination footer displaying active range, page_size selector (25/50/100/200),
 * and First/Previous/Next/Last navigation controls.
 */

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { getPaginationRange, PAGE_SIZE_OPTIONS } from '@/lib/ratios-url-state'
import { cn } from '@/lib/utils'

interface RatiosPaginationProps {
  page: number
  pageSize: number
  displayPage: number
  displayPageSize: number
  visibleCount: number
  total: number
  totalPages: number
  isLoading: boolean
  onPageChange: (nextPage: number) => void
  onPageSizeChange: (nextSize: number) => void
}

export function RatiosPagination({
  page,
  pageSize,
  displayPage,
  displayPageSize,
  visibleCount,
  total,
  totalPages,
  isLoading,
  onPageChange,
  onPageSizeChange,
}: RatiosPaginationProps) {
  const { start, end } = getPaginationRange(displayPage, displayPageSize, total, visibleCount)
  const isOutOfRange = totalPages > 0 && page > totalPages

  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
      <div className={cn('font-mono tabular-nums', isLoading && 'opacity-65')}>
        Showing <span className="font-medium text-foreground">{start}</span>–
        <span className="font-medium text-foreground">{end}</span> of{' '}
        <span className="font-medium text-foreground">{total.toLocaleString()}</span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <span>Rows</span>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => {
              const parsed = Number(value)
              if (Number.isInteger(parsed)) onPageSizeChange(parsed)
            }}
          >
            <SelectTrigger size="sm" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {PAGE_SIZE_OPTIONS.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-1.5">
          <span className={cn('font-mono tabular-nums', isOutOfRange && 'font-medium text-destructive')}>
            Page {totalPages === 0 ? 0 : displayPage} of {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onPageChange(1)}
            disabled={isLoading || totalPages === 0 || page <= 1}
            aria-label="First page"
          >
            <ChevronsLeft className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">First</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              onPageChange(totalPages > 0 ? Math.min(page - 1, totalPages) : 1)
            }
            disabled={isLoading || totalPages === 0 || page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Previous</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page + 1)}
            disabled={isLoading || page >= totalPages}
            aria-label="Next page"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onPageChange(totalPages)}
            disabled={isLoading || totalPages <= 1 || page >= totalPages}
            aria-label="Last page"
          >
            <span className="hidden sm:inline">Last</span>
            <ChevronsRight className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </footer>
  )
}
