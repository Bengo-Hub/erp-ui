'use client';

import { RefreshCw } from 'lucide-react';

import { PermissionGate } from '@/components/auth/permission-gate';
import { Button } from '@/components/ui/base';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { PageHeader } from '@/components/ui/page-header';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useFilters } from '@/hooks/use-filters';
import { useAccrueLeave, useLeaveBalances } from '@/hooks/use-leave';
import { useLeaveTypeOptions } from '@/hooks/use-option-hooks';
import { PEOPLE, usePeopleFields } from '@/hooks/use-people-fields';
import { leaveApi, type LeaveBalance } from '@/lib/api/leave';
import { recentYears, type FilterField } from '@/lib/filters';
import { todayISO } from '@/lib/format';
import { type PrintColumn } from '@/lib/print-sheet';

const typeName = (b: LeaveBalance) => b.leave_type_name || b.leave_category_name || b.category_name;
const entitled = (b: LeaveBalance) => b.entitled ?? b.total_days;
const used = (b: LeaveBalance) => b.used ?? b.used_days;
const remaining = (b: LeaveBalance) => b.remaining ?? b.balance;
const num = (v: unknown) => (v == null || v === '' ? '—' : String(v));

const PRINT_COLUMNS: PrintColumn<LeaveBalance>[] = [
    { header: 'Name', text: (b) => b.employee_name, width: 1.8 },
    { header: 'Leave type', text: typeName, width: 1.4 },
    { header: 'Year', text: (b) => b.year, center: true },
    { header: 'Entitled', text: entitled, number: true },
    { header: 'Used', text: used, number: true },
    { header: 'Remaining', text: remaining, number: true }
];

export default function LeaveBalancesPage() {
    const { hasPermission } = useAppPermissions();
    const filters = useFilters({ ...PEOPLE, category_id: '', year: '' });
    const { options: types } = useLeaveTypeOptions();
    const people = usePeopleFields(hasPermission('hrm.leave.view'));
    const fields: FilterField[] = [
        ...people,
        { kind: 'choice', key: 'category_id', label: 'Leave type', options: types },
        { kind: 'choice', key: 'year', label: 'Year', options: recentYears(todayISO()) }
    ];
    const query = useLeaveBalances(filters.list);
    const accrue = useAccrueLeave();

    const columns: Column<LeaveBalance>[] = [
        { header: 'Employee', cell: (b) => <span className="font-medium">{b.employee_name || b.employee || '—'}</span> },
        { header: 'Leave Type', cell: (b) => typeName(b) || '—' },
        { header: 'Year', cell: (b) => num(b.year) },
        { header: 'Entitled', className: 'text-right', headerClassName: 'text-right', cell: (b) => num(entitled(b)) },
        { header: 'Used', className: 'text-right', headerClassName: 'text-right', cell: (b) => num(used(b)) },
        { header: 'Remaining', className: 'text-right font-semibold', headerClassName: 'text-right', cell: (b) => num(remaining(b)) }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Leave Balances"
                subtitle="Entitled, used and remaining leave per employee"
                actions={
                    <PermissionGate permission="hrm.leave.manage">
                        <Button size="sm" variant="outline" disabled={accrue.isPending} onClick={() => accrue.mutate(undefined)}>
                            <RefreshCw className="mr-1.5 size-4" /> {accrue.isPending ? 'Running…' : 'Run Accrual'}
                        </Button>
                    </PermissionGate>
                }
            />
            <FilteredTable
                filters={filters}
                fields={fields}
                noun="balance"
                query={query}
                print={{ title: 'Leave balances', columns: PRINT_COLUMNS, load: leaveApi.listBalances }}
                columns={columns}
                rowKey={(b) => b.id}
                emptyTitle="No leave balances"
                emptyDescription="Balances are computed from entitlements and approved leave."
            />
        </div>
    );
}
