'use client';

import { AttendancePayCard } from '@/components/payroll/attendance-pay-card';
import { FinalPayRatesCard } from '@/components/settings/hr-defaults';
import { Card } from '@/components/ui/base';
import { Field, Select } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { Tabs } from '@/components/ui/tabs';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { generalHrSingleton, useGeneralHrSettings, useSaveGeneralHrSettings } from '@/hooks/use-payroll-settings';

import { usePayrollSettingsTabs } from '../_tabs';

const PART_MONTH = [
    { value: 'prorate_calendar', label: 'By calendar days', help: 'Somebody who leaves on 15 June is paid 15 of 30 days.' },
    { value: 'prorate_working_days', label: 'By working days', help: 'The working days they were employed, out of the working days of the month.' },
    { value: 'no_proration', label: 'The full month', help: 'Whoever worked part of the month is paid all of it.' }
];

export default function FinalPaySettingsPage() {
    const { tabs, active, onChange } = usePayrollSettingsTabs('final-pay');
    const { hasPermission } = useAppPermissions();
    const canEdit = hasPermission('hrm.payroll.manage');
    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Payroll Settings" subtitle="How attendance changes the pay, and what people are paid for a part month and when they leave" />
            <Tabs tabs={tabs} active={active} onChange={onChange} />
            <AttendancePayCard scope="tenant" canEdit={canEdit} />
            <PartMonthCard canEdit={canEdit} />
            <FinalPayRatesCard scope="tenant" canEdit={canEdit} />
        </div>
    );
}

function PartMonthCard({ canEdit }: { canEdit: boolean }) {
    const { data, isLoading, error, refetch } = useGeneralHrSettings();
    const save = useSaveGeneralHrSettings();
    const settings = generalHrSingleton(data);
    const chosen = PART_MONTH.find((p) => p.value === settings?.partial_months) ?? PART_MONTH[0];
    return (
        <Card>
            <div className="border-b border-border p-4">
                <h3 className="text-sm font-bold text-foreground">The month somebody joins or leaves in</h3>
                <p className="text-xs text-muted-foreground">Payroll reduces the salary and the regular allowances of that month by itself. Nobody is paid before the day they joined or after their last working day.</p>
            </div>
            {isLoading ? (
                <LoadingState />
            ) : error ? (
                <ErrorState error={error} onRetry={refetch} />
            ) : (
                <Field label="Pay a part month" htmlFor="part-month" help={chosen.help} className="max-w-md p-4">
                    <Select id="part-month" value={chosen.value} disabled={!canEdit || save.isPending} onChange={(e) => save.mutate({ id: settings?.id, data: { partial_months: e.target.value } })}>
                        {PART_MONTH.map((p) => (
                            <option key={p.value} value={p.value}>
                                {p.label}
                            </option>
                        ))}
                    </Select>
                </Field>
            )}
        </Card>
    );
}
