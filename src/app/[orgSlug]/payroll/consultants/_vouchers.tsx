'use client';

import { PdfPreview, useDocumentPreview } from '@bengo-hub/shared-ui-lib/documents';
import { BadgeCheck, FileText, Mail, Percent, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { SendPayEmailsDialog } from '@/components/pay-emails/send-dialog';
import { BankFileButton } from '@/components/payroll/bank-file-button';
import { ApproveSignatureDialog } from '@/components/signature/approve-signature-dialog';
import { Badge, Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { IconButton } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useFilters } from '@/hooks/use-filters';
import { useDepartmentOptions, useProjectOptions } from '@/hooks/use-option-hooks';
import { useApproveConsultantVoucher, useConsultantVouchers, useDeleteConsultantVoucher } from '@/hooks/use-payroll';
import { normalizeList } from '@/lib/api/drf';
import { payrollApi, type ConsultantVoucher } from '@/lib/api/payroll';
import { isBooked, VOUCHER_STATUSES, voucherStatusLabel } from '@/lib/consultant-voucher';
import { type FilterField } from '@/lib/filters';
import { formatMonth, todayISO } from '@/lib/format';
import { payrollMonths } from '@/lib/payroll-month';
import { type PrintColumn } from '@/lib/print-sheet';
import { formatMoney } from '@/lib/utils';

import { WhtRatesDialog } from './_rates-dialog';
import { VoucherDialog } from './_voucher-dialog';

const nameOf = (v: ConsultantVoucher) => v.name || v.employee_name || '';
const periodOf = (v: ConsultantVoucher) => (v.period ? formatMonth(v.period) : '');
/** The rate is kept as a part of one: 0.05 is 5%. */
const ratePercent = (v: ConsultantVoucher) => `${Number((Number(v.wht_rate || 0) * 100).toFixed(2))}%`;
const wasEmailed = (v: ConsultantVoucher) => /sent|queued/i.test(v.email_status ?? '');
const right = { className: 'text-right', headerClassName: 'text-right' };

/** Payment vouchers for consultants outside the monthly run. */
export function ConsultantVouchers() {
    const { hasPermission } = useAppPermissions();
    const canManage = hasPermission('hrm.payroll.manage');
    const { options: departments } = useDepartmentOptions();
    const { options: projects } = useProjectOptions();
    const projectNames = useMemo(() => new Map(projects.map((p) => [p.value, p.label])), [projects]);
    const projectOf = (v: ConsultantVoucher) => (v.project_id ? (projectNames.get(v.project_id) ?? 'Project not found') : '');

    const filters = useFilters({ search: '', period: '', department_id: '', project_id: '', status: '' });
    const fields: FilterField[] = [
        { kind: 'search', key: 'search', label: 'Search name, number or title' },
        { kind: 'choice', key: 'period', label: 'Month', options: payrollMonths(todayISO(), 1) },
        { kind: 'choice', key: 'department_id', label: 'Department', options: departments },
        { kind: 'choice', key: 'project_id', label: 'Project', options: projects },
        { kind: 'choice', key: 'status', label: 'Status', options: VOUCHER_STATUSES }
    ];
    const query = useConsultantVouchers(filters.list);
    const rows = normalizeList<ConsultantVoucher>(query.data).results;

    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
    // Only what is on screen is emailed, also after a filter or the page has changed.
    const chosen = rows.filter((v) => selected.has(String(v.id)));
    const allChosen = rows.length > 0 && chosen.length === rows.length;
    const toggle = (id: string) =>
        setSelected((s) => {
            const next = new Set(s);
            if (!next.delete(id)) next.add(id);
            return next;
        });

    const [adding, setAdding] = useState(false);
    const [ratesOpen, setRatesOpen] = useState(false);
    const [approving, setApproving] = useState<ConsultantVoucher | null>(null);
    const [deleting, setDeleting] = useState<ConsultantVoucher | null>(null);
    const approve = useApproveConsultantVoucher();
    const remove = useDeleteConsultantVoucher();
    const [emailing, setEmailing] = useState(false);
    const { openPreview, previewProps } = useDocumentPreview({ onError: (message) => toast.error(message) });
    const preview = (v: ConsultantVoucher) => openPreview(() => payrollApi.consultantVoucherPdf(v.id).then((r) => r.blob), { fileName: `${v.doc_number || v.id}.pdf`, title: `Voucher for ${nameOf(v) || 'a consultant'}` });

    const columns: Column<ConsultantVoucher>[] = [
        ...(canManage
            ? [
                  {
                      header: <input type="checkbox" aria-label="Select all vouchers on this page" checked={allChosen} onChange={() => setSelected(allChosen ? new Set() : new Set(rows.map((v) => String(v.id))))} />,
                      headerClassName: 'w-10',
                      cell: (v: ConsultantVoucher) => <input type="checkbox" aria-label={`Select the voucher for ${nameOf(v)}`} checked={selected.has(String(v.id))} onChange={() => toggle(String(v.id))} />
                  }
              ]
            : []),
        {
            header: 'Name',
            cell: (v) => (
                <>
                    <span className="font-medium">{nameOf(v) || 'No name recorded'}</span>
                    {(v.doc_number || v.title) && <span className="block text-xs text-muted-foreground">{[v.doc_number, v.title].filter(Boolean).join(', ')}</span>}
                </>
            )
        },
        { header: 'Month', cell: periodOf },
        { header: 'Project', cell: projectOf },
        { header: 'Fee', ...right, cell: (v) => formatMoney(v.gross_amount) },
        {
            header: 'Withholding tax',
            ...right,
            cell: (v) => (
                <>
                    {formatMoney(v.wht_amount)}
                    <span className="block text-xs text-muted-foreground">{ratePercent(v)}</span>
                </>
            )
        },
        { header: 'Deductions', ...right, cell: (v) => (Number(v.deductions_amount) ? formatMoney(v.deductions_amount) : '') },
        { header: 'Net', className: 'text-right font-semibold', headerClassName: 'text-right', cell: (v) => formatMoney(v.net_amount) },
        {
            header: 'Status',
            cell: (v) => (
                <>
                    <Badge variant={isBooked(v) ? 'success' : 'warning'}>{voucherStatusLabel(v)}</Badge>
                    {wasEmailed(v) && <span className="mt-1 block text-xs text-muted-foreground">Emailed</span>}
                </>
            )
        },
        {
            header: '',
            ...right,
            cell: (v) => (
                <div className="flex justify-end gap-1">
                    <IconButton label="View voucher" onClick={() => preview(v)}>
                        <FileText className="size-4" />
                    </IconButton>
                    {canManage && !isBooked(v) && (
                        <>
                            <IconButton label="Approve and pay" onClick={() => setApproving(v)}>
                                <BadgeCheck className="size-4 text-green-600" />
                            </IconButton>
                            <IconButton label="Delete voucher" onClick={() => setDeleting(v)}>
                                <Trash2 className="size-4 text-destructive" />
                            </IconButton>
                        </>
                    )}
                </div>
            )
        }
    ];

    const print: PrintColumn<ConsultantVoucher>[] = [
        { header: 'Number', text: (v) => v.doc_number, width: 0.9 },
        { header: 'Name', text: nameOf, width: 1.5 },
        { header: 'Title', text: (v) => v.title, width: 1.6 },
        { header: 'Month', text: periodOf },
        { header: 'Project', text: projectOf, width: 1.2 },
        { header: 'Fee', text: (v) => v.gross_amount, number: true },
        { header: 'Tax rate', text: ratePercent, width: 0.7 },
        { header: 'Withholding tax', text: (v) => v.wht_amount, number: true },
        { header: 'Deductions', text: (v) => v.deductions_amount, number: true },
        { header: 'Net', text: (v) => v.net_amount, number: true },
        { header: 'Status', text: voucherStatusLabel, width: 0.8 }
    ];

    const about = (v: ConsultantVoucher) => `${formatMoney(v.net_amount)} to ${nameOf(v) || 'this consultant'}${v.period ? ` for ${periodOf(v)}` : ''}.`;

    return (
        <>
            <FilteredTable
                filters={filters}
                fields={fields}
                noun="voucher"
                query={query}
                print={{ title: 'Consultant vouchers', columns: print, load: payrollApi.listConsultantVouchers }}
                actions={
                    <>
                        <BankFileButton source="vouchers" month={filters.values.period} size="sm" />
                        {canManage && (
                            <>
                                <Button size="sm" variant="outline" onClick={() => setRatesOpen(true)}>
                                    <Percent className="mr-1.5 size-4" /> Tax rates
                                </Button>
                                <Button size="sm" variant="outline" disabled={!chosen.length} onClick={() => setEmailing(true)}>
                                    <Mail className="mr-1.5 size-4" /> Email vouchers{chosen.length > 0 && ` (${chosen.length})`}
                                </Button>
                                <Button size="sm" onClick={() => setAdding(true)}>
                                    <Plus className="mr-1.5 size-4" /> Add voucher
                                </Button>
                            </>
                        )}
                    </>
                }
                columns={columns}
                rowKey={(v) => v.id}
                emptyTitle="No vouchers"
                emptyDescription="Add a voucher to pay a consultant a fee outside the monthly payroll run."
            />

            {adding && <VoucherDialog month={filters.values.period || todayISO().slice(0, 7)} onClose={() => setAdding(false)} />}
            {ratesOpen && <WhtRatesDialog onClose={() => setRatesOpen(false)} />}
            {emailing && (
                <SendPayEmailsDialog
                    chosen={chosen.map((v) => ({ kind: 'consultant_voucher', id: String(v.id), name: nameOf(v), ...(wasEmailed(v) && { last_email: { status: 'sent' as const } }) }))}
                    onClose={(sent) => {
                        setEmailing(false);
                        if (sent) setSelected(new Set());
                    }}
                />
            )}

            <ApproveSignatureDialog
                open={!!approving}
                title="Approve and pay this voucher?"
                description={approving && `${about(approving)} The voucher goes to finance, the money is sent, and the voucher cannot change any more.`}
                loading={approve.isPending}
                onCancel={() => setApproving(null)}
                onConfirm={() => approving && approve.mutate(approving.id, { onSettled: () => setApproving(null) })}
            />
            <ConfirmDialog
                open={!!deleting}
                title="Delete this voucher?"
                description={deleting && about(deleting)}
                confirmLabel="Delete"
                destructive
                loading={remove.isPending}
                onCancel={() => setDeleting(null)}
                onConfirm={() => deleting && remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })}
            />
            <PdfPreview {...previewProps} />
        </>
    );
}
