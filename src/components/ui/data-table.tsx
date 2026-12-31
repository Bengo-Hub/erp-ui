'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type ReactNode } from 'react';

import { Button } from '@/components/ui/base';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/states';
import { pinnedCells, type Pin } from '@/lib/pinned';
import { cn } from '@/lib/utils';

export interface Column<T> {
    /** Header label. */
    header: ReactNode;
    /** Cell renderer. */
    cell: (row: T) => ReactNode;
    /** Optional extra cell class (e.g. text-right for numbers). */
    className?: string;
    /** Optional header class. */
    headerClassName?: string;
    /** What the column comes to. The table gets a last row with totals when any column has one. */
    total?: ReactNode;
    /** Keeps the column in view while the others scroll sideways: the first ones left, the last ones right. */
    pin?: Pin;
}

export interface DataTableProps<T> {
    columns: Column<T>[];
    rows: T[];
    rowKey: (row: T) => string | number;
    isLoading?: boolean;
    error?: unknown;
    onRetry?: () => void;
    emptyTitle?: string;
    emptyDescription?: ReactNode;
    emptyAction?: ReactNode;
    onRowClick?: (row: T) => void;
    /** Accessible name for the table (screen readers). */
    ariaLabel?: string;
}

/** Generic, presentational data table with loading / empty / error states. */
export function DataTable<T>({ columns, rows, rowKey, isLoading, error, onRetry, emptyTitle, emptyDescription, emptyAction, onRowClick, ariaLabel }: DataTableProps<T>) {
    if (error) return <ErrorState error={error} onRetry={onRetry} />;
    if (isLoading) return <TableSkeleton cols={columns.length || 4} />;
    if (!rows.length) return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;

    const pins = pinnedCells(columns.map((col) => col.pin));
    // A named table that scrolls sideways can be reached and scrolled with the keyboard (WCAG 2.1.1).
    return (
        <div className="overflow-x-auto focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring" {...(ariaLabel && { role: 'region', 'aria-label': ariaLabel, tabIndex: 0 })}>
            <table className="w-full border-collapse text-sm" aria-label={ariaLabel}>
                <thead>
                    <tr className="border-b border-border bg-accent/5 text-left">
                        {columns.map((col, i) => (
                            <th key={i} scope="col" style={pins[i]?.style} className={cn('px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground', col.headerClassName, pins[i]?.className)}>
                                {col.header}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr
                            key={rowKey(row)}
                            onClick={onRowClick ? () => onRowClick(row) : undefined}
                            tabIndex={onRowClick ? 0 : undefined}
                            onKeyDown={
                                onRowClick
                                    ? (e) => {
                                          if (e.key === 'Enter' || e.key === ' ') {
                                              e.preventDefault();
                                              onRowClick(row);
                                          }
                                      }
                                    : undefined
                            }
                            className={cn('border-b border-border/60 transition-colors hover:bg-accent/5', onRowClick && 'cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring')}
                        >
                            {columns.map((col, i) => (
                                <td key={i} style={pins[i]?.style} className={cn('px-4 py-3 text-foreground', col.className, pins[i]?.className)}>
                                    {col.cell(row)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
                {columns.some((col) => col.total !== undefined) && (
                    <tfoot>
                        <tr className="border-t border-border bg-accent/5 font-semibold">
                            {columns.map((col, i) => (
                                <td key={i} style={pins[i]?.style} className={cn('px-4 py-3 text-foreground', col.className, pins[i]?.className)}>
                                    {col.total}
                                </td>
                            ))}
                        </tr>
                    </tfoot>
                )}
            </table>
        </div>
    );
}

/** Page-based pager for DRF list endpoints. */
export function Pagination({ page, pageSize, total, onPageChange }: { page: number; pageSize: number; total: number; onPageChange: (page: number) => void }) {
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const to = Math.min(page * pageSize, total);
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm text-muted-foreground">
            <span>
                {from}–{to} of {total}
            </span>
            <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
                    <ChevronLeft className="size-4" aria-hidden />
                </Button>
                <span className="px-2 text-xs font-medium text-foreground">
                    {page} / {totalPages}
                </span>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} aria-label="Next page">
                    <ChevronRight className="size-4" aria-hidden />
                </Button>
            </div>
        </div>
    );
}
