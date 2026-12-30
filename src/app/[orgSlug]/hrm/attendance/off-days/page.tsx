'use client';

import { CrudManager, type CrudFieldDef } from '@/components/crud/crud-manager';
import { type Column } from '@/components/ui/data-table';
import { FilterBar } from '@/components/ui/filter-bar';
import { PageHeader } from '@/components/ui/page-header';
import { PrintMenu } from '@/components/ui/print-menu';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useDeleteOffDay, useOffDays, useSaveOffDay } from '@/hooks/use-attendance';
import { useEmployeeOptions } from '@/hooks/use-employee-options';
import { useFilters } from '@/hooks/use-filters';
import { PEOPLE, usePeopleFields } from '@/hooks/use-people-fields';
import { attendanceApi, type OffDay } from '@/lib/api/attendance';
import { normalizeList } from '@/lib/api/drf';
import { listSheet } from '@/lib/api/print';
import { type FilterField } from '@/lib/filters';
import { formatDate } from '@/lib/format';
import { PAGE_SIZE } from '@/lib/hrm';
import { type PrintColumn } from '@/lib/print-sheet';

const PRINT_COLUMNS: PrintColumn<OffDay>[] = [
    { header: 'Staff number', text: (o) => o.employee_number, width: 1.2 },
    { header: 'Name', text: (o) => o.employee_name, width: 1.6 },
    { header: 'Date', text: (o) => formatDate(o.date) },
    { header: 'Reason', text: (o) => o.reason, width: 2 }
];

const fields: CrudFieldDef[] = [
    {
        name: 'employee_id',
        label: 'Employee',
        type: 'combobox',
        required: true,
        optionsHook: useEmployeeOptions,
        placeholder: 'Search employees…'
    },
    { name: 'date', label: 'Date', type: 'date', required: true },
    { name: 'reason', label: 'Reason', type: 'textarea', span2: true, placeholder: 'e.g. Family event, compensating a weekend shift' }
];

/** Dates arrive as RFC 3339; the date input wants YYYY-MM-DD. */
const dateOnly = (v?: string) => (v ? v.slice(0, 10) : '');

export default function OffDaysPage() {
    const { hasPermission } = useAppPermissions();
    const filters = useFilters({ ...PEOPLE, from: '', to: '' });
    const people = usePeopleFields(hasPermission('hrm.attendance.view'));
    const filterFields: FilterField[] = [...people, { kind: 'period', label: 'Period', ahead: true }];
    const { data, isLoading, error, refetch } = useOffDays(filters.list);
    const save = useSaveOffDay();
    const del = useDeleteOffDay();
    const { results: rows, count } = normalizeList<OffDay>(data);

    const columns: Column<OffDay>[] = [
        {
            header: 'Employee',
            cell: (o) => (
                <div>
                    <span className="font-medium">{o.employee_name || '—'}</span>
                    {o.employee_number ? <span className="block text-xs text-muted-foreground">{o.employee_number}</span> : null}
                </div>
            )
        },
        { header: 'Date', cell: (o) => formatDate(o.date) },
        { header: 'Reason', cell: (o) => o.reason || '—' }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Off Days" subtitle="Days off granted to individual employees" />
            <CrudManager
                rows={rows}
                columns={columns}
                fields={fields}
                isLoading={isLoading}
                error={error}
                onRetry={refetch}
                entityLabel="Off Day"
                perms={{ add: 'add_offday', change: 'change_offday', delete: 'delete_offday' }}
                toolbar={
                    <FilterBar
                        filters={filters}
                        fields={filterFields}
                        total={data ? count : undefined}
                        noun="day off"
                        plural="days off"
                        actions={<PrintMenu disabled={!count} sheet={listSheet({ title: 'Days off', noun: 'Days off', fields: filterFields, values: filters.values, columns: PRINT_COLUMNS, load: attendanceApi.offDays.list })} />}
                    />
                }
                emptyDescription="No days off here. Add one, or take off a filter."
                toForm={(o) => ({
                    employee_id: o?.employee_id ?? '',
                    date: dateOnly(o?.date),
                    reason: o?.reason ?? ''
                })}
                onSave={({ id, data }, done) =>
                    save.mutate(
                        {
                            id,
                            data: {
                                employee_id: String(data.employee_id ?? ''),
                                date: String(data.date ?? ''),
                                reason: String(data.reason ?? '').trim()
                            }
                        },
                        { onSuccess: done }
                    )
                }
                onDelete={(id, done) => del.mutate(id, { onSuccess: done })}
                saving={save.isPending}
                deleting={del.isPending}
                pagination={{ page: filters.page, pageSize: PAGE_SIZE, total: count, onPageChange: filters.setPage }}
            />
        </div>
    );
}
