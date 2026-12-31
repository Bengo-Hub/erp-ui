'use client';

import { Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Badge, Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { FilteredTable } from '@/components/ui/filtered-table';
import { PageHeader } from '@/components/ui/page-header';
import { IconButton } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useEmployeeOptions } from '@/hooks/use-employee-options';
import { useFilters } from '@/hooks/use-filters';
import { useDeleteLoan, useLoanRecoveries, useLoans, useSaveLoan } from '@/hooks/use-payroll-settings';
import { PEOPLE, usePeopleFields } from '@/hooks/use-people-fields';
import { loansApi, type Loan } from '@/lib/api/payroll-settings';
import { dayLabel } from '@/lib/iso-date';
import { type PrintColumn } from '@/lib/print-sheet';
import { formatMoney } from '@/lib/utils';

import { LoanDialog } from './_loan-dialog';

const STATUS: Record<NonNullable<Loan['status']>, { label: string; variant: 'warning' | 'success' | 'secondary' }> = {
    recovering: { label: 'Recovering', variant: 'warning' },
    stopped: { label: 'Stopped', variant: 'secondary' },
    cleared: { label: 'Cleared', variant: 'success' }
};

const employeeId = (l: Loan) => String(l.employee_id ?? l.employee ?? '');
const firstMonth = (l: Loan) => (l.start_date ? dayLabel(l.start_date, { month: 'short', year: 'numeric' }) : '');
const right = { className: 'text-right', headerClassName: 'text-right' };

/**
 * Employee loans: issue a loan under a loan type, correct it, stop or remove it, and follow its
 * balance and the installments payroll takes. A recovery reaches the balance when the run is posted.
 */
export default function EmployeeLoansPage() {
    const { hasPermission } = useAppPermissions();
    const canManage = hasPermission('hrm.payroll.manage');
    const filters = useFilters({ ...PEOPLE });
    const fields = usePeopleFields();
    const query = useLoans(filters.list);

    const employees = useEmployeeOptions();
    const names = useMemo(() => new Map(employees.options.map((o) => [o.value, o.label])), [employees.options]);
    const nameOf = (l: Loan | null) => (l ? (names.get(employeeId(l)) ?? '') : '');

    // The loan being edited, "new" for the empty form.
    const [editing, setEditing] = useState<Loan | 'new' | null>(null);
    const [removing, setRemoving] = useState<Loan | null>(null);
    const [switching, setSwitching] = useState<Loan | null>(null);
    const [viewing, setViewing] = useState<Loan | null>(null);
    const save = useSaveLoan();
    const remove = useDeleteLoan();
    const recoveries = useLoanRecoveries(viewing?.id ?? null);

    const columns: Column<Loan>[] = [
        { header: 'Employee', cell: (l) => <span className="font-medium">{nameOf(l) || 'Not on the staff list'}</span> },
        { header: 'Loan type', cell: (l) => l.loan_type || <span className="text-destructive">Not chosen</span> },
        { header: 'Amount', ...right, cell: (l) => formatMoney(l.principal_amount) },
        {
            header: 'Installment',
            ...right,
            cell: (l) => (
                <span>
                    {formatMoney(l.monthly_installment)}
                    {Number(l.total_interest) > 0 && <span className="block text-xs text-muted-foreground">{formatMoney(l.total_interest)} interest in all</span>}
                </span>
            )
        },
        { header: 'Paid', cell: (l) => (l.installments ? `${l.installments_paid ?? 0} of ${l.installments}` : '0') },
        { header: 'Repaid', ...right, cell: (l) => formatMoney(l.total_repaid ?? l.amount_repaid) },
        { header: 'Balance', className: 'text-right font-semibold', headerClassName: 'text-right', cell: (l) => formatMoney(l.balance) },
        { header: 'First month', cell: (l) => firstMonth(l) || <span className="text-destructive">Not set</span> },
        { header: 'Status', cell: (l) => <Badge variant={STATUS[l.status ?? 'recovering'].variant}>{STATUS[l.status ?? 'recovering'].label}</Badge> },
        ...(canManage
            ? [
                  {
                      header: '',
                      ...right,
                      cell: (l: Loan) => (
                          // The row opens the recoveries, so the buttons keep their clicks and keys to themselves.
                          <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                              <IconButton label="Edit loan" onClick={() => setEditing(l)}>
                                  <Pencil className="size-4" />
                              </IconButton>
                              {l.status !== 'cleared' && (
                                  <IconButton label={l.is_active ? 'Stop taking installments' : 'Take installments again'} onClick={() => setSwitching(l)}>
                                      {l.is_active ? <Pause className="size-4" /> : <Play className="size-4" />}
                                  </IconButton>
                              )}
                              {!l.locked && (
                                  <IconButton label="Remove loan" onClick={() => setRemoving(l)}>
                                      <Trash2 className="size-4 text-destructive" />
                                  </IconButton>
                              )}
                          </div>
                      )
                  }
              ]
            : [])
    ];

    const print: PrintColumn<Loan>[] = [
        { header: 'Employee', text: (l) => nameOf(l), width: 1.6 },
        { header: 'Loan type', text: (l) => l.loan_type, width: 1.3 },
        { header: 'Amount', text: (l) => l.principal_amount, number: true },
        { header: 'Installment', text: (l) => l.monthly_installment, number: true },
        { header: 'Interest', text: (l) => l.total_interest, number: true },
        { header: 'Repaid', text: (l) => l.total_repaid ?? l.amount_repaid, number: true },
        { header: 'Balance', text: (l) => l.balance, number: true },
        { header: 'First month', text: firstMonth },
        { header: 'Status', text: (l) => STATUS[l.status ?? 'recovering'].label }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Employee Loans"
                subtitle="Loans to employees, recovered from payroll each month"
                actions={
                    canManage && (
                        <Button size="sm" onClick={() => setEditing('new')}>
                            <Plus className="mr-1.5 size-4" /> Issue Loan
                        </Button>
                    )
                }
            />

            <FilteredTable
                filters={filters}
                fields={fields}
                noun="loan"
                query={query}
                print={{ title: 'Employee loans', columns: print, load: loansApi.list }}
                columns={columns}
                rowKey={(l) => l.id}
                onRowClick={setViewing}
                emptyTitle="No employee loans"
                emptyDescription="Issue a loan to see its balance and recoveries here."
            />

            {editing && <LoanDialog key={editing === 'new' ? 'new' : editing.id} loan={editing === 'new' ? null : editing} employeeName={editing === 'new' ? '' : nameOf(editing)} onClose={() => setEditing(null)} />}

            <ConfirmDialog
                open={!!removing}
                title="Remove this loan?"
                description={
                    removing &&
                    `${removing.loan_type || 'The loan'} of ${formatMoney(removing.principal_amount)} for ${nameOf(removing) || 'this employee'} is deleted and payroll takes nothing for it. ${
                        removing.on_payslip ? 'It is on a payslip already: run the payroll of that month again afterwards.' : 'Nothing has been recovered from it yet.'
                    }`
                }
                confirmLabel="Remove loan"
                destructive
                loading={remove.isPending}
                onCancel={() => setRemoving(null)}
                onConfirm={() => removing && remove.mutate(removing.id, { onSettled: () => setRemoving(null) })}
            />
            <ConfirmDialog
                open={!!switching}
                title={switching?.is_active ? 'Stop taking installments?' : 'Take installments again?'}
                description={
                    switching?.is_active ? 'Payroll takes nothing for this loan until you start it again. The balance stays.' : 'Payroll takes the monthly installment again from the next run.'
                }
                confirmLabel={switching?.is_active ? 'Stop' : 'Start again'}
                loading={save.isPending}
                onCancel={() => setSwitching(null)}
                onConfirm={() => switching && save.mutate({ id: switching.id, data: { is_active: !switching.is_active } }, { onSettled: () => setSwitching(null) })}
            />

            <Dialog
                open={!!viewing}
                onClose={() => setViewing(null)}
                title={`Loan recoveries, ${nameOf(viewing)}`}
                description={
                    viewing
                        ? `Lent ${formatMoney(viewing.principal_amount)}, repaid ${formatMoney(viewing.total_repaid ?? viewing.amount_repaid)}, balance ${formatMoney(viewing.balance)}. ${viewing.formula ?? ''}`
                        : undefined
                }
                maxWidth="max-w-2xl"
            >
                <DataTable
                    columns={[
                        { header: 'Period', cell: (r) => r.payment_period },
                        { header: 'Amount', ...right, cell: (r) => formatMoney(r.amount) },
                        { header: 'Status', cell: (r) => <Badge variant={r.applied ? 'success' : 'secondary'}>{r.applied ? 'Recovered' : 'On payslip, not posted'}</Badge> }
                    ]}
                    rows={recoveries.data?.results ?? []}
                    rowKey={(r) => r.id}
                    isLoading={recoveries.isLoading}
                    error={recoveries.error}
                    emptyTitle="No recoveries yet"
                    emptyDescription="Payroll takes the first installment in the first month of the loan."
                />
            </Dialog>
        </div>
    );
}
