'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { StaffPurchaseDialog } from '@/components/payroll/staff-purchase-dialog';
import { Badge, Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { PageHeader } from '@/components/ui/page-header';
import { IconButton } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useFilters } from '@/hooks/use-filters';
import { useDeleteStaffPurchase, useStaffPurchases } from '@/hooks/use-payroll-staff-purchases';
import { PEOPLE, usePeopleFields } from '@/hooks/use-people-fields';
import { staffPurchasesApi, type StaffPurchase, type StaffPurchaseStatus } from '@/lib/api/payroll-staff-purchases';
import { type FilterField } from '@/lib/filters';
import { formatDate, formatMonth } from '@/lib/format';
import { type PrintColumn } from '@/lib/print-sheet';
import { canDeletePurchase, canEditPurchase, PURCHASE_STATUSES, purchaseSource, purchaseStatusLabel } from '@/lib/staff-purchase';
import { formatMoney } from '@/lib/utils';

const VARIANT: Record<StaffPurchaseStatus, 'warning' | 'success' | 'secondary'> = { active: 'warning', settled: 'success', cancelled: 'secondary' };
const right = { className: 'text-right', headerClassName: 'text-right' };

const PRINT: PrintColumn<StaffPurchase>[] = [
    { header: 'Employee', text: (p) => p.employee_name, width: 1.5 },
    { header: 'Staff number', text: (p) => p.employee_number, width: 0.8 },
    { header: 'What was bought', text: (p) => p.description, width: 1.6 },
    { header: 'Recorded', text: purchaseSource, width: 1.2 },
    { header: 'Date', text: (p) => formatDate(p.purchased_on) },
    { header: 'First payroll month', text: (p) => formatMonth(p.recover_from) },
    { header: 'Amount', text: (p) => p.amount, number: true },
    { header: 'Recovered', text: (p) => p.recovered, number: true },
    { header: 'Left', text: (p) => p.outstanding, number: true },
    { header: 'Status', text: purchaseStatusLabel }
];

/** What employees bought and pay from their salary, from the till or recorded by HR. */
export default function StaffPurchasesPage() {
    const { hasPermission } = useAppPermissions();
    const canManage = hasPermission('hrm.payroll.manage');
    const filters = useFilters({ ...PEOPLE, status: '', from: '', to: '' });
    const people = usePeopleFields();
    const fields: FilterField[] = [...people, { kind: 'period', label: 'Day of the purchase' }, { kind: 'choice', key: 'status', label: 'Status', options: PURCHASE_STATUSES }];
    const query = useStaffPurchases(filters.list);

    // The purchase being edited, "new" for the empty form.
    const [editing, setEditing] = useState<StaffPurchase | 'new' | null>(null);
    const [deleting, setDeleting] = useState<StaffPurchase | null>(null);
    const remove = useDeleteStaffPurchase();

    const columns: Column<StaffPurchase>[] = [
        {
            header: 'Employee',
            cell: (p) => (
                <span className="font-medium">
                    {p.employee_name || 'Not on the staff list'}
                    {p.employee_number && <span className="block text-xs font-normal text-muted-foreground">{p.employee_number}</span>}
                </span>
            )
        },
        {
            header: 'What was bought',
            cell: (p) => (
                <span>
                    {p.description || 'Staff purchase'}
                    <span className="block text-xs text-muted-foreground">{purchaseSource(p)}</span>
                </span>
            )
        },
        { header: 'Date', cell: (p) => <span className="whitespace-nowrap">{formatDate(p.purchased_on)}</span> },
        {
            header: 'Taken back',
            cell: (p) => (
                <span>
                    {p.installments > 1 ? `${p.installments} x ${formatMoney(p.installment_amount)}` : 'At once'}
                    <span className="block text-xs text-muted-foreground">from {formatMonth(p.recover_from)}</span>
                </span>
            )
        },
        { header: 'Amount', ...right, cell: (p) => formatMoney(p.amount) },
        { header: 'Recovered', ...right, cell: (p) => formatMoney(p.recovered) },
        { header: 'Left', className: 'text-right font-semibold', headerClassName: 'text-right', cell: (p) => formatMoney(p.outstanding) },
        { header: 'Status', cell: (p) => <Badge variant={VARIANT[p.status]}>{purchaseStatusLabel(p)}</Badge> },
        ...(canManage
            ? [
                  {
                      header: '',
                      ...right,
                      cell: (p: StaffPurchase) => (
                          <div className="flex justify-end gap-1">
                              {canEditPurchase(p) && (
                                  <IconButton label="Edit purchase" onClick={() => setEditing(p)}>
                                      <Pencil className="size-4" />
                                  </IconButton>
                              )}
                              {canDeletePurchase(p) && (
                                  <IconButton label="Delete purchase" onClick={() => setDeleting(p)}>
                                      <Trash2 className="size-4 text-destructive" />
                                  </IconButton>
                              )}
                          </div>
                      )
                  }
              ]
            : [])
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Staff Purchases"
                subtitle="Goods employees took and pay from their salary. Purchases made at the till appear here by themselves."
                actions={
                    canManage && (
                        <Button size="sm" onClick={() => setEditing('new')}>
                            <Plus className="mr-1.5 size-4" /> Add purchase
                        </Button>
                    )
                }
            />

            <FilteredTable
                filters={filters}
                fields={fields}
                noun="purchase"
                query={query}
                print={{ title: 'Staff purchases', columns: PRINT, load: staffPurchasesApi.list }}
                columns={columns}
                rowKey={(p) => p.id}
                emptyTitle="No staff purchases"
                emptyDescription="Purchases an employee pays from the salary are listed here."
            />

            {editing && <StaffPurchaseDialog key={editing === 'new' ? 'new' : editing.id} purchase={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}

            <ConfirmDialog
                open={!!deleting}
                title="Delete this purchase?"
                description={deleting && `${deleting.description} of ${formatMoney(deleting.amount)}, ${deleting.employee_name}. Payroll takes nothing for it any more.`}
                confirmLabel="Delete"
                destructive
                loading={remove.isPending}
                onCancel={() => setDeleting(null)}
                onConfirm={() => deleting && remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })}
            />
        </div>
    );
}
