'use client';

import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { PageHeader } from '@/components/ui/page-header';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useFilters } from '@/hooks/use-filters';
import { useLeaveLogs } from '@/hooks/use-leave';
import { PEOPLE, usePeopleFields } from '@/hooks/use-people-fields';
import { leaveApi, type LeaveLog } from '@/lib/api/leave';
import { type FilterField } from '@/lib/filters';
import { formatDateTime } from '@/lib/format';
import { type PrintColumn } from '@/lib/print-sheet';

const PRINT_COLUMNS: PrintColumn<LeaveLog>[] = [
    { header: 'Date', text: (l) => formatDateTime(l.created_at), width: 1.2 },
    { header: 'Name', text: (l) => l.employee_name, width: 1.4 },
    { header: 'Action', text: (l) => l.action },
    { header: 'Description', text: (l) => l.description, width: 2.5 }
];

export default function LeaveLogsPage() {
    const { hasPermission } = useAppPermissions();
    const filters = useFilters({ ...PEOPLE, from: '', to: '' });
    const people = usePeopleFields(hasPermission('hrm.leave.view'));
    const fields: FilterField[] = [...people, { kind: 'period', label: 'Period' }];
    const query = useLeaveLogs(filters.list);

    const columns: Column<LeaveLog>[] = [
        { header: 'Employee', cell: (l) => <span className="font-medium">{l.employee_name || l.employee || '—'}</span> },
        { header: 'Action', cell: (l) => l.action || '—' },
        { header: 'Description', cell: (l) => l.description || '—' },
        { header: 'Date', cell: (l) => formatDateTime(l.created_at) }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Leave Logs" subtitle="Audit trail of leave activity" />
            <FilteredTable
                filters={filters}
                fields={fields}
                noun="entry"
                plural="entries"
                query={query}
                print={{ title: 'Leave log', columns: PRINT_COLUMNS, load: leaveApi.listLogs }}
                columns={columns}
                rowKey={(l) => l.id}
                emptyTitle="No leave logs"
                emptyDescription="Leave activity will be recorded here."
            />
        </div>
    );
}
