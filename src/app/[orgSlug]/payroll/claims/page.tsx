'use client';

import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';

import { Badge, Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { PageHeader } from '@/components/ui/page-header';
import { IconButton } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useFilters } from '@/hooks/use-filters';
import { useApproveClaim, useClaims, useDeleteClaim } from '@/hooks/use-payroll';
import { PEOPLE, usePeopleFields } from '@/hooks/use-people-fields';
import { useMe } from '@/hooks/useMe';
import { payrollApi, type Claim } from '@/lib/api/payroll';
import { canApproveClaim, canChangeClaim, CLAIM_STATUSES, claimPayment, claimSource, claimStatusLabel, claimTypeLabel } from '@/lib/claim';
import { type FilterField } from '@/lib/filters';
import { plainText } from '@/lib/pay-records';
import { type PrintColumn } from '@/lib/print-sheet';
import { formatDate, formatMoney } from '@/lib/utils';

const right = { className: 'text-right', headerClassName: 'text-right' };
const taxText = (c: Claim) => (c.taxable ? 'Taxable' : 'Not taxed');
const dayOf = (c: Claim) => formatDate(c.date || c.created_at);

const PRINT: PrintColumn<Claim>[] = [
    { header: 'Employee', text: (c) => c.employee_name, width: 1.5 },
    { header: 'Type', text: (c) => claimTypeLabel(c.claim_type) },
    { header: 'Description', text: (c) => [plainText(c.description), claimSource(c)].filter(Boolean).join('. '), width: 2 },
    { header: 'Date', text: dayOf },
    { header: 'Amount', text: (c) => c.amount, number: true },
    { header: 'Tax', text: taxText, width: 0.8 },
    { header: 'Status', text: claimStatusLabel, width: 0.8 }
];

/** What employees paid for the company and get back, and their mileage and per diem. */
export default function ClaimsPage() {
    const router = useRouter();
    const list = `/${useParams()?.orgSlug as string}/payroll/claims`;
    const { hasPermission } = useAppPermissions();
    const canManage = hasPermission('hrm.payroll.manage');
    const { data: me } = useMe();

    const filters = useFilters({ ...PEOPLE, status: '', from: '', to: '' });
    const people = usePeopleFields();
    const fields: FilterField[] = [...people, { kind: 'period', label: 'Date' }, { kind: 'choice', key: 'status', label: 'Status', options: CLAIM_STATUSES }];
    const query = useClaims(filters.list);

    const [approving, setApproving] = useState<Claim | null>(null);
    const [deleting, setDeleting] = useState<Claim | null>(null);
    const approve = useApproveClaim();
    const remove = useDeleteClaim();

    const columns: Column<Claim>[] = [
        { header: 'Employee', cell: (c) => <span className="font-medium">{c.employee_name || 'Not on the staff list'}</span> },
        {
            header: 'Type',
            cell: (c) => (
                <>
                    {claimTypeLabel(c.claim_type)}
                    {(c.description || c.source) && <span className="block max-w-md text-xs text-muted-foreground">{[plainText(c.description), claimSource(c)].filter(Boolean).join('. ')}</span>}
                </>
            )
        },
        { header: 'Date', cell: (c) => <span className="whitespace-nowrap">{dayOf(c)}</span> },
        { header: 'Amount', className: 'text-right font-semibold', headerClassName: 'text-right', cell: (c) => formatMoney(c.amount) },
        { header: 'Tax', cell: taxText },
        { header: 'Status', cell: (c) => <Badge variant={canChangeClaim(c) ? 'warning' : 'success'}>{claimStatusLabel(c)}</Badge> },
        ...(canManage
            ? [
                  {
                      header: '',
                      ...right,
                      cell: (c: Claim) => (
                          // A click on a button must not open the claim as well.
                          <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                              {canApproveClaim(c, me?.employeeId) && (
                                  <IconButton label="Approve" onClick={() => setApproving(c)}>
                                      <CheckCircle2 className="size-4 text-green-600" />
                                  </IconButton>
                              )}
                              {canChangeClaim(c) && (
                                  <IconButton label="Delete claim" onClick={() => setDeleting(c)}>
                                      <Trash2 className="size-4 text-destructive" />
                                  </IconButton>
                              )}
                          </div>
                      )
                  }
              ]
            : [])
    ];

    const about = (c: Claim) => `${formatMoney(c.amount)} for ${c.employee_name || 'an employee who is not on the staff list'}.`;

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Expense Claims"
                subtitle="What employees paid for the company and get back, with mileage and per diem."
                actions={
                    canManage && (
                        <Button size="sm" onClick={() => router.push(`${list}/new`)}>
                            <Plus className="mr-1.5 size-4" /> Add claim
                        </Button>
                    )
                }
            />

            <FilteredTable
                filters={filters}
                fields={fields}
                noun="claim"
                query={query}
                print={{ title: 'Expense claims', columns: PRINT, load: payrollApi.listClaims }}
                columns={columns}
                rowKey={(c) => c.id}
                onRowClick={(c) => router.push(`${list}/${c.id}`)}
                emptyTitle="No claims"
                emptyDescription="Add the first claim to pay back what an employee spent."
            />

            <ConfirmDialog
                open={!!approving}
                title="Approve this claim?"
                description={approving && `${about(approving)} ${claimPayment(approving)} The claim cannot change after this.`}
                confirmLabel="Approve"
                loading={approve.isPending}
                onCancel={() => setApproving(null)}
                onConfirm={() => approving && approve.mutate({ id: approving.id }, { onSettled: () => setApproving(null) })}
            />
            <ConfirmDialog
                open={!!deleting}
                title="Delete this claim?"
                description={deleting && `${about(deleting)} It has not been approved, so nothing was paid.`}
                confirmLabel="Delete"
                destructive
                loading={remove.isPending}
                onCancel={() => setDeleting(null)}
                onConfirm={() => deleting && remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })}
            />
        </div>
    );
}
