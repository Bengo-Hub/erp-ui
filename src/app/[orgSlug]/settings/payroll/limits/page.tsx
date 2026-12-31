'use client';

import { Lock, Scale } from 'lucide-react';
import { useState } from 'react';

import { Badge, Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field, Input, Switch } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { Tabs } from '@/components/ui/tabs';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useDeductionLimits, usePayComponents, useSetDeductionLimits } from '@/hooks/use-payroll-settings';
import { type DeductionLimitsDoc } from '@/lib/api/payroll-settings';

import { usePayrollSettingsTabs } from '../_tabs';

// Employment Act (Cap. 226) s.19: all deductions together at most a share of wages (two-thirds by
// default) and an employer loan repayment at most a share of what is left (one half). Deductions
// another law requires are always taken in full. A field the organisation leaves empty follows
// the platform default.

/** "2/3" or "0.6667" as a percentage for display. */
const asPercent = (share: string | undefined) => {
    if (!share) return '';
    const [n, d] = share.split('/');
    const v = d ? Number(n) / Number(d) : Number(share);
    return Number.isFinite(v) ? `${(v * 100).toFixed(2).replace(/\.00$/, '')}%` : share;
};

/** Statutory deductions: always taken first and in full, not a setting. */
const STATUTORY = ['PAYE', 'NSSF', 'SHIF', 'Housing Levy'];

const ORDER: { title: string; text: string }[] = [
    { title: 'Statutory and required by law', text: 'PAYE, NSSF, SHIF, Housing Levy and the deductions marked here. Always taken in full.' },
    { title: 'Other deductions', text: 'SACCO, union dues and the rest, within the limit on all deductions.' },
    { title: 'Recoveries', text: 'Losses, staff purchases, advances and, last, employer loans. What does not fit waits for next month.' }
];

export default function DeductionLimitsPage() {
    const { tabs, active, onChange } = usePayrollSettingsTabs('limits');
    const limits = useDeductionLimits();
    const deductions = usePayComponents('Deductions');
    const save = useSetDeductionLimits();
    const canManage = useAppPermissions().hasPermission('hrm.payroll.manage');
    const [resetting, setResetting] = useState(false);
    // Only what the user has edited; anything untouched shows the organisation's saved value.
    const [edits, setEdits] = useState<{ maxShare?: string; loanShare?: string; byLaw?: string[] }>({});

    const own = limits.data?.own;
    const platform = limits.data?.platform;
    const effective = limits.data?.effective;
    const maxShare = edits.maxShare ?? own?.max_share ?? '';
    const loanShare = edits.loanShare ?? own?.loan_share ?? '';
    const byLaw = edits.byLaw ?? own?.by_law ?? null;
    const dirty = Object.keys(edits).length > 0;

    // Statutory deductions always come first, and payroll orders its own recoveries itself.
    const optIn = (deductions.data ?? []).filter((c) => c.code && !c.statutory && !c.managed_by);
    const listInForce = byLaw ?? effective?.by_law ?? [];
    const toggle = (code: string, on: boolean) => {
        const next = new Set(listInForce);
        if (on) next.add(code);
        else next.delete(code);
        setEdits((e) => ({ ...e, byLaw: [...next] }));
    };

    const submit = () => {
        const doc: DeductionLimitsDoc = {};
        if (maxShare.trim()) doc.max_share = maxShare.trim();
        if (loanShare.trim()) doc.loan_share = loanShare.trim();
        if (byLaw) doc.by_law = byLaw;
        save.mutate(doc, { onSuccess: () => setEdits({}) });
    };

    const source = (field: keyof DeductionLimitsDoc) =>
        own?.[field] !== undefined ? (
            <Badge variant="default">Your setting</Badge>
        ) : (
            <Badge variant="secondary">Platform default</Badge>
        );

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Payroll Settings" subtitle="Components, loans, formulas & statutory rates" />
            <Tabs tabs={tabs} active={active} onChange={onChange} />
            <p className="max-w-4xl text-sm text-muted-foreground">
                The Employment Act (Cap. 226) s.19 limits what may be deducted from wages. Payroll applies the limits below to every payslip; what they leave unrecovered stays on the balance and shows on the payslip as deferred.
            </p>

            {limits.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
            ) : limits.error ? (
                <div className="flex items-center gap-2 text-sm text-destructive">
                    Could not load the deduction limits.
                    <Button variant="outline" size="sm" onClick={() => limits.refetch()}>
                        Retry
                    </Button>
                </div>
            ) : (
                <>
                    <div className="grid gap-4 lg:grid-cols-3">
                        {/* Limits: what is in force, and the organisation's own values. */}
                        <div className="space-y-4">
                            <section className="space-y-4 rounded-xl border border-border bg-card p-4">
                                <div className="flex items-center gap-2">
                                    <Scale className="h-4 w-4 text-primary" />
                                    <h2 className="text-sm font-semibold">Limits</h2>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="rounded-lg bg-muted/50 p-3">
                                        <div className="text-2xl font-bold">{asPercent(effective?.max_share)}</div>
                                        <div className="text-xs text-muted-foreground">of wages, all deductions</div>
                                    </div>
                                    <div className="rounded-lg bg-muted/50 p-3">
                                        <div className="text-2xl font-bold">{asPercent(effective?.loan_share)}</div>
                                        <div className="text-xs text-muted-foreground">of what is left, employer loans</div>
                                    </div>
                                </div>
                                <Field label="All deductions" help="A decimal (0.6667) or a ratio (2/3). Empty follows the platform.">
                                    <div className="flex items-center gap-2">
                                        <Input value={maxShare} disabled={!canManage} placeholder={platform?.max_share ?? '2/3'} onChange={(e) => setEdits((x) => ({ ...x, maxShare: e.target.value }))} />
                                        {source('max_share')}
                                    </div>
                                </Field>
                                <Field label="Employer loans" help="Share of the wages left after the other deductions.">
                                    <div className="flex items-center gap-2">
                                        <Input value={loanShare} disabled={!canManage} placeholder={platform?.loan_share ?? '1/2'} onChange={(e) => setEdits((x) => ({ ...x, loanShare: e.target.value }))} />
                                        {source('loan_share')}
                                    </div>
                                </Field>
                            </section>

                            <section className="rounded-xl border border-border bg-card p-4">
                                <h2 className="mb-3 text-sm font-semibold">Order payroll takes deductions</h2>
                                <ol className="space-y-3">
                                    {ORDER.map((o, i) => (
                                        <li key={o.title} className="flex gap-3">
                                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{i + 1}</span>
                                            <div>
                                                <div className="text-sm font-medium">{o.title}</div>
                                                <div className="text-xs text-muted-foreground">{o.text}</div>
                                            </div>
                                        </li>
                                    ))}
                                </ol>
                            </section>
                        </div>

                        {/* Always taken in full: statutory (fixed) and the organisation's by-law list. */}
                        <section className="space-y-4 rounded-xl border border-border bg-card p-4 lg:col-span-2">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                    <h2 className="text-sm font-semibold">Always taken in full</h2>
                                    <p className="text-xs text-muted-foreground">Deductions a law requires, such as HELB and court orders. They come first and the limits never cut them.</p>
                                </div>
                                {source('by_law')}
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {STATUTORY.map((s) => (
                                    <span key={s} className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs">
                                        <Lock className="h-3 w-3" />
                                        {s}
                                    </span>
                                ))}
                            </div>
                            {optIn.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No other deductions are set up.</p>
                            ) : (
                                <div className="grid gap-2 sm:grid-cols-2">
                                    {optIn.map((c) => {
                                        const on = listInForce.includes(c.code as string);
                                        return (
                                            <div
                                                key={c.code}
                                                className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm transition-colors ${on ? 'border-primary/40 bg-primary/5' : 'border-border'}`}
                                            >
                                                <span>{c.name ?? c.code}</span>
                                                <Switch checked={on} disabled={!canManage} onChange={(v) => toggle(c.code as string, v)} />
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </section>
                    </div>

                    {canManage && (
                        <div className="flex flex-wrap items-center justify-end gap-2 rounded-xl border border-border bg-card p-3">
                            {dirty ? <span className="mr-auto text-xs text-muted-foreground">Unsaved changes</span> : null}
                            <Button variant="outline" disabled={save.isPending} onClick={() => setResetting(true)}>
                                Use platform defaults
                            </Button>
                            <Button disabled={save.isPending || !dirty} onClick={submit}>
                                {save.isPending ? 'Saving…' : 'Save'}
                            </Button>
                        </div>
                    )}
                    <ConfirmDialog
                        open={resetting}
                        title="Use the platform defaults?"
                        description="Your own limits and your own list of deductions taken in full are dropped."
                        confirmLabel="Use the defaults"
                        loading={save.isPending}
                        onCancel={() => setResetting(false)}
                        onConfirm={() => save.mutate({}, { onSuccess: () => setEdits({}), onSettled: () => setResetting(false) })}
                    />
                </>
            )}
        </div>
    );
}
