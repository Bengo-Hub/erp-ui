'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';

import { Badge, Button, Card, CardContent, CardHeader } from '@/components/ui/base';
import { Switch } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { Tabs } from '@/components/ui/tabs';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { generalHrSingleton, useGeneralHrSettings, useSaveGeneralHrSettings } from '@/hooks/use-payroll-settings';
import { type GeneralHrSettings } from '@/lib/api/payroll-settings';

import { usePayrollSettingsTabs } from '../_tabs';

type FormValues = Record<string, boolean | undefined>;

const TOGGLES: { key: keyof GeneralHrSettings; label: string; hint: string }[] = [
    { key: 'paye_enabled', label: 'PAYE (Income Tax)', hint: 'Withheld from employees and remitted to KRA monthly.' },
    { key: 'nssf_enabled', label: 'NSSF', hint: 'Pension contribution, matched by the employer.' },
    // Rates live in the platform formulas (Formulas tab), so the hints never quote a figure.
    { key: 'shif_enabled', label: 'SHIF / NHIF', hint: 'Health contribution on gross pay, employee-only.' },
    { key: 'housing_levy_enabled', label: 'Housing Levy', hint: 'Levy on gross pay, matched by the employer.' },
    { key: 'nita_enabled', label: 'NITA Levy', hint: 'Employer-only industrial training levy per employee each month.' }
];

export default function StatutorySettingsPage() {
    const { orgSlug } = useParams<{ orgSlug: string }>();
    const { tabs, active, onChange } = usePayrollSettingsTabs('statutory');
    const { data, isLoading, error, refetch } = useGeneralHrSettings();
    const save = useSaveGeneralHrSettings();
    const canEdit = useAppPermissions().hasPermission('hrm.payroll.manage');
    const current = generalHrSingleton(data);

    const { handleSubmit, reset, watch, setValue } = useForm<FormValues>({
        // Default ON: disabled statutory deductions are the exception, not the rule.
        defaultValues: Object.fromEntries(TOGGLES.map((t) => [t.key, true]))
    });

    useEffect(() => {
        if (current) {
            reset(Object.fromEntries(TOGGLES.map((t) => [t.key, current[t.key] !== false])));
        }
    }, [current, reset]);

    const onSubmit = (v: FormValues) => {
        save.mutate({ id: current?.id, data: v as Partial<GeneralHrSettings> });
    };

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Payroll Settings" subtitle="Which taxes and levies payroll takes off" />
            <Tabs tabs={tabs} active={active} onChange={onChange} />

            {isLoading ? (
                <LoadingState />
            ) : !data ? (
                // Without the saved settings every deduction would show as on, and saving would switch it on.
                <ErrorState error={error} onRetry={refetch} />
            ) : (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                    <Card>
                        <CardHeader>
                            <h3 className="text-sm font-bold text-foreground">Statutory Deductions</h3>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Disabled deductions are skipped entirely when payroll is processed. All registered Kenyan employers must remit these, so only turn one off when it does not apply to your business.
                            </p>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                            {TOGGLES.map((t) => {
                                const checked = watch(t.key as string);
                                return (
                                    <div key={t.key as string} className="flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-3">
                                        <div className="space-y-1">
                                            <span className="text-sm font-medium text-foreground">{t.label}</span>
                                            <p className="text-xs text-muted-foreground">{t.hint}</p>
                                            {checked ? <Badge variant="outline">Platform default: on</Badge> : <Badge variant="warning">Turned off for your organisation</Badge>}
                                        </div>
                                        <Switch checked={!!checked} disabled={!canEdit} onChange={(c) => setValue(t.key as string, c, { shouldDirty: true })} id={t.key as string} />
                                    </div>
                                );
                            })}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent>
                            <p className="text-sm text-muted-foreground">
                                Rates, bands and reliefs (PAYE bands, NSSF tiers, SHIF/Housing rates, personal relief) are platform defaults every organisation inherits, kept current with approved statutory changes. Review them, or customise one for
                                your organisation, in{' '}
                                <Link href={`/${orgSlug}/settings/payroll/formulas`} className="font-medium text-primary underline-offset-2 hover:underline">
                                    Formulas
                                </Link>
                                .
                            </p>
                        </CardContent>
                    </Card>

                    {canEdit ? (
                        <div className="flex justify-end">
                            <Button type="submit" disabled={save.isPending}>
                                {save.isPending ? 'Saving…' : 'Save Settings'}
                            </Button>
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">You don&apos;t have permission to change statutory settings.</p>
                    )}
                </form>
            )}
        </div>
    );
}
