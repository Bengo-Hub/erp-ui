'use client';

import { Calculator, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import { Badge, Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { Input } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useFilters } from '@/hooks/use-filters';
import { useInheritedValue } from '@/hooks/use-inherited-setting';
import { useAttendanceDeductions, useComputeAttendanceDeductions, useReviewAttendanceDeductions } from '@/hooks/use-payroll';
import { PEOPLE, usePeopleFields } from '@/hooks/use-people-fields';
import { normalizeList, type ListParams } from '@/lib/api/drf';
import { payrollApi, type AttendanceDeduction, type AttendanceDeductionStatus } from '@/lib/api/payroll';
import { ATTENDANCE_PAY_PATH, deductionsNote, type AttendancePay } from '@/lib/attendance-pay';
import { type FilterField } from '@/lib/filters';
import { formatMonth, todayISO } from '@/lib/format';
import { payrollMonths } from '@/lib/payroll-month';
import { allRows, type PrintColumn } from '@/lib/print-sheet';
import { formatMoney } from '@/lib/utils';

const STATUSES: { value: AttendanceDeductionStatus; label: string; variant: 'warning' | 'success' | 'secondary' | 'default' }[] = [
    { value: 'pending', label: 'To review', variant: 'warning' },
    { value: 'approved', label: 'Approved', variant: 'success' },
    { value: 'waived', label: 'Waived', variant: 'secondary' },
    { value: 'applied', label: 'On payslip', variant: 'default' }
];
const statusOf = (r: AttendanceDeduction) => STATUSES.find((s) => s.value === r.status) ?? STATUSES[0];
const kindOf = (r: AttendanceDeduction) => (r.kind === 'absence' ? 'Absence' : 'Late arrival');

type Action = 'approve' | 'waive' | 'reopen';
const ACTIONS: Record<Action, { verb: string; from: AttendanceDeductionStatus[]; text: string }> = {
    approve: { verb: 'Approve', from: ['pending'], text: 'Approved deductions are taken off gross pay in the next payroll run for this month.' },
    waive: { verb: 'Waive', from: ['pending'], text: 'Waived deductions are never taken off. You can reopen them later.' },
    reopen: { verb: 'Reopen', from: ['approved', 'waived'], text: 'Reopened deductions go back to review. They are worked out again the next time you work out the month.' }
};

const PRINT: PrintColumn<AttendanceDeduction>[] = [
    { header: 'Employee', text: (r) => r.employee_name, width: 1.5 },
    { header: 'Kind', text: kindOf, width: 0.9 },
    { header: 'How it was worked out', text: (r) => r.basis, width: 2.4 },
    { header: 'Amount', text: (r) => r.amount, number: true },
    { header: 'Status', text: (r) => statusOf(r).label, width: 0.8 },
    { header: 'Note', text: (r) => r.note, width: 1.2 }
];

/** All pages of the list, 200 rows at a time: the API gives no more in one answer. */
const loadAll = (params: ListParams) => allRows<AttendanceDeduction>(async (page) => normalizeList<AttendanceDeduction>(await payrollApi.listAttendanceDeductions({ ...params, ...page })), 200);

/**
 * A month's penalties for late arrival, priced from attendance and the attendance rules. A company
 * whose pay is the same every month reviews absent days here too; elsewhere the run takes them off by
 * itself. Nothing on this page reaches a payslip until it is approved; the payroll run then takes
 * approved amounts off gross pay before tax.
 */
export default function AttendanceDeductionsPage() {
    const orgSlug = useParams()?.orgSlug as string;
    const { hasPermission } = useAppPermissions();
    const canReview = hasPermission('hrm.payroll.process');
    const payRule = useInheritedValue<AttendancePay>(ATTENDANCE_PAY_PATH);

    const filters = useFilters({ month: '', ...PEOPLE, status: 'pending' });
    const thisMonth = todayISO().slice(0, 7);
    const month = filters.values.month || thisMonth;
    const people = usePeopleFields();
    const fields: FilterField[] = [
        { kind: 'choice', key: 'month', label: 'Payroll month', anyLabel: formatMonth(thisMonth), options: payrollMonths(todayISO()).filter((m) => m.value !== thisMonth) },
        ...people,
        { kind: 'choice', key: 'status', label: 'Status', options: STATUSES }
    ];
    const query = useAttendanceDeductions({ ...filters.list, month });
    const compute = useComputeAttendanceDeductions();
    const review = useReviewAttendanceDeductions();

    const [ticked, setTicked] = useState<string[]>([]);
    const [action, setAction] = useState<Action | null>(null);
    const [note, setNote] = useState('');
    // Only rows on screen count: a tick on a row that a filter took away is never decided unseen.
    const open = normalizeList<AttendanceDeduction>(query.data).results.filter((r) => r.status !== 'applied');
    const selected = open.filter((r) => ticked.includes(r.id));
    const idsFor = (a: Action) => selected.filter((r) => ACTIONS[a].from.includes(r.status)).map((r) => r.id);
    const allTicked = open.length > 0 && selected.length === open.length;
    const toggle = (id: string) => setTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));

    const close = () => {
        setAction(null);
        setNote('');
    };

    const columns: Column<AttendanceDeduction>[] = [
        ...(canReview
            ? [
                  {
                      header: (
                          <input type="checkbox" aria-label="Select all deductions on this page" className="size-4" checked={allTicked} disabled={!open.length} onChange={() => setTicked(allTicked ? [] : open.map((r) => r.id))} />
                      ),
                      cell: (r: AttendanceDeduction) =>
                          r.status !== 'applied' && <input type="checkbox" aria-label={`Select ${r.employee_name}`} className="size-4" checked={ticked.includes(r.id)} onChange={() => toggle(r.id)} />
                  }
              ]
            : []),
        { header: 'Employee', cell: (r) => <span className="font-medium">{r.employee_name || 'Not on the staff list'}</span> },
        { header: 'Kind', cell: kindOf },
        {
            header: 'How it was worked out',
            cell: (r) => (
                <>
                    {r.basis}
                    {r.note && <span className="block text-xs text-muted-foreground">Note: {r.note}</span>}
                </>
            )
        },
        { header: 'Amount', className: 'text-right font-semibold', headerClassName: 'text-right', cell: (r) => formatMoney(r.amount) },
        { header: 'Status', cell: (r) => <Badge variant={statusOf(r).variant}>{statusOf(r).label}</Badge> }
    ];

    const count = action ? idsFor(action).length : 0;
    const button = (a: Action, icon: ReactNode, variant: 'primary' | 'outline') =>
        idsFor(a).length > 0 && (
            <Button size="sm" variant={variant} onClick={() => setAction(a)}>
                {icon} {ACTIONS[a].verb} {idsFor(a).length}
            </Button>
        );

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Attendance Deductions"
                subtitle={
                    <>
                        Worked out from attendance and your attendance rules. Only approved deductions reach payslips.
                        {payRule.data && (
                            <>
                                {' '}
                                {deductionsNote(payRule.data.value.basis)}{' '}
                                <Link href={`/${orgSlug}/settings/payroll/final-pay`} className="text-primary hover:underline">
                                    See the setting
                                </Link>
                            </>
                        )}
                    </>
                }
                actions={
                    canReview && (
                        <Button size="sm" onClick={() => compute.mutate(month)} disabled={compute.isPending}>
                            <Calculator className="mr-1.5 size-4" /> {compute.isPending ? 'Working out…' : `Work out ${formatMonth(month)}`}
                        </Button>
                    )
                }
            />

            <FilteredTable
                filters={filters}
                fields={fields}
                noun="deduction"
                query={query}
                print={{ title: `Attendance deductions, ${formatMonth(month)}`, columns: PRINT, load: (params) => loadAll({ ...params, month }) }}
                actions={
                    <>
                        {query.data && (
                            <span className="text-sm text-foreground">
                                Total <span className="font-semibold">{formatMoney(query.data.amount_total)}</span>
                            </span>
                        )}
                        {canReview && (
                            <>
                                {button('approve', <CheckCircle2 className="mr-1.5 size-4" />, 'primary')}
                                {button('waive', <XCircle className="mr-1.5 size-4" />, 'outline')}
                                {button('reopen', <RotateCcw className="mr-1.5 size-4" />, 'outline')}
                            </>
                        )}
                    </>
                }
                columns={columns}
                rowKey={(r) => r.id}
                ariaLabel="Attendance deductions"
                emptyTitle="Nothing to review for this month"
                emptyDescription="Work out the month after its attendance is recorded."
            />

            <ConfirmDialog
                open={!!action}
                title={action ? `${ACTIONS[action].verb} ${count} ${count === 1 ? 'deduction' : 'deductions'}?` : ''}
                description={
                    action && (
                        <div className="space-y-2">
                            <p>{ACTIONS[action].text}</p>
                            {action !== 'reopen' && <Input aria-label="Note" placeholder="Note (optional)" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />}
                        </div>
                    )
                }
                confirmLabel={action ? ACTIONS[action].verb : ''}
                destructive={action === 'waive'}
                loading={review.isPending}
                onCancel={close}
                onConfirm={() =>
                    action &&
                    review.mutate(
                        { ids: idsFor(action), action, note: note.trim() || undefined },
                        {
                            onSuccess: () => {
                                setTicked([]);
                                close();
                            }
                        }
                    )
                }
            />
        </div>
    );
}
