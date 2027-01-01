'use client';

import { BadgeCheck, Pencil, Plus, Repeat, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { BankFileButton } from '@/components/payroll/bank-file-button';
import { Badge, Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { IconButton } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useFilters } from '@/hooks/use-filters';
import { useProjectOptions } from '@/hooks/use-option-hooks';
import { useApproveCasualPayment, useCasualPayments, useDeleteCasualPayment, useSaveCasualPayment } from '@/hooks/use-payroll';
import { CASUAL_WAGE_TYPES, casualPaymentsApi, type CasualPayment } from '@/lib/api/payroll';
import { canChangeCasual, CASUAL_STATUSES, isRepeating, isUnpaidCasual, paymentDateText, withoutRepeat } from '@/lib/casual-payment';
import { type FilterField } from '@/lib/filters';
import { formatMonth, formatNumber, todayISO } from '@/lib/format';
import { payrollMonths } from '@/lib/payroll-month';
import { type PrintColumn } from '@/lib/print-sheet';
import { formatMoney } from '@/lib/utils';

import { CasualPaymentDialog } from './_casual-dialog';

const labelOf = (list: readonly { value: string; label: string }[], value?: string) => list.find((o) => o.value === value)?.label ?? '';
const wageType = (c: CasualPayment) => labelOf(CASUAL_WAGE_TYPES, c.wage_type);
const statusLabel = (c: CasualPayment) => labelOf(CASUAL_STATUSES, c.status || 'pending');
const nameOf = (c: CasualPayment) => c.employee_name || c.worker_name || '';
const right = { className: 'text-right', headerClassName: 'text-right' };

/** When the next copy comes, and the last one. */
const repeatText = (c: CasualPayment) => `${c.repeat_next ? `next in ${formatMonth(c.repeat_next)}` : 'no more copies'}${c.repeat_until ? `, last in ${formatMonth(c.repeat_until)}` : ''}`;

/** Payments outside the monthly run: casual wages, and work done by somebody without a staff record. */
export function CasualPayments() {
    const { hasPermission } = useAppPermissions();
    const canManage = hasPermission('hrm.payroll.manage');
    const { options: projects } = useProjectOptions();
    const projectNames = useMemo(() => new Map(projects.map((p) => [p.value, p.label])), [projects]);
    const projectOf = (c: CasualPayment) => (c.project_id ? (projectNames.get(c.project_id) ?? 'Project not found') : '');

    const filters = useFilters({ search: '', payroll_month: '', wage_type: '', project_id: '', status: '', repeat: '' });
    const fields: FilterField[] = [
        { kind: 'search', key: 'search', label: 'Search name, phone or work' },
        { kind: 'choice', key: 'payroll_month', label: 'Payroll month', options: payrollMonths(todayISO(), 1) },
        { kind: 'choice', key: 'wage_type', label: 'Payment type', options: [...CASUAL_WAGE_TYPES] },
        { kind: 'choice', key: 'project_id', label: 'Project', options: projects },
        { kind: 'choice', key: 'status', label: 'Status', options: CASUAL_STATUSES },
        { kind: 'choice', key: 'repeat', label: 'Repeating', options: [{ value: 'monthly', label: 'Every month' }] }
    ];
    const query = useCasualPayments(filters.list);
    const total = (query.data as { total_issued?: string } | undefined)?.total_issued;

    // The payment being edited, "new" for the empty form.
    const [editing, setEditing] = useState<CasualPayment | 'new' | null>(null);
    const [approving, setApproving] = useState<CasualPayment | null>(null);
    const [deleting, setDeleting] = useState<CasualPayment | null>(null);
    const [stopping, setStopping] = useState<CasualPayment | null>(null);
    const approve = useApproveCasualPayment();
    const remove = useDeleteCasualPayment();
    const save = useSaveCasualPayment();

    const columns: Column<CasualPayment>[] = [
        {
            header: 'Name',
            cell: (c) => (
                <>
                    <span className="font-medium">{nameOf(c) || 'No name recorded'}</span>
                    {(c.employee_number || c.task_description) && <span className="block text-xs text-muted-foreground">{[c.employee_number, c.task_description].filter(Boolean).join(', ')}</span>}
                    {isRepeating(c) && (
                        <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            <Badge variant="secondary">Every month</Badge> {repeatText(c)}
                        </span>
                    )}
                    {c.repeated_from && <span className="mt-1 block text-xs text-muted-foreground">Copied from a payment that repeats every month</span>}
                </>
            )
        },
        {
            header: 'Payment type',
            cell: (c) => (
                <>
                    {wageType(c)}
                    {c.wage_type !== 'lump_sum' && (
                        <span className="block text-xs text-muted-foreground">
                            {formatNumber(c.quantity)} x {formatMoney(c.rate)}
                        </span>
                    )}
                    {c.settlement_mode === 'reimburse_engager' && <span className="block text-xs text-muted-foreground">Refund to the employee who paid</span>}
                </>
            )
        },
        { header: 'Project', cell: projectOf },
        { header: 'Amount', className: 'text-right font-semibold', headerClassName: 'text-right', cell: (c) => formatMoney(c.amount) },
        { header: 'Payroll month', cell: (c) => (c.payroll_month ? formatMonth(c.payroll_month) : <span className="text-destructive">Not set</span>) },
        { header: 'Payment date', className: 'whitespace-nowrap', cell: (c) => <span className={c.payment_date ? undefined : 'text-amber-700 dark:text-amber-400'}>{paymentDateText(c)}</span> },
        { header: 'Status', cell: (c) => <Badge variant={canChangeCasual(c) ? 'warning' : 'success'}>{statusLabel(c)}</Badge> },
        ...(canManage
            ? [
                  {
                      header: '',
                      ...right,
                      cell: (c: CasualPayment) => (
                          <div className="flex justify-end gap-1">
                              {isRepeating(c) && (
                                  <IconButton label="Stop repeating" onClick={() => setStopping(c)}>
                                      <Repeat className="size-4 text-amber-600" />
                                  </IconButton>
                              )}
                              {canChangeCasual(c) && (
                                  <IconButton label="Approve" onClick={() => setApproving(c)}>
                                      <BadgeCheck className="size-4 text-green-600" />
                                  </IconButton>
                              )}
                              {(canChangeCasual(c) || isUnpaidCasual(c)) && (
                                  <IconButton label={isUnpaidCasual(c) ? 'Payment date, phone or way of paying' : 'Edit payment'} side="left" onClick={() => setEditing(c)}>
                                      <Pencil className="size-4" />
                                  </IconButton>
                              )}
                              {canChangeCasual(c) && (
                                  <IconButton label="Delete payment" onClick={() => setDeleting(c)}>
                                      <Trash2 className="size-4 text-destructive" />
                                  </IconButton>
                              )}
                          </div>
                      )
                  }
              ]
            : [])
    ];

    const print: PrintColumn<CasualPayment>[] = [
        { header: 'Name', text: nameOf, width: 1.5 },
        { header: 'Staff number', text: (c) => c.employee_number, width: 0.8 },
        { header: 'Work', text: (c) => c.task_description, width: 1.6 },
        { header: 'Payment type', text: wageType, width: 1.1 },
        { header: 'Project', text: projectOf, width: 1.2 },
        { header: 'Quantity', text: (c) => c.quantity, number: true, width: 0.7 },
        { header: 'Rate', text: (c) => c.rate, number: true },
        { header: 'Amount', text: (c) => c.amount, number: true },
        { header: 'Payroll month', text: (c) => c.payroll_month && formatMonth(c.payroll_month) },
        { header: 'Payment date', text: paymentDateText },
        { header: 'Status', text: statusLabel, width: 0.8 }
    ];

    const about = (c: CasualPayment) => `${formatMoney(c.amount)} to ${nameOf(c) || 'this person'}${c.task_description ? ` for ${c.task_description}` : ''}.`;

    return (
        <>
            <FilteredTable
                filters={filters}
                fields={fields}
                noun="payment"
                query={query}
                print={{ title: 'Casual payments', columns: print, load: casualPaymentsApi.list }}
                actions={
                    <>
                        {total != null && (
                            <span className="text-sm text-foreground">
                                Total <span className="font-semibold">{formatMoney(total)}</span>
                            </span>
                        )}
                        <BankFileButton source="casual" month={filters.values.payroll_month} size="sm" />
                        {canManage && (
                            <Button size="sm" onClick={() => setEditing('new')}>
                                <Plus className="mr-1.5 size-4" /> Add payment
                            </Button>
                        )}
                    </>
                }
                columns={columns}
                rowKey={(c) => c.id}
                emptyTitle="No payments"
                emptyDescription="Add a wage, overtime, or a payment for a piece of work."
            />

            {editing && (
                <CasualPaymentDialog
                    key={editing === 'new' ? 'new' : editing.id}
                    payment={editing === 'new' ? undefined : editing}
                    month={filters.values.payroll_month || todayISO().slice(0, 7)}
                    onClose={() => setEditing(null)}
                />
            )}

            <ConfirmDialog
                open={!!approving}
                title="Approve this payment?"
                description={approving && `${about(approving)} The cost goes to finance. After that only the payment date, the phone number and the way of paying can change.`}
                confirmLabel="Approve"
                loading={approve.isPending}
                onCancel={() => setApproving(null)}
                onConfirm={() => approving && approve.mutate(approving.id, { onSettled: () => setApproving(null) })}
            />
            <ConfirmDialog
                open={!!stopping}
                title="Stop repeating this payment?"
                description={stopping && `${about(stopping)} No more copies are made. Payments that are already in the list stay.`}
                confirmLabel="Stop repeating"
                loading={save.isPending}
                onCancel={() => setStopping(null)}
                onConfirm={() => stopping && save.mutate({ id: stopping.id, data: withoutRepeat(stopping) }, { onSettled: () => setStopping(null) })}
            />
            <ConfirmDialog
                open={!!deleting}
                title="Delete this payment?"
                description={deleting && `${about(deleting)}${isRepeating(deleting) ? ' It also stops repeating every month.' : ''}`}
                confirmLabel="Delete"
                destructive
                loading={remove.isPending}
                onCancel={() => setDeleting(null)}
                onConfirm={() => deleting && remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })}
            />
        </>
    );
}
