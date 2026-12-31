'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';

import { BarChart, ChartCard, type ChartDatum } from '@/components/charts';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { PageHeader } from '@/components/ui/page-header';
import { useFilters } from '@/hooks/use-filters';
import { useLabourCost, usePayrollRuns } from '@/hooks/use-payroll';
import { normalizeList } from '@/lib/api/drf';
import { type ProjectLabourCost, type PayrollRun } from '@/lib/api/payroll';
import { type FilterField } from '@/lib/filters';
import { formatMonth, formatPercent, todayISO } from '@/lib/format';
import { PAGE_SIZE } from '@/lib/hrm';
import { payrollMonths } from '@/lib/payroll-month';
import { type PrintColumn } from '@/lib/print-sheet';
import { formatMoney } from '@/lib/utils';

const right = { className: 'text-right', headerClassName: 'text-right' };
// The API sends the id when the projects service does not know the project any more.
const nameOf = (p: ProjectLabourCost) => (p.project_name === p.project_id ? 'Project not found' : p.project_name);

const PRINT: PrintColumn<ProjectLabourCost>[] = [
    { header: 'Project', text: nameOf, width: 2 },
    { header: 'Gross pay', text: (p) => p.amount, number: true },
    { header: 'Share', text: (p) => formatPercent(p.share_pct), number: true, width: 0.6 }
];

/**
 * Labour cost by project: a payroll month's gross pay split with the same allocation rules the
 * payroll run posts to finance, so these figures match the project costs in Treasury.
 */
export default function LabourCostPage() {
    const orgSlug = useParams()?.orgSlug as string;
    const today = todayISO();
    // Opens on the newest payroll month, because the current one is usually not run yet.
    const runs = usePayrollRuns({ page_size: 1 });
    const newest = normalizeList<PayrollRun>(runs.data).results[0];
    const newestMonth = String(newest?.payment_period ?? newest?.period ?? today).slice(0, 7);

    const filters = useFilters({ month: '' });
    const month = filters.values.month || newestMonth;
    const fields: FilterField[] = [{ kind: 'choice', key: 'month', label: 'Payroll month', anyLabel: formatMonth(newestMonth), options: payrollMonths(today).filter((m) => m.value !== newestMonth) }];
    const { data, isLoading, error, refetch } = useLabourCost(month, !!filters.values.month || !runs.isLoading);
    const projects = data?.projects ?? [];
    const query = { data: data && { results: projects.slice((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE), count: projects.length }, isLoading: isLoading || runs.isLoading, error, refetch };
    const chart: ChartDatum[] = projects.map((p) => ({ label: nameOf(p), value: Number(p.amount) || 0 }));

    const columns: Column<ProjectLabourCost>[] = [
        { header: 'Project', cell: (p) => <span className={p.project_id ? 'font-medium' : 'text-muted-foreground'}>{nameOf(p)}</span>, total: 'Total' },
        { header: 'Gross pay', ...right, cell: (p) => formatMoney(p.amount), total: formatMoney(data?.total_gross) },
        { header: 'Share', ...right, cell: (p) => formatPercent(p.share_pct) }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Labour Cost by Project"
                subtitle={
                    <>
                        Gross pay of the month, split by the{' '}
                        <Link href={`/${orgSlug}/payroll/project-allocations`} className="text-primary hover:underline">
                            project shares
                        </Link>{' '}
                        of the employees. The rest is charged to their department.
                    </>
                }
            />
            {chart.length > 0 && (
                <ChartCard title={`Gross pay by project, ${formatMonth(month)}`}>
                    <BarChart data={chart} />
                </ChartCard>
            )}
            <FilteredTable
                filters={filters}
                fields={fields}
                noun="project"
                query={query}
                print={{ title: `Labour cost by project, ${formatMonth(month)}`, columns: PRINT, load: async () => projects, notes: [`Total gross pay: ${formatMoney(data?.total_gross)}`] }}
                columns={columns}
                rowKey={(p) => p.project_id ?? 'none'}
                emptyTitle={`No payslips for ${formatMonth(month)}`}
                emptyDescription="Run payroll for this month first."
            />
        </div>
    );
}
