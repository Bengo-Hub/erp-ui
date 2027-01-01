'use client';

import { RunCoverageNotice } from '@/components/payroll/run-coverage';
import { Badge } from '@/components/ui/base';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { type Filters } from '@/hooks/use-filters';
import { usePayrollMonths } from '@/hooks/use-payroll';
import { payrollApi, type PayrollMonth } from '@/lib/api/payroll';
import { type FilterField } from '@/lib/filters';
import { formatMonth } from '@/lib/format';
import { PAGE_SIZE } from '@/lib/hrm';
import { monthStage } from '@/lib/payroll-stage';
import { type PrintColumn } from '@/lib/print-sheet';
import { formatMoney } from '@/lib/utils';

const right = { className: 'text-right', headerClassName: 'text-right' };
const monthOf = (m: PayrollMonth) => m.payment_period.slice(0, 7);

const COLUMNS: Column<PayrollMonth>[] = [
    { header: 'Payroll month', cell: (m) => <span className="font-semibold">{formatMonth(m.payment_period)}</span> },
    { header: 'Payslips', ...right, cell: (m) => m.payslips },
    { header: 'Basic pay', ...right, cell: (m) => formatMoney(m.basic_pay) },
    { header: 'Earnings', ...right, cell: (m) => formatMoney(m.total_earnings) },
    { header: 'Net pay', className: 'text-right font-semibold', headerClassName: 'text-right', cell: (m) => formatMoney(m.net_pay) },
    {
        header: 'Status',
        cell: (m) => {
            const { label, variant } = monthStage(m);
            return <Badge variant={variant}>{label}</Badge>;
        }
    }
];

const PRINT: PrintColumn<PayrollMonth>[] = [
    { header: 'Payroll month', text: (m) => formatMonth(m.payment_period), width: 1.3 },
    { header: 'Payslips', text: (m) => String(m.payslips), number: true },
    { header: 'Basic pay', text: (m) => m.basic_pay, number: true },
    { header: 'Earnings', text: (m) => m.total_earnings, number: true },
    { header: 'Net pay', text: (m) => m.net_pay, number: true },
    { header: 'Status', text: (m) => monthStage(m).label, width: 1.3 }
];

/** One line for each payroll month, added up by the API. A search for a person leaves the months they were paid in. */
export function MonthsTable({ filters, fields }: { filters: Filters; fields: FilterField[] }) {
    const { data, isLoading, error, refetch } = usePayrollMonths(filters.params);
    const months = data?.data ?? [];

    return (
        <>
            {/* The newest payroll is the one somebody is working on. */}
            {months.length > 0 && <RunCoverageNotice month={monthOf(months[0])} />}
            <FilteredTable
                filters={filters}
                fields={fields}
                noun="payroll month"
                // The API gives every month at once, so the pages are made here.
                query={{ data: data && { results: months.slice((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE), count: months.length }, isLoading, error, refetch }}
                print={{ title: 'Payrolls by month', columns: PRINT, load: async () => (await payrollApi.months(filters.params)).data }}
                columns={COLUMNS}
                rowKey={(m) => m.payment_period}
                onRowClick={(m) => filters.set({ month: monthOf(m) })}
                ariaLabel="Payrolls by month"
                emptyTitle="No payroll yet"
                emptyDescription="Process a payroll to make the payslips of a month."
            />
        </>
    );
}
