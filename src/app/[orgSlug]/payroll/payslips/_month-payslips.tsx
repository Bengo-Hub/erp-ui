'use client';

import { PdfPreview, useDocumentPreview } from '@bengo-hub/shared-ui-lib/documents';
import { Printer } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { PermissionGate } from '@/components/auth/permission-gate';
import { Badge, Card, CardContent } from '@/components/ui/base';
import { type Column } from '@/components/ui/data-table';
import { Figure } from '@/components/ui/figure';
import { FilteredTable } from '@/components/ui/filtered-table';
import { IconButton } from '@/components/ui/tooltip';
import { type Filters } from '@/hooks/use-filters';
import { usePayrollMonths, usePayslips } from '@/hooks/use-payroll';
import { payrollApi, type Payslip } from '@/lib/api/payroll';
import { type FilterField } from '@/lib/filters';
import { formatMonth } from '@/lib/format';
import { APPROVAL_STATES, payslipStage } from '@/lib/payroll-stage';
import { type PrintColumn } from '@/lib/print-sheet';
import { formatMoney } from '@/lib/utils';

import { PayrollRunActions } from '../_run-actions';

const right = { className: 'text-right', headerClassName: 'text-right' };

const PRINT: PrintColumn<Payslip>[] = [
    { header: 'Name', text: (p) => p.employee_name, width: 1.6 },
    { header: 'Staff number', text: (p) => p.employee_number },
    { header: 'Basic pay', text: (p) => String(p.basic_salary ?? ''), number: true },
    { header: 'Earnings', text: (p) => String(p.total_earnings ?? ''), number: true },
    { header: 'Taken off', text: (p) => String(p.total_deductions ?? ''), number: true },
    { header: 'Net pay', text: (p) => String(p.net_pay ?? ''), number: true },
    { header: 'Status', text: (p) => payslipStage(p).label }
];

/** The payslips of one payroll month with its totals and the next step of the run. */
export function MonthPayslips({ month, filters, fields }: { month: string; filters: Filters; fields: FilterField[] }) {
    const { orgSlug } = useParams<{ orgSlug: string }>();
    const router = useRouter();
    const totals = usePayrollMonths({ payment_period: month }).data?.data[0];
    const query = usePayslips({ ...filters.list, payment_period: month });
    // The payslip comes from the server as a PDF, with Print and Download in the preview.
    const { openPreview, previewProps } = useDocumentPreview({ onError: (message) => toast.error(message) });

    const columns: Column<Payslip>[] = [
        {
            header: 'Employee',
            cell: (p) => (
                <>
                    <span className="font-medium">{p.employee_name || 'No name recorded'}</span>
                    {p.employee_number && <span className="block text-xs text-muted-foreground">{p.employee_number}</span>}
                </>
            )
        },
        { header: 'Basic pay', ...right, cell: (p) => formatMoney(p.basic_salary) },
        { header: 'Earnings', ...right, cell: (p) => formatMoney(p.total_earnings) },
        { header: 'Taken off', ...right, cell: (p) => formatMoney(p.total_deductions) },
        { header: 'Net pay', className: 'text-right font-semibold', headerClassName: 'text-right', cell: (p) => formatMoney(p.net_pay) },
        {
            header: 'Status',
            cell: (p) => {
                const { label, variant } = payslipStage(p);
                return <Badge variant={variant}>{label}</Badge>;
            }
        },
        {
            header: '',
            ...right,
            cell: (p) => (
                // The row opens the payslip, so the button keeps its clicks and keys to itself.
                <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                    <IconButton
                        label="Print payslip"
                        aria-label={`Print the payslip of ${p.employee_name}`}
                        onClick={() => openPreview(() => payrollApi.payslipPdf(p.id).then((r) => r.blob), { fileName: `payslip_${p.id}.pdf`, title: `Payslip, ${p.employee_name}` })}
                    >
                        <Printer className="size-4" />
                    </IconButton>
                </span>
            )
        }
    ];

    return (
        <>
            {totals && (
                <Card>
                    <CardContent className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex flex-wrap gap-x-8 gap-y-2">
                            <Figure label="Payslips" value={totals.payslips} />
                            <Figure label="Basic pay" value={formatMoney(totals.basic_pay)} />
                            <Figure label="Earnings" value={formatMoney(totals.total_earnings)} />
                            <Figure label="Net pay" value={formatMoney(totals.net_pay)} />
                        </div>
                        <PermissionGate permission={['hrm.payroll.process', 'approvals.decide', 'hrm.payroll.disburse']}>
                            <PayrollRunActions target={{ payment_period: month }} />
                        </PermissionGate>
                    </CardContent>
                </Card>
            )}

            <FilteredTable
                filters={filters}
                fields={[...fields, { kind: 'choice', key: 'approval_status', label: 'Approval', options: APPROVAL_STATES }]}
                noun="payslip"
                query={query}
                print={{ title: `Payslips, ${formatMonth(month)}`, columns: PRINT, load: (params) => payrollApi.listRuns({ ...params, payment_period: month }) }}
                columns={columns}
                rowKey={(p) => String(p.id)}
                onRowClick={(p) => router.push(`/${orgSlug}/payroll/payslips/${p.id}`)}
                ariaLabel={`Payslips of ${formatMonth(month)}`}
                emptyTitle={`No payslips for ${formatMonth(month)}`}
                emptyDescription="Process the payroll of this month to make them."
            />
            <PdfPreview {...previewProps} />
        </>
    );
}
