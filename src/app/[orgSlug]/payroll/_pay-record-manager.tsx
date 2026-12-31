'use client';

import { Ban, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { PayRecordDialog } from '@/components/payroll/pay-record-dialog';
import { Badge, Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { PageHeader } from '@/components/ui/page-header';
import { IconButton } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useFilters } from '@/hooks/use-filters';
import { useDecidePayRecord, useDeletePayRecord, usePayRecords } from '@/hooks/use-payroll';
import { PEOPLE, usePeopleFields } from '@/hooks/use-people-fields';
import { useMe } from '@/hooks/useMe';
import { payRecordsApi, type PayRecord, type PayRecordKind } from '@/lib/api/payroll';
import { type FilterField } from '@/lib/filters';
import { canDeletePayRecord, leftToRecover, PAY_RECORD_KINDS, PAY_RECORD_STATUSES, payRecordReason, payRecordStatus, payRecordStatusLabel, type PayRecordStatus } from '@/lib/pay-records';
import { type PrintColumn } from '@/lib/print-sheet';
import { formatDate, formatMoney } from '@/lib/utils';

const VARIANT: Record<PayRecordStatus, 'warning' | 'default' | 'success' | 'error'> = { pending: 'warning', scheduled: 'default', recovered: 'success', disapproved: 'error' };

const installments = (r: PayRecord) => ((r.no_of_installments ?? 1) > 1 ? `${r.no_of_installments} x ${formatMoney(r.installment_amount)}` : 'At once');
const right = { className: 'text-right', headerClassName: 'text-right' };

const PRINT: PrintColumn<PayRecord>[] = [
    { header: 'Employee', text: (r) => r.employee_name, width: 1.6 },
    { header: 'Reason', text: payRecordReason, width: 1.8 },
    { header: 'Date', text: (r) => formatDate(r.date) },
    { header: 'Amount', text: (r) => r.amount, number: true },
    { header: 'Months', text: (r) => r.no_of_installments ?? 1, number: true, width: 0.6 },
    { header: 'Recovered', text: (r) => r.amount_repaid, number: true },
    { header: 'Left', text: (r) => leftToRecover(r).toFixed(2), number: true },
    { header: 'Status', text: payRecordStatusLabel }
];

/**
 * The page of salary advances and of losses and damages: money payroll takes back from an employee.
 * Nobody decides on their own record; the API refuses it too.
 */
export function PayRecordManager({ kind, actions }: { kind: PayRecordKind; actions?: ReactNode }) {
    const { title, subtitle, one, noun, plural } = PAY_RECORD_KINDS[kind];
    const { hasPermission } = useAppPermissions();
    const canManage = hasPermission('hrm.payroll.manage');
    const { data: me } = useMe();

    const filters = useFilters({ ...PEOPLE, status: '', from: '', to: '' });
    const people = usePeopleFields();
    const fields: FilterField[] = [...people, { kind: 'period', label: 'Date' }, { kind: 'choice', key: 'status', label: 'Status', options: PAY_RECORD_STATUSES }];
    const query = usePayRecords(kind, filters.list);

    // The record being edited, "new" for the empty form.
    const [editing, setEditing] = useState<PayRecord | 'new' | null>(null);
    const [deleting, setDeleting] = useState<PayRecord | null>(null);
    const [deciding, setDeciding] = useState<{ record: PayRecord; approve: boolean } | null>(null);
    const remove = useDeletePayRecord(kind);
    const decide = useDecidePayRecord(kind);

    const columns: Column<PayRecord>[] = [
        { header: 'Employee', cell: (r) => <span className="font-medium">{r.employee_name || 'Not on the staff list'}</span> },
        { header: 'Reason', cell: (r) => payRecordReason(r) || <span className="text-muted-foreground">Not given</span> },
        { header: 'Date', cell: (r) => <span className="whitespace-nowrap">{formatDate(r.date)}</span> },
        { header: 'Amount', ...right, cell: (r) => formatMoney(r.amount) },
        { header: 'Taken back', cell: installments },
        { header: 'Recovered', ...right, cell: (r) => formatMoney(r.amount_repaid) },
        { header: 'Left', className: 'text-right font-semibold', headerClassName: 'text-right', cell: (r) => formatMoney(leftToRecover(r)) },
        { header: 'Status', cell: (r) => <Badge variant={VARIANT[payRecordStatus(r)]}>{payRecordStatusLabel(r)}</Badge> },
        ...(canManage
            ? [
                  {
                      header: '',
                      ...right,
                      cell: (r: PayRecord) => {
                          const status = payRecordStatus(r);
                          const mine = r.employee_id === me?.employeeId;
                          if (status === 'recovered') return null;
                          return (
                              <div className="flex justify-end gap-1">
                                  {!mine && status !== 'scheduled' && (
                                      <IconButton label="Approve" onClick={() => setDeciding({ record: r, approve: true })}>
                                          <CheckCircle2 className="size-4 text-green-600" />
                                      </IconButton>
                                  )}
                                  {!mine && status !== 'disapproved' && (
                                      <IconButton label="Decline" onClick={() => setDeciding({ record: r, approve: false })}>
                                          <Ban className="size-4 text-amber-600" />
                                      </IconButton>
                                  )}
                                  <IconButton label={`Edit ${noun}`} onClick={() => setEditing(r)}>
                                      <Pencil className="size-4" />
                                  </IconButton>
                                  {canDeletePayRecord(r) && (
                                      <IconButton label={`Delete ${noun}`} onClick={() => setDeleting(r)}>
                                          <Trash2 className="size-4 text-destructive" />
                                      </IconButton>
                                  )}
                              </div>
                          );
                      }
                  }
              ]
            : [])
    ];

    const about = (r: PayRecord) => `${one} of ${formatMoney(r.amount)}, ${r.employee_name || 'employee not on the staff list'}.`;

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title={title}
                subtitle={subtitle}
                actions={
                    <>
                        {actions}
                        {canManage && (
                            <Button size="sm" onClick={() => setEditing('new')}>
                                <Plus className="mr-1.5 size-4" /> Add {noun}
                            </Button>
                        )}
                    </>
                }
            />

            <FilteredTable
                filters={filters}
                fields={fields}
                noun={noun}
                plural={plural}
                query={query}
                print={{ title, columns: PRINT, load: payRecordsApi(kind).list }}
                columns={columns}
                rowKey={(r) => r.id}
                emptyTitle={`No ${plural}`}
                emptyDescription="Add the first one to see here what payroll takes back."
            />

            {editing && <PayRecordDialog key={editing === 'new' ? 'new' : editing.id} kind={kind} record={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}

            <ConfirmDialog
                open={!!deleting}
                title={`Delete this ${noun}?`}
                description={deleting && `${about(deleting)} Payroll has recovered nothing from it yet.`}
                confirmLabel="Delete"
                destructive
                loading={remove.isPending}
                onCancel={() => setDeleting(null)}
                onConfirm={() => deleting && remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })}
            />
            <ConfirmDialog
                open={!!deciding}
                title={`${deciding?.approve ? 'Approve' : 'Decline'} this ${noun}?`}
                description={deciding && `${about(deciding.record)} ${deciding.approve ? 'Payroll takes it from the next run.' : 'Payroll takes nothing more for it.'}`}
                confirmLabel={deciding?.approve ? 'Approve' : 'Decline'}
                destructive={!deciding?.approve}
                loading={decide.isPending}
                onCancel={() => setDeciding(null)}
                onConfirm={() => deciding && decide.mutate({ id: deciding.record.id, approve: deciding.approve }, { onSettled: () => setDeciding(null) })}
            />
        </div>
    );
}
