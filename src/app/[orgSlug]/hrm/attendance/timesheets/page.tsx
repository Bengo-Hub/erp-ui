'use client';

import { Plus, Send } from 'lucide-react';
import { useState } from 'react';

import { ApprovalActions } from '@/components/hrm/approval-actions';
import { StatusBadge } from '@/components/hrm/status-badge';
import { PermissionGate } from '@/components/auth/permission-gate';
import { Button } from '@/components/ui/base';
import { type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { FilteredTable } from '@/components/ui/filtered-table';
import { Field, Input, Select } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { Tabs } from '@/components/ui/tabs';
import { IconButton } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useApproveTimesheet, useRejectTimesheet, useSaveTimesheet, useSubmitTimesheet, useTimesheets } from '@/hooks/use-attendance';
import { useEmployeeOptions } from '@/hooks/use-employee-options';
import { useFilters } from '@/hooks/use-filters';
import { PEOPLE, usePeopleFields } from '@/hooks/use-people-fields';
import { attendanceApi, type Timesheet } from '@/lib/api/attendance';
import { type FilterField } from '@/lib/filters';
import { formatDate } from '@/lib/format';
import { type PrintColumn } from '@/lib/print-sheet';

const VIEW = 'hrm.attendance.view';

const STATUSES = [
    { value: 'draft', label: 'Draft' },
    { value: 'submitted', label: 'Waiting for approval' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' }
];

const periodOf = (t: Timesheet) => `${formatDate(t.period_start ?? t.start_date)} – ${formatDate(t.period_end ?? t.end_date)}`;

const PRINT_COLUMNS: PrintColumn<Timesheet>[] = [
    { header: 'Staff number', text: (t) => t.employee_number, width: 1.2 },
    { header: 'Name', text: (t) => t.employee_name, width: 1.6 },
    { header: 'Period', text: periodOf, width: 1.8 },
    { header: 'Hours', text: (t) => t.total_hours, number: true },
    { header: 'Status', text: (t) => t.status }
];

export default function TimesheetsPage() {
    const { options: employees } = useEmployeeOptions();
    const [dialogOpen, setDialogOpen] = useState(false);
    const [form, setForm] = useState({ employee: '', period_start: '', period_end: '' });

    const { hasPermission } = useAppPermissions();
    const filters = useFilters({ ...PEOPLE, status: '', from: '', to: '' });
    const people = usePeopleFields(hasPermission(VIEW));
    const fields: FilterField[] = [...people, { kind: 'period', label: 'Period' }, { kind: 'choice', key: 'status', label: 'Status', options: STATUSES }];
    const query = useTimesheets(filters.list);
    const save = useSaveTimesheet();
    const submit = useSubmitTimesheet();
    const approve = useApproveTimesheet();
    const reject = useRejectTimesheet();

    const isPending = (t: Timesheet) => ['submitted', 'pending'].includes((t.status || '').toLowerCase());
    const isDraft = (t: Timesheet) => ['draft', ''].includes((t.status || '').toLowerCase());

    const columns: Column<Timesheet>[] = [
        {
            header: 'Employee',
            cell: (t) => (
                <div>
                    <span className="font-medium">{t.employee_name || '—'}</span>
                    {t.employee_number ? <span className="block text-xs text-muted-foreground">{t.employee_number}</span> : null}
                </div>
            )
        },
        { header: 'Period', cell: periodOf },
        { header: 'Total Hours', cell: (t) => t.total_hours ?? '—' },
        { header: 'Status', cell: (t) => <StatusBadge status={t.status} /> },
        {
            header: '',
            headerClassName: 'text-right',
            className: 'text-right',
            cell: (t) => (
                <div className="flex items-center justify-end gap-1">
                    {isDraft(t) && (
                        <PermissionGate permission="change_timesheet">
                            <IconButton label="Submit timesheet" onClick={() => submit.mutate(t.id)}>
                                <Send className="size-4 text-primary" />
                            </IconButton>
                        </PermissionGate>
                    )}
                    <ApprovalActions
                        size="sm"
                        pending={isPending(t)}
                        permission={['approve_timesheet', 'change_timesheet']}
                        onApprove={() => approve.mutate(t.id)}
                        onReject={(reason) => reject.mutate({ id: t.id, reason })}
                        approving={approve.isPending}
                        rejecting={reject.isPending}
                    />
                </div>
            )
        }
    ];

    const submitForm = () => {
        if (!form.employee || !form.period_start || !form.period_end) return;
        save.mutate(
            {
                data: {
                    // employee id is a UUID string — do not Number() it.
                    employee: form.employee,
                    period_start: form.period_start,
                    period_end: form.period_end
                }
            },
            {
                onSuccess: () => {
                    setDialogOpen(false);
                    setForm({ employee: '', period_start: '', period_end: '' });
                }
            }
        );
    };

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Timesheets"
                subtitle="Track and approve logged work hours"
                actions={
                    <PermissionGate permission="add_timesheet">
                        <Button size="sm" onClick={() => setDialogOpen(true)}>
                            <Plus className="mr-1.5 size-4" /> New Timesheet
                        </Button>
                    </PermissionGate>
                }
            />

            <FilteredTable
                header={
                    // Without the view permission the list holds the person's own timesheets only.
                    <PermissionGate permission={VIEW}>
                        <div className="border-b border-border px-4 pt-2">
                            <Tabs
                                tabs={[
                                    { key: '', label: 'All Timesheets' },
                                    { key: 'submitted', label: 'Approvals Queue' }
                                ]}
                                active={filters.values.status === 'submitted' ? 'submitted' : ''}
                                onChange={(status) => filters.set({ status })}
                            />
                        </div>
                    </PermissionGate>
                }
                filters={filters}
                fields={fields}
                noun="timesheet"
                query={query}
                print={{ title: 'Timesheets', columns: PRINT_COLUMNS, load: attendanceApi.timesheets.list }}
                columns={columns}
                rowKey={(t) => t.id}
                emptyTitle="No timesheets"
                emptyDescription="Create a timesheet to start logging hours."
            />

            <Dialog
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
                title="New Timesheet"
                footer={
                    <>
                        <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)} disabled={save.isPending}>
                            Cancel
                        </Button>
                        <Button size="sm" onClick={submitForm} disabled={save.isPending}>
                            {save.isPending ? 'Saving…' : 'Create'}
                        </Button>
                    </>
                }
            >
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Employee" htmlFor="ts-emp" required className="sm:col-span-2">
                        <Select id="ts-emp" value={form.employee} onChange={(e) => setForm((f) => ({ ...f, employee: e.target.value }))}>
                            <option value="">Select employee…</option>
                            {employees.map((o) => (
                                <option key={o.value} value={o.value}>
                                    {o.label}
                                </option>
                            ))}
                        </Select>
                    </Field>
                    <Field label="Period Start" htmlFor="ts-start" required>
                        <Input id="ts-start" type="date" value={form.period_start} onChange={(e) => setForm((f) => ({ ...f, period_start: e.target.value }))} />
                    </Field>
                    <Field label="Period End" htmlFor="ts-end" required>
                        <Input id="ts-end" type="date" value={form.period_end} onChange={(e) => setForm((f) => ({ ...f, period_end: e.target.value }))} />
                    </Field>
                </div>
            </Dialog>
        </div>
    );
}
