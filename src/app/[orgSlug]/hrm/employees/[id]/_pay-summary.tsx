'use client';

import { useState } from 'react';

import { PaySummaryTable } from '@/components/hrm/pay-summary-table';
import { Card } from '@/components/ui/base';
import { Field, Input } from '@/components/ui/form';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useEmployeePaySummary } from '@/hooks/use-payroll';

/** Read-only: everything this month's payroll applies to the employee, from the payroll preview. */
export function PaySummary({ employeeId }: { employeeId: string }) {
    const [month, setMonth] = useState('');
    const { data, isLoading, error, refetch } = useEmployeePaySummary(employeeId, month || undefined);

    return (
        <Card>
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border p-4">
                <div>
                    <h3 className="text-sm font-bold text-foreground">What payroll applies</h3>
                    <p className="text-xs text-muted-foreground">Statutory items, salary, loans and assigned items for the month, as the payroll preview computes them.</p>
                </div>
                <Field label="Month" htmlFor="pay-summary-month">
                    <Input id="pay-summary-month" type="month" value={month || data?.period || ''} onChange={(e) => setMonth(e.target.value)} />
                </Field>
            </div>
            {isLoading ? <LoadingState /> : error || !data ? <ErrorState error={error} onRetry={refetch} /> : <PaySummaryTable data={data} />}
        </Card>
    );
}
