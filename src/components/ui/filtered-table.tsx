'use client';

import { useEffect, type ReactNode } from 'react';

import { OutletFilter } from '@/components/outlet/outlet-filter';
import { Button, Card } from '@/components/ui/base';
import { DataTable, Pagination, type DataTableProps } from '@/components/ui/data-table';
import { FilterBar } from '@/components/ui/filter-bar';
import { PrintMenu } from '@/components/ui/print-menu';
import { type Filters } from '@/hooks/use-filters';
import { normalizeList, type ListParams, type Paginated } from '@/lib/api/drf';
import { listSheet } from '@/lib/api/print';
import { isDefault, type FilterField } from '@/lib/filters';
import { PAGE_SIZE } from '@/lib/hrm';
import { type PrintColumn } from '@/lib/print-sheet';

type TableProps<T> = Omit<DataTableProps<T>, 'rows' | 'isLoading' | 'error' | 'onRetry'>;

/**
 * A paged list with its filters, its pages and its print-out in one card. `query` is the page on
 * screen, loaded with `filters.list`; `print` loads every page with the same filters.
 */
export function FilteredTable<T>({
    filters,
    fields,
    noun,
    plural = `${noun}s`,
    query,
    print,
    actions,
    header,
    emptyTitle,
    emptyDescription,
    emptyAction,
    ...table
}: TableProps<T> & {
    filters: Filters;
    fields: FilterField[];
    /** What a row is called: "employee". */
    noun: string;
    plural?: string;
    query: { data?: Paginated<T> | T[]; isLoading: boolean; error: unknown; refetch: () => void };
    print?: { title: string; columns: PrintColumn<T>[]; load: (params: ListParams) => Promise<Paginated<T> | T[]>; notes?: string[] };
    /** Next to the print button. */
    actions?: ReactNode;
    /** Above the filters, such as tabs. */
    header?: ReactNode;
}) {
    const { results, count } = normalizeList<T>(query.data);
    const filtered = fields.some((f) => !isDefault(f, filters.values, filters.defaults));

    // The list got shorter than the page on screen, for example after another outlet was chosen.
    const lastPage = Math.ceil(count / PAGE_SIZE);
    const { page, setPage } = filters;
    useEffect(() => {
        if (!results.length && lastPage && page > lastPage) setPage(lastPage);
    });
    return (
        <Card>
            {header}
            <FilterBar
                filters={filters}
                fields={fields}
                total={query.data ? count : undefined}
                noun={noun}
                plural={plural}
                actions={
                    <>
                        {actions}
                        {print && <PrintMenu disabled={!count} sheet={listSheet({ ...print, noun: plural[0].toUpperCase() + plural.slice(1), fields, values: filters.values })} />}
                    </>
                }
            >
                {/* The top bar has no room for it on a phone. */}
                <OutletFilter className="md:hidden" />
            </FilterBar>
            <DataTable
                {...table}
                rows={results}
                isLoading={query.isLoading}
                error={query.error}
                onRetry={query.refetch}
                emptyTitle={filtered ? `No ${plural} match these filters` : emptyTitle}
                emptyDescription={filtered ? 'Take off a filter or choose a longer period.' : emptyDescription}
                emptyAction={
                    filtered ? (
                        <Button variant="outline" size="sm" onClick={filters.clear}>
                            Clear filters
                        </Button>
                    ) : (
                        emptyAction
                    )
                }
            />
            {count > 0 && (
                <div className="border-t border-border">
                    <Pagination page={filters.page} pageSize={PAGE_SIZE} total={count} onPageChange={filters.setPage} />
                </div>
            )}
        </Card>
    );
}
