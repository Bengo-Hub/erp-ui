'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { LoanTypeDialog } from '@/components/payroll/loan-type-dialog';
import { Badge, Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { PageHeader } from '@/components/ui/page-header';
import { Tabs } from '@/components/ui/tabs';
import { IconButton } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useFilters } from '@/hooks/use-filters';
import { useDeleteLoanType, useLoanTypes, useSaveLoanType } from '@/hooks/use-payroll-settings';
import { extractApiError } from '@/lib/api/error';
import { loanTypesApi, type LoanType } from '@/lib/api/payroll-settings';
import { interestText } from '@/lib/loan-type';
import { type PrintColumn } from '@/lib/print-sheet';

import { usePayrollSettingsTabs } from '../_tabs';

const isOn = (t: LoanType) => t.is_active !== false;
const onOff = (t: LoanType) => (isOn(t) ? 'On' : 'Off');
const payments = (t: LoanType) => (t.installments ? String(t.installments) : 'Differs');
const fringe = (t: LoanType) => (t.fringe_benefit ? 'Yes' : 'No');

const PRINT: PrintColumn<LoanType>[] = [
    { header: 'Loan type', text: (t) => t.title, width: 1.5 },
    { header: 'Interest', text: interestText, width: 2 },
    { header: 'Monthly payments', text: payments },
    { header: 'Account code', text: (t) => t.account_code },
    { header: 'Fringe benefit tax', text: fringe },
    { header: 'On', text: onOff, width: 0.5 }
];

/** The API keeps a type that loans were issued under. */
const isInUse = (e: unknown) => (e as { response?: { data?: { code?: string } } })?.response?.data?.code === 'loan_type_in_use';

/** Loan types with their usual terms. Loans to employees are issued under Payroll, Employee Loans. */
export default function LoanTypesPage() {
    const { tabs, active, onChange } = usePayrollSettingsTabs('loans');
    const { hasPermission } = useAppPermissions();
    const canManage = hasPermission('hrm.payroll.manage');
    const filters = useFilters({});
    const query = useLoanTypes(filters.list);
    const save = useSaveLoanType();
    const remove = useDeleteLoanType();

    const [editing, setEditing] = useState<LoanType | 'new' | null>(null);
    const [deleting, setDeleting] = useState<LoanType | null>(null);
    // A type that could not be deleted, because loans were issued under it.
    const [inUse, setInUse] = useState<LoanType | null>(null);

    const confirmDelete = (t: LoanType) =>
        remove.mutate(t.id, {
            onError: (e) => (isInUse(e) ? setInUse(t) : toast.error(extractApiError(e, 'The loan type could not be deleted'))),
            onSettled: () => setDeleting(null)
        });

    const columns: Column<LoanType>[] = [
        { header: 'Loan type', cell: (t) => <span className="font-medium">{t.title}</span> },
        { header: 'Interest', cell: interestText },
        { header: 'Monthly payments', cell: payments },
        { header: 'Account code', cell: (t) => t.account_code },
        { header: 'Fringe benefit tax', cell: fringe },
        { header: 'On', cell: (t) => <Badge variant={isOn(t) ? 'success' : 'secondary'}>{onOff(t)}</Badge> },
        ...(canManage
            ? [
                  {
                      header: '',
                      className: 'text-right',
                      cell: (t: LoanType) => (
                          <div className="flex justify-end gap-1">
                              <IconButton label={`Edit ${t.title}`} onClick={() => setEditing(t)}>
                                  <Pencil className="size-4" />
                              </IconButton>
                              <IconButton label={`Delete ${t.title}`} onClick={() => setDeleting(t)}>
                                  <Trash2 className="size-4 text-destructive" />
                              </IconButton>
                          </div>
                      )
                  }
              ]
            : [])
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Payroll Settings" subtitle="Components, loans, formulas & statutory rates" />
            <Tabs tabs={tabs} active={active} onChange={onChange} />
            <FilteredTable
                filters={filters}
                fields={[]}
                noun="loan type"
                query={query}
                print={{ title: 'Loan types', columns: PRINT, load: loanTypesApi.list }}
                actions={
                    canManage && (
                        <Button size="sm" onClick={() => setEditing('new')}>
                            <Plus className="mr-1.5 size-4" /> Add loan type
                        </Button>
                    )
                }
                columns={columns}
                rowKey={(t) => t.id}
                emptyTitle="No loan types"
                emptyDescription="A loan is issued under a type, such as an emergency loan or a school fees loan."
            />

            {editing && <LoanTypeDialog key={editing === 'new' ? 'new' : editing.id} type={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}

            <ConfirmDialog
                open={!!deleting}
                title={`Delete ${deleting?.title ?? ''}?`}
                confirmLabel="Delete"
                destructive
                loading={remove.isPending}
                onCancel={() => setDeleting(null)}
                onConfirm={() => deleting && confirmDelete(deleting)}
            />
            <ConfirmDialog
                open={!!inUse}
                title={`${inUse?.title ?? ''} cannot be deleted`}
                description={
                    inUse && (isOn(inUse) ? 'Loans were issued under this type. You can switch it off: no new loan can use it, and the loans that are running go on.' : 'Loans were issued under this type. It is switched off already, so no new loan can use it.')
                }
                confirmLabel={inUse && !isOn(inUse) ? 'Close' : 'Switch it off'}
                loading={save.isPending}
                onCancel={() => setInUse(null)}
                onConfirm={() => {
                    if (inUse && isOn(inUse)) save.mutate({ id: inUse.id, data: { is_active: false } }, { onSettled: () => setInUse(null) });
                    else setInUse(null);
                }}
            />
        </div>
    );
}
