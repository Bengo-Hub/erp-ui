'use client';

import { Calculator, ListChecks, Mail } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';

import { PermissionGate } from '@/components/auth/permission-gate';
import { RunCoverageNotice } from '@/components/payroll/run-coverage';
import { Button } from '@/components/ui/base';
import { PageHeader } from '@/components/ui/page-header';
import { useFilters } from '@/hooks/use-filters';
import { PEOPLE, usePeopleFields } from '@/hooks/use-people-fields';
import { type FilterField } from '@/lib/filters';
import { formatMonth, todayISO } from '@/lib/format';
import { payrollMonths } from '@/lib/payroll-month';

import { MonthPayslips } from './_month-payslips';
import { MonthsTable } from './_months-table';

/** The payrolls of every month, or the payslips of one: `?month=2026-12`. */
export default function PayslipsPage() {
    const { orgSlug } = useParams<{ orgSlug: string }>();
    const router = useRouter();
    const filters = useFilters({ ...PEOPLE, month: '', approval_status: '' });
    const { month } = filters.values;

    const months = payrollMonths(todayISO(), 1);
    if (month && !months.some((m) => m.value === month)) months.push({ value: month, label: formatMonth(month) });
    const fields: FilterField[] = [{ kind: 'choice', key: 'month', label: 'Month', anyLabel: 'All months', options: months }, ...usePeopleFields()];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title={month ? `Payslips, ${formatMonth(month)}` : 'Payslips'}
                subtitle={month ? 'Everybody who was paid for this month, and the next step of the payroll.' : 'One line for each payroll month. Open a month to see its payslips and to approve or pay it.'}
                actions={
                    <>
                        {month && (
                            <Button size="sm" variant="outline" onClick={() => router.push(`/${orgSlug}/reports/muster-roll?period=${month}`)}>
                                <ListChecks className="mr-1.5 size-4" aria-hidden /> Muster roll
                            </Button>
                        )}
                        <Button size="sm" variant="outline" onClick={() => router.push(`/${orgSlug}/payroll/email-payslips${month ? `?month=${month}` : ''}`)}>
                            <Mail className="mr-1.5 size-4" aria-hidden /> Email Pay Slips
                        </Button>
                        <PermissionGate permission="hrm.payroll.process">
                            <Button size="sm" onClick={() => router.push(`/${orgSlug}/payroll/process${month ? `?month=${month}` : ''}`)}>
                                <Calculator className="mr-1.5 size-4" aria-hidden /> Process Payroll
                            </Button>
                        </PermissionGate>
                    </>
                }
            />
            {month ? (
                <>
                    <RunCoverageNotice month={month} />
                    <MonthPayslips key={month} month={month} filters={filters} fields={fields} />
                </>
            ) : (
                <MonthsTable filters={filters} fields={fields} />
            )}
        </div>
    );
}
