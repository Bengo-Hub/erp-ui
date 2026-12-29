'use client';

import { PdfPreview, useDocumentPreview } from '@bengo-hub/shared-ui-lib/documents';
import { Eye, FileText } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button, Card } from '@/components/ui/base';
import { DataTable, Pagination, type Column } from '@/components/ui/data-table';
import { Field, Select } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { IconButton } from '@/components/ui/tooltip';
import { usePayslips } from '@/hooks/use-payroll';
import { normalizeList } from '@/lib/api/drf';
import { payrollApi, type Payslip } from '@/lib/api/payroll';
import { reportsApi } from '@/lib/api/reports';
import { formatCurrency, formatMonth, todayISO } from '@/lib/format';
import { PAGE_SIZE } from '@/lib/hrm';

const monthOf = (p: Payslip) => p.payment_period || p.period || p.pay_period;

/** The signed-in person's payslips and yearly tax cards. A payslip shows once payroll approved it. */
export default function MyPayslipsPage() {
    const [page, setPage] = useState(1);
    const thisYear = Number(todayISO().slice(0, 4));
    // Staff file last year's return, so the card of last year is offered first until June.
    const [year, setYear] = useState(todayISO().slice(5, 7) < '07' ? thisYear - 1 : thisYear);
    const { data, isLoading, error, refetch } = usePayslips({ mine: true, page, page_size: PAGE_SIZE });
    const { results: rows, count } = normalizeList<Payslip>(data);
    const { openPreview, previewProps } = useDocumentPreview({ onError: (m) => toast.error(m) });

    const openPayslip = (p: Payslip) => openPreview(() => payrollApi.payslipPdf(p.id).then((r) => r.blob), { fileName: `payslip-${monthOf(p)?.slice(0, 7)}.pdf`, title: `Payslip ${formatMonth(monthOf(p))}` });
    const openTaxCard = () => openPreview(() => reportsApi.export('p9a', 'pdf', { mine: true, year }).then((r) => r.blob), { fileName: `p9a-${year}.pdf`, title: `Tax deduction card ${year}` });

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
            <PageHeader title="My payslips" subtitle="Every approved payslip, and your yearly tax deduction card" />
            <Card>
                <div className="flex flex-wrap items-end justify-between gap-3 p-4">
                    <div>
                        <h3 className="text-sm font-bold text-foreground">Tax deduction card (P9A)</h3>
                        <p className="text-xs text-muted-foreground">You need it to file your income tax return on iTax.</p>
                    </div>
                    <div className="flex items-end gap-2">
                        <Field label="Year" htmlFor="card-year">
                            <Select id="card-year" value={year} onChange={(e) => setYear(Number(e.target.value))}>
                                {Array.from({ length: 5 }, (_, i) => thisYear - i).map((y) => (
                                    <option key={y} value={y}>
                                        {y}
                                    </option>
                                ))}
                            </Select>
                        </Field>
                        <Button size="sm" variant="outline" className="h-9" onClick={openTaxCard}>
                            <FileText className="mr-1.5 size-4" /> Open
                        </Button>
                    </div>
                </div>
            </Card>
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
