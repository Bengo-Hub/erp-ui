'use client';

import { Banknote, Calculator, Send } from 'lucide-react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { PermissionGate } from '@/components/auth/permission-gate';
import { CompanyPinNotice } from '@/components/company/tax-pin-notice';
import { OutletFilter } from '@/components/outlet/outlet-filter';
import { RunCoverageNotice } from '@/components/payroll/run-coverage';
import { SubscriptionGate } from '@/components/subscription/subscription-gate';
import { Button, Card, CardContent, CardHeader } from '@/components/ui/base';
import { Combobox } from '@/components/ui/combobox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field, Input, Select } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { Stepper } from '@/components/ui/stepper';
import { useDepartmentOptions, useProjectOptions } from '@/hooks/use-option-hooks';
import { activeRunFromError, usePayrollPreview, usePayrollRunProgress, useProcessPayroll } from '@/hooks/use-payroll';
import { type PayrollPreview, type PayrollProcessPayload, type PayrollRunJob } from '@/lib/api/payroll';
import { isoDay } from '@/lib/date-range';
import { EMPLOYMENT_TYPES } from '@/lib/hrm';
import { dayLabel, monthEndOf, monthStartOf } from '@/lib/iso-date';
import { useOutletFilterStore } from '@/store/outlet-filter';

import { PayrollRunActions } from '../_run-actions';
import { PreviewIssues } from './_preview-issues';
import { PreviewTable } from './_preview-table';

const STEPS = ['Period', 'Preview', 'Run', 'Approve & Disburse'];

/** A background run's live state: a progress bar while it works, the reason if it failed. */
function RunProgress({ run }: { run: PayrollRunJob | null }) {
    if (!run || run.status === 'queued') {
        return <p className="text-sm text-muted-foreground">Starting the payroll run…</p>;
    }
    if (run.status === 'failed') {
        return (
            <div className="max-w-md">
                <h3 className="text-base font-bold text-destructive">The payroll run did not finish</h3>
                <p className="mt-1 text-sm text-muted-foreground">{run.error || 'Unknown error'}</p>
            </div>
        );
    }
    return (
        <div className="w-full max-w-md space-y-2">
            <h3 className="text-base font-bold text-foreground">{run.status === 'completed' ? 'Payroll run complete' : 'Running payroll…'}</h3>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={run.percent}>
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${run.percent}%` }} />
            </div>
            <p className="text-sm text-muted-foreground">{run.total ? `${run.done} of ${run.total} employees (${run.percent}%)` : 'Selecting employees…'}</p>
        </div>
    );
}

/** "3 left out: Ann, Ben, Carl." for the confirmation, or nothing. */
function leftOutText(names: string[]): string {
    if (!names.length) return '';
    const more = names.length > 5 ? ` and ${names.length - 5} more` : '';
    return ` ${names.length} left out: ${names.slice(0, 5).join(', ')}${more}.`;
}

/**
 * The one payroll run of a month: staff, casuals and consultants together, or a part of them
 * through the filters. The address may name the month and the group: `?month=2026-12&type=casual`.
 */
export default function ProcessPayrollPage() {
    const params = useParams();
    const address = useSearchParams();
    const orgSlug = params?.orgSlug as string;
    const selectedOutlet = useOutletFilterStore((s) => s.selectedOutlet);

    // An approver comes from a notice or the approvals list, straight to the run of that month.
    const [step, setStep] = useState(() => (address.get('step') === 'approve' ? 3 : 0));
    const [month] = useState(() => {
        const asked = address.get('month') ?? '';
        return /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : isoDay().slice(0, 7);
    });
    const [employmentType, setEmploymentType] = useState(() => {
        const asked = address.get('type') ?? '';
        return EMPLOYMENT_TYPES.some((t) => t.value === asked) ? asked : '';
    });
    const [departmentId, setDepartmentId] = useState('');
    const [projectId, setProjectId] = useState('');
    const [fromDate, setFromDate] = useState(() => monthStartOf(month));
    const [toDate, setToDate] = useState(() => monthEndOf(month));
    const departments = useDepartmentOptions();
    const projects = useProjectOptions();
    const [preview, setPreview] = useState<PayrollPreview>({});
    const [confirmRun, setConfirmRun] = useState(false);

    const rows = preview.results ?? preview.data ?? [];
    const issues = preview.issues ?? [];
    const leftOut = leftOutText([...new Set(issues.filter((i) => i.level === 'left_out').map((i) => i.employee_name))]);

    const previewMut = usePayrollPreview();
    const processMut = useProcessPayroll();

    const payload: PayrollProcessPayload = useMemo(
        () => ({
            employment_type: employmentType || undefined,
            from_date: fromDate || undefined,
            to_date: toDate || undefined,
            payment_period: fromDate ? fromDate.slice(0, 7) : undefined,
            outlet_id: selectedOutlet?.id || undefined,
            department_id: departmentId || undefined,
            project_id: projectId || undefined
        }),
        [employmentType, fromDate, toDate, selectedOutlet, departmentId, projectId]
    );

    const runPreview = () => {
        if (!fromDate || !toDate) {
            toast.error('Select a pay period first');
            return;
        }
        previewMut.mutate(payload, {
            onSuccess: (res) => {
                setPreview(res);
                setStep(1);
            }
        });
    };

    // The run happens in the background; its progress streams live and the wizard moves on to
    // disbursement once it completes.
    const [runId, setRunId] = useState<string | null>(null);
    const { run, streamError } = usePayrollRunProgress(runId);
    // Move on when the run's status turns completed (during render, not in an effect).
    const [seenStatus, setSeenStatus] = useState<string | undefined>(undefined);
    if (run?.status !== seenStatus) {
        setSeenStatus(run?.status);
        if (run?.status === 'completed') setStep(3);
    }

    const runPayroll = () =>
        processMut.mutate(payload, {
            onSuccess: (res) => {
                setConfirmRun(false);
                const id = res.job?.id ?? res.task_id;
                // An older API answered synchronously with no job: the run is already done.
                if (id && res.job) setRunId(id);
                else setStep(3);
            },
            onError: (e) => {
                setConfirmRun(false);
                const active = activeRunFromError(e);
                if (active) setRunId(active);
            }
        });

    // Back to the period: a finished run is left behind, so the month can be worked out again.
    const startOver = () => {
        setRunId(null);
        setStep(0);
    };

    // The run is one pay month (and the selected outlet, if any).
    const runTarget = fromDate ? { payment_period: fromDate.slice(0, 7), outlet_id: selectedOutlet?.id || undefined } : null;

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Process Payroll" subtitle="One run for staff, casuals and consultants: preview, run, get it approved, then pay" actions={<OutletFilter tenantSlug={orgSlug} />} />
            <CompanyPinNotice />

            <Card>
                <CardContent>
                    <Stepper steps={STEPS} current={step} />
                </CardContent>
            </Card>

            <SubscriptionGate feature="payroll">
                {step === 0 && (
                    <Card>
                        <CardHeader>
                            <h3 className="text-sm font-bold text-foreground">Pay Period</h3>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-3">
                            <Field label="Who is paid" htmlFor="run-type">
                                <Select id="run-type" value={employmentType} onChange={(e) => setEmploymentType(e.target.value)}>
                                    <option value="">Everyone</option>
                                    {EMPLOYMENT_TYPES.map((t) => (
                                        <option key={t.value} value={t.value}>
                                            {t.label}
                                        </option>
                                    ))}
                                </Select>
                            </Field>
                            <Field label="Department">
                                <Combobox value={departmentId} onChange={setDepartmentId} options={departments.options} loading={departments.isLoading} placeholder="All departments" />
                            </Field>
                            <Field label="Project">
                                <Combobox value={projectId} onChange={setProjectId} options={projects.options} loading={projects.isLoading} placeholder="All projects" />
                            </Field>
                            <Field label="From Date" htmlFor="run-from" required>
                                <Input id="run-from" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
                            </Field>
                            <Field label="To Date" htmlFor="run-to" required>
                                <Input id="run-to" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
                            </Field>
                            <div className="flex flex-wrap justify-end gap-2 sm:col-span-3">
                                <Button variant="outline" onClick={() => (fromDate ? setStep(3) : toast.error('Select a pay period first'))}>
                                    Approve or Disburse a Run
                                </Button>
                                <PermissionGate permission={['hrm.payroll.process']} fallback={<p className="text-sm text-muted-foreground">You can&apos;t run payroll.</p>}>
                                    <Button onClick={runPreview} disabled={previewMut.isPending}>
                                        <Calculator className="mr-1.5 size-4" />
                                        {previewMut.isPending ? 'Computing…' : 'Preview Payroll'}
                                    </Button>
                                </PermissionGate>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {step === 1 && (
                    <>
                        <PreviewIssues issues={issues} orgSlug={orgSlug} />
                        <PreviewTable rows={rows} title={`Payroll preview, ${dayLabel(monthStartOf(fromDate), { month: 'long', year: 'numeric' })}`} isLoading={previewMut.isPending} error={previewMut.error} />
                        <div className="flex flex-wrap justify-between gap-2">
                            <Button variant="outline" onClick={() => setStep(0)}>
                                Back
                            </Button>
                            <div className="flex flex-wrap gap-2">
                                <Button variant="outline" onClick={runPreview} disabled={previewMut.isPending}>
                                    {previewMut.isPending ? 'Computing…' : 'Work Out Again'}
                                </Button>
                                <Button onClick={() => setStep(2)} disabled={rows.length === 0}>
                                    Continue to Run
                                </Button>
                            </div>
                        </div>
                    </>
                )}

                {step === 2 && runId && (
                    <Card>
                        <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
                            <RunProgress run={run} />
                            {streamError && <p className="text-xs text-muted-foreground">{streamError}</p>}
                            {run?.status === 'failed' && (
                                <div className="flex gap-2">
                                    <Button variant="outline" onClick={() => setRunId(null)}>
                                        Back
                                    </Button>
                                    <PermissionGate permission={['hrm.payroll.process']}>
                                        <Button onClick={() => setConfirmRun(true)} disabled={processMut.isPending}>
                                            Run Again
                                        </Button>
                                    </PermissionGate>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}

                {step === 2 && !runId && (
                    <Card>
                        <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
                            <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                                <Banknote className="size-6" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-foreground">Ready to run payroll</h3>
                                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                                    This will generate payslips for {rows.length} employee(s) for the period {fromDate} to {toDate}.{leftOut} Review the preview before running.
                                </p>
                            </div>
                            <div className="flex gap-2">
                                <Button variant="outline" onClick={() => setStep(1)}>
                                    Back to Preview
                                </Button>
                                <PermissionGate permission={['hrm.payroll.process']}>
                                    <Button onClick={() => setConfirmRun(true)} disabled={processMut.isPending}>
                                        Run Payroll
                                    </Button>
                                </PermissionGate>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {step === 3 && (
                    <Card>
                        <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
                            <div className="flex size-12 items-center justify-center rounded-full bg-green-500/10 text-green-600">
                                <Send className="size-6" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-foreground">Payroll {runTarget?.payment_period}</h3>
                                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                                    {run?.payslips ? `${run.payslips} payslip(s) have been generated. ` : ''}
                                    Submit the run for approval. Once it is approved, disburse net pay to employees.
                                </p>
                            </div>
                            {runTarget && <RunCoverageNotice month={runTarget.payment_period} />}
                            {runTarget && <PayrollRunActions target={runTarget} />}
                            <div className="flex flex-wrap items-center justify-center gap-4">
                                <Button variant="outline" onClick={startOver}>
                                    Back to Period
                                </Button>
                                {runTarget && (
                                    <Link href={`/${orgSlug}/reports/muster-roll?period=${runTarget.payment_period}`} className="text-sm font-medium text-primary hover:underline">
                                        See the muster roll
                                    </Link>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                )}
            </SubscriptionGate>

            <ConfirmDialog
                open={confirmRun}
                title="Run payroll for this period?"
                description={`Payslips will be generated for ${rows.length} employee(s).${leftOut} The month can be corrected and run again until it is posted for payment.`}
                confirmLabel="Run Payroll"
                loading={processMut.isPending}
                onCancel={() => setConfirmRun(false)}
                onConfirm={runPayroll}
            />
        </div>
    );
}
