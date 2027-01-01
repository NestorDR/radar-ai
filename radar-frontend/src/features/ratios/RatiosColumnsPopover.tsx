/**
 * Desktop-only Columns visibility popover for toggling the 11 optional columns
 * and resetting back to the 20 default visible columns.
 */

import type { ColumnVisibilityState } from '@tanstack/react-table'
import { Columns3, RotateCcw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  COLUMN_LABELS,
  DEFAULT_COLUMN_VISIBILITY,
  TOGGLEABLE_COLUMN_IDS,
  ratiosColumns,
} from '@/features/ratios/ratios-columns'

interface RatiosColumnsPopoverProps {
  columnVisibility: ColumnVisibilityState
  onChangeColumnVisibility: (next: ColumnVisibilityState) => void
}

export function RatiosColumnsPopover({
  columnVisibility,
  onChangeColumnVisibility,
}: RatiosColumnsPopoverProps) {
  const visibleCount =
    TOGGLEABLE_COLUMN_IDS.filter((id) => columnVisibility[id] !== false).length + 1

  function toggleColumn(columnId: string, checked: boolean) {
    onChangeColumnVisibility({
      ...columnVisibility,
      [columnId]: checked,
    })
  }

  return (
    <div className="hidden md:block">
      <Popover>
        {/* Base UI PopoverTrigger uses `render` instead of Radix `asChild` to avoid nested buttons. */}
        <PopoverTrigger
          render={
            <Button variant="outline" size="sm" aria-label="Toggle visible columns">
              <Columns3 className="size-3.5" aria-hidden="true" />
              <span>
                Columns ({visibleCount}/{ratiosColumns.length})
              </span>
            </Button>
          }
        />
        <PopoverContent align="end" className="w-64 p-2">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="text-xs font-medium text-muted-foreground">Visible columns</span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => onChangeColumnVisibility(DEFAULT_COLUMN_VISIBILITY)}
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              Reset
            </Button>
          </div>
          <div className="max-h-72 space-y-1 overflow-y-auto pt-1.5 pr-1">
            {TOGGLEABLE_COLUMN_IDS.map((id) => {
              const isVisible = columnVisibility[id] !== false
              return (
                <label
                  key={id}
                  className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-accent"
                >
                  <Checkbox
                    checked={isVisible}
                    onCheckedChange={(checked) => toggleColumn(id, Boolean(checked))}
                  />
                  <span className="truncate">{COLUMN_LABELS[id] ?? id}</span>
                </label>
              )
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
