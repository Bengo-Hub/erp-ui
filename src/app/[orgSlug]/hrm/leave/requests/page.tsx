'use client';

import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';

import { ApprovalActions } from '@/components/hrm/approval-actions';
import { StatusBadge } from '@/components/hrm/status-badge';
import { Button } from '@/components/ui/base';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { PageHeader } from '@/components/ui/page-header';
import { Tabs } from '@/components/ui/tabs';
import { IconButton } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useFilters } from '@/hooks/use-filters';
import { useApproveLeave, useLeaveRequests, useRejectLeave } from '@/hooks/use-leave';
import { useLeaveTypeOptions } from '@/hooks/use-option-hooks';
import { PEOPLE, usePeopleFields } from '@/hooks/use-people-fields';
import { leaveApi, type LeaveRequest } from '@/lib/api/leave';
import { type FilterField } from '@/lib/filters';
import { formatDate } from '@/lib/format';
import { REQUEST_STATUSES } from '@/lib/hrm';
import { type PrintColumn } from '@/lib/print-sheet';

import { LeaveFormDialog } from './_leave-form-dialog';

const typeName = (r: LeaveRequest) => r.leave_category_name || r.category_name;

const PRINT_COLUMNS: PrintColumn<LeaveRequest>[] = [
    { header: 'Name', text: (r) => r.employee_name, width: 1.6 },
    { header: 'Leave type', text: typeName, width: 1.2 },
    { header: 'From', text: (r) => formatDate(r.start_date) },
    { header: 'To', text: (r) => formatDate(r.end_date) },
    { header: 'Days', text: (r) => r.number_of_days ?? r.days, number: true, width: 0.6 },
    { header: 'Reason', text: (r) => r.reason, width: 1.8 },
    { header: 'Status', text: (r) => r.status }
];

export default function LeaveRequestsPage() {
    const [applyOpen, setApplyOpen] = useState(false);
    const [toEdit, setToEdit] = useState<LeaveRequest | null>(null);
    const { hasPermission } = useAppPermissions();
    const canManage = hasPermission('hrm.leave.manage');

    const filters = useFilters({ ...PEOPLE, category_id: '', status: '', from: '', to: '' });
    const { options: types } = useLeaveTypeOptions();
    const people = usePeopleFields(hasPermission('hrm.leave.view'));
    const fields: FilterField[] = [
        ...people,
        { kind: 'choice', key: 'category_id', label: 'Leave type', options: types },
        { kind: 'period', label: 'Period', ahead: true },
        { kind: 'choice', key: 'status', label: 'Status', options: REQUEST_STATUSES }
    ];
    const query = useLeaveRequests(filters.list);
    const approve = useApproveLeave();
    const reject = useRejectLeave();

    const columns: Column<LeaveRequest>[] = [
        {
            header: 'Employee',
            cell: (r) => <span className="font-medium">{r.employee_name || r.employee || '—'}</span>
        },
        { header: 'Type', cell: (r) => typeName(r) || '—' },
        { header: 'From', cell: (r) => formatDate(r.start_date) },
        { header: 'To', cell: (r) => formatDate(r.end_date) },
        { header: 'Days', cell: (r) => r.number_of_days ?? r.days ?? '—' },
        { header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
        {
            header: '',
            headerClassName: 'text-right',
            className: 'text-right',
            cell: (r) => {
                const pending = (r.status || '').toLowerCase() === 'pending';
                return (
                    <div className="flex items-center justify-end gap-1">
                        {canManage && pending && (
                            <IconButton label="Edit request" onClick={() => setToEdit(r)}>
                                <Pencil className="size-4" />
                            </IconButton>
                        )}
                        <ApprovalActions
                            size="sm"
                            pending={pending}
                            permission={['change_leaverequest', 'approve_leaverequest']}
                            onApprove={() => approve.mutate(r.id)}
                            onReject={(reason) => reject.mutate({ id: r.id, reason })}
                            approving={approve.isPending}
                            rejecting={reject.isPending}
                        />
                    </div>
                );
            }
        }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Leave Requests"
                subtitle="Apply for leave and manage approvals"
                actions={
                    <Button size="sm" onClick={() => setApplyOpen(true)}>
                        <Plus className="mr-1.5 size-4" /> Apply for Leave
                    </Button>
                }
            />

            <FilteredTable
                header={
                    <div className="border-b border-border px-4 pt-2">
                        <Tabs
                            tabs={[
                                { key: '', label: 'All Requests' },
                                { key: 'pending', label: 'Approvals Queue' }
                            ]}
                            active={filters.values.status === 'pending' ? 'pending' : ''}
                            onChange={(status) => filters.set({ status })}
                        />
                    </div>
                }
                filters={filters}
                fields={fields}
                noun="request"
                query={query}
                print={{ title: 'Leave requests', columns: PRINT_COLUMNS, load: leaveApi.listRequests }}
                columns={columns}
                rowKey={(r) => r.id}
                emptyTitle="No leave requests"
                emptyDescription="Leave requests will appear here once submitted."
            />

            {/* HR files for anyone; everyone else files for themselves. */}
            <LeaveFormDialog self={!canManage} open={applyOpen} onClose={() => setApplyOpen(false)} />
            <LeaveFormDialog open={!!toEdit} request={toEdit} onClose={() => setToEdit(null)} />
        </div>
    );
}
