/**
 * Desktop (>= 768px) ratios table powered by TanStack Table v9 (`useTable` + `tableFeatures`).
 * Uses a native semantic <table> inside a single scroll container so sticky headers and the
 * sticky left Security column work without nested overflow-x wrappers breaking position: sticky.
 */

import { flexRender, useTable, type ColumnVisibilityState, type SortingState } from '@tanstack/react-table'
import { ArrowDown, ArrowUp } from 'lucide-react'

import { ratiosColumns, ratiosTableFeatures } from '@/features/ratios/ratios-columns'
import { getResultTone, isBullMarket } from '@/lib/ratios-format'
import { cn } from '@/lib/utils'
import type { RatioItem, SortableRatioField, SortDirection } from '@/types/ratios'

interface RatiosTableProps {
  items: RatioItem[]
  isLoading: boolean
  columnVisibility: ColumnVisibilityState
  sortBy: SortableRatioField | null
  sortDir: SortDirection
  onToggleSort: (field: SortableRatioField) => void
}

const SKELETON_ROWS = 8

export function RatiosTable({
  items,
  isLoading,
  columnVisibility,
  sortBy,
  sortDir,
  onToggleSort,
}: RatiosTableProps) {
  // Derive TanStack SortingState during render instead of duplicating sortBy/sortDir in useState.
  const sorting: SortingState = sortBy ? [{ id: sortBy, desc: sortDir === 'desc' }] : []

  // useTable (TanStack v9) manages column definitions, visibility, and sort indicators
  // while manualSorting delegates actual sorting and pagination to radar-backend.
  const table = useTable({
    features: ratiosTableFeatures,
    data: items,
    columns: ratiosColumns,
    manualSorting: true,
    state: {
      columnVisibility,
      sorting,
    },
  })

  const visibleColumns = table.getVisibleLeafColumns()
  const showInitialSkeleton = isLoading && items.length === 0

  return (
    <div className="hidden min-h-0 flex-1 md:flex md:flex-col">
      <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-border bg-card shadow-xs">
        <table className="w-full border-separate border-spacing-0 text-xs">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const isSymbol = header.column.id === 'symbol'
                  const canSort = header.column.getCanSort()
                  const sorted = header.column.getIsSorted()

                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={
                        sorted === 'asc'
                          ? 'ascending'
                          : sorted === 'desc'
                            ? 'descending'
                            : canSort
                              ? 'none'
                              : undefined
                      }
                      className={cn(
                        'sticky top-0 border-b border-border bg-muted px-2 py-2.5 text-left font-medium whitespace-nowrap text-muted-foreground select-none',
                        isSymbol ? 'left-0 z-30 border-r border-border' : 'z-20',
                      )}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={() => onToggleSort(header.column.id as SortableRatioField)}
                          className="inline-flex w-full cursor-pointer items-center gap-1 text-left transition-colors hover:text-foreground"
                        >
                          <span className="flex-1">
                            {flexRender(header.column.columnDef.header, header.getContext())}
                          </span>
                          {sorted === 'asc' ? (
                            <ArrowUp className="size-3 shrink-0 text-primary" aria-hidden="true" />
                          ) : sorted === 'desc' ? (
                            <ArrowDown className="size-3 shrink-0 text-primary" aria-hidden="true" />
                          ) : null}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {showInitialSkeleton
              ? Array.from({ length: SKELETON_ROWS }, (_, rowIdx) => (
                <tr key={`skeleton-${rowIdx}`}>
                  {visibleColumns.map((col) => {
                    const isSymbol = col.id === 'symbol'
                    return (
                      <td
                        key={col.id}
                        className={cn(
                          'border-b border-border/70 px-2 py-2.5',
                          isSymbol && 'sticky left-0 z-10 border-r border-border bg-card',
                        )}
                      >
                        <div className="h-3.5 w-16 animate-pulse rounded bg-muted" />
                      </td>
                    )
                  })}
                </tr>
              ))
              : table.getRowModel().rows.map((row) => {
                  const isBear = !isBullMarket(row.original.market)
                  const resultTone = getResultTone(row.original.last_result)

                  return (
                    <tr
                      key={row.original.ratio_id}
                      className={cn('group transition-colors', isBear && 'bg-radar-bear-row')}
                    >
                      {row.getVisibleCells().map((cell) => {
                        const isSymbol = cell.column.id === 'symbol'
                        const isNegResultCell =
                          cell.column.id === 'last_result' && resultTone === 'negative'
                        const isPosResultCell =
                          cell.column.id === 'last_result' && resultTone === 'positive'
                        const isCurrentPriceCell = cell.column.id === 'last_price'
                        const isSignalPriceCell =
                          cell.column.id === 'input_price' || cell.column.id === 'output_price'
                        const hasFullFill =
                          isNegResultCell ||
                          isPosResultCell ||
                          isCurrentPriceCell ||
                          isSignalPriceCell

                        return (
                          <td
                            key={cell.id}
                            className={cn(
                              'border-b border-border/70 px-2 py-2 align-middle whitespace-nowrap',
                              // Keep sticky Security cell opaque on both rest and hover so scrolled columns never bleed through.
                              isSymbol &&
                                (isBear
                                  ? 'sticky left-0 z-10 border-r border-border bg-radar-bear-row group-hover:bg-accent'
                                  : 'sticky left-0 z-10 border-r border-border bg-card group-hover:bg-accent'),
                              // Full-bleed cell fills (spanning padding) for non-zero Last Result, Current Price, and Input/Output Prices.
                              isNegResultCell &&
                                'bg-radar-bear-bg text-radar-bear group-hover:brightness-110',
                              isPosResultCell &&
                                'bg-radar-bull-bg text-radar-bull group-hover:brightness-110',
                              isCurrentPriceCell &&
                                'bg-radar-current-bg text-radar-current group-hover:brightness-110',
                              isSignalPriceCell && 'bg-muted/55 group-hover:bg-accent/60',
                              !isSymbol && !hasFullFill && 'group-hover:bg-accent/40',
                            )}
                          >
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
