'use client';

import { PdfPreview, useDocumentPreview } from '@bengo-hub/shared-ui-lib/documents';
import { Eye, FileText } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

import { Card } from '@/components/ui/base';
import { DataTable, Pagination, type Column } from '@/components/ui/data-table';
import { PageHeader } from '@/components/ui/page-header';
import { IconButton } from '@/components/ui/tooltip';
import { usePayslips } from '@/hooks/use-payroll';
import { normalizeList } from '@/lib/api/drf';
import { payrollApi, type Payslip } from '@/lib/api/payroll';
import { formatCurrency, formatMonth } from '@/lib/format';
import { PAGE_SIZE } from '@/lib/hrm';

const monthOf = (p: Payslip) => p.payment_period || p.period || p.pay_period;

/** The signed-in person's payslips. One shows once payroll approved it. */
export default function MyPayslipsPage() {
    const { orgSlug } = useParams<{ orgSlug: string }>();
    const [page, setPage] = useState(1);
    const { data, isLoading, error, refetch } = usePayslips({ mine: true, page, page_size: PAGE_SIZE });
    const { results: rows, count } = normalizeList<Payslip>(data);
    const { openPreview, previewProps } = useDocumentPreview({ onError: (m) => toast.error(m) });

    const openPayslip = (p: Payslip) => openPreview(() => payrollApi.payslipPdf(p.id).then((r) => r.blob), { fileName: `payslip-${monthOf(p)?.slice(0, 7)}.pdf`, title: `Payslip ${formatMonth(monthOf(p))}` });

    const amount = 'text-right tabular-nums';
    const columns: Column<Payslip>[] = [
        { header: 'Month', cell: (p) => <span className="font-medium">{formatMonth(monthOf(p))}</span> },
        { header: 'Gross pay', headerClassName: 'text-right', className: amount, cell: (p) => formatCurrency(p.gross_pay) },
        { header: 'Deductions', headerClassName: 'text-right', className: amount, cell: (p) => formatCurrency(p.total_deductions) },
        { header: 'Net pay', headerClassName: 'text-right', className: `${amount} font-semibold`, cell: (p) => formatCurrency(p.net_pay) },
        {
            header: '',
            className: 'text-right',
            cell: (p) => (
                <IconButton label="Open the payslip" onClick={() => openPayslip(p)}>
                    <Eye className="size-4" />
                </IconButton>
            )
        }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="My payslips"
                subtitle="Every approved payslip"
                actions={
                    <Link href={`/${orgSlug}/ess/p9`} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
                        <FileText className="size-4" aria-hidden /> My P9 for the tax return
                    </Link>
                }
            />
            <Card>
                <DataTable ariaLabel="My payslips" columns={columns} rows={rows} rowKey={(p) => p.id} isLoading={isLoading} error={error} onRetry={refetch} emptyTitle="No payslips yet" emptyDescription="A payslip shows here once payroll approved it." />
                {count > PAGE_SIZE && (
                    <div className="border-t border-border">
                        <Pagination page={page} pageSize={PAGE_SIZE} total={count} onPageChange={setPage} />
                    </div>
                )}
            </Card>
            <PdfPreview {...previewProps} />
        </div>
    );
}
