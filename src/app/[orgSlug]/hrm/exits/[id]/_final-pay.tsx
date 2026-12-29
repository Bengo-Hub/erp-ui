'use client';

import { Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';

import { PaySummaryTable } from '@/components/hrm/pay-summary-table';
import { Button, Card } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { IconButton } from '@/components/ui/tooltip';
import { useExitStep, useFinalPayPreview, useFinalPayProposal } from '@/hooks/use-exits';
import { LINE_TAX, type ExitDetail, type FinalPayInput, type FinalPayLine, type FinalPayProposal, type FinalPayStatement, type LineTax } from '@/lib/api/exits';
import { formatCurrency, formatDate, formatMonth, formatNumber } from '@/lib/format';

const total = (lines: FinalPayLine[]) => lines.reduce((sum, l) => sum + (l.deduct ? -1 : 1) * (Number(l.amount) || 0), 0);
const taxLabel = (tax?: string) => LINE_TAX.find((t) => t.value === tax)?.label ?? '';

/** The last pay: what erp-api works out, HR's changes to it, the payslip it leads to, and the release to payroll. */
export function FinalPayTab({ exit, canManage }: { exit: ExitDetail; canManage: boolean }) {
    const confirmed = exit.final_pay_state !== 'not_confirmed';
    const proposal = useFinalPayProposal(exit.id, canManage && !confirmed && (exit.status === 'open' || exit.status === 'closed'));

    if (exit.status === 'requested') return <EmptyState title="Not yet" description="Accept the resignation first, then the final pay is worked out here." />;
    if (confirmed && exit.final_pay) return <Confirmed exit={exit} statement={exit.final_pay} canManage={canManage} />;
    if (!canManage || exit.status === 'cancelled') return <EmptyState title="No final pay" description="Nothing was confirmed for this exit." />;
    if (proposal.error) return <ErrorState error={proposal.error} onRetry={proposal.refetch} />;
    if (!proposal.data) return <LoadingState label="Working out the final pay" />;
    return <Editor key={`${exit.last_working_day}-${exit.kind}-${exit.notice_date ?? ''}`} exit={exit} proposal={proposal.data} />;
}

function Confirmed({ exit, statement, canManage }: { exit: ExitDetail; statement: FinalPayStatement; canManage: boolean }) {
    const { orgSlug } = useParams<{ orgSlug: string }>();
    const step = useExitStep(exit.id);
    const [asking, setAsking] = useState(false);
    return (
        <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
                <div>
                    <h3 className="text-sm font-bold text-foreground">Final pay</h3>
                    <p className="text-xs text-muted-foreground">
                        Confirmed {formatDate(statement.confirmed_at)}. {exit.final_pay_state === 'on_payslip' ? 'It is on the last payslip.' : 'The next payroll run of the last month puts it on the payslip.'}
                    </p>
                </div>
                <div className="flex gap-2">
                    {exit.final_payslip_id && (
                        <Link href={`/${orgSlug}/payroll/payslips/${exit.final_payslip_id}`} className="inline-flex items-center rounded-lg border border-input px-3 py-1.5 text-xs font-medium hover:bg-accent">
                            Open the payslip
                        </Link>
                    )}
                    {canManage && (
                        <Button size="sm" variant="outline" onClick={() => setAsking(true)}>
                            Change it
                        </Button>
                    )}
                </div>
            </div>
            {statement.lines.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">Nothing extra is paid. Payroll recovers what the person still owes from the last payslip.</p>
            ) : (
                <ul className="divide-y divide-border">
                    {statement.lines.map((l, i) => (
                        <li key={i} className="flex items-start justify-between gap-4 p-4 text-sm">
                            <div>
                                <p className="font-medium">{l.label}</p>
                                <p className="text-xs text-muted-foreground">{[l.note, l.deduct ? '' : taxLabel(l.tax)].filter(Boolean).join('. ')}</p>
                            </div>
                            <span className={l.deduct ? 'text-destructive' : undefined}>{formatCurrency(l.deduct ? -Number(l.amount) : l.amount)}</span>
                        </li>
                    ))}
                </ul>
            )}
            <div className="flex flex-wrap justify-end gap-6 border-t border-border p-4 text-sm">
                {Number(statement.lump_sum_tax) > 0 && (
                    <span title={statement.lump_sum_tax_note}>
                        PAYE on the lump sum <strong>{formatCurrency(statement.lump_sum_tax)}</strong>
                    </span>
                )}
                <span>
                    Total before tax <strong>{formatCurrency(total(statement.lines))}</strong>
                </span>
            </div>
            <ConfirmDialog
                open={asking}
                title="Take the final pay back from payroll?"
                description="A draft payslip that carries it is removed and the next payroll run writes it again. Once the payslip is posted for payment, only a payroll reversal can change it."
                confirmLabel="Take it back"
                loading={step.isPending}
                onCancel={() => setAsking(false)}
                onConfirm={() => step.mutate({ do: 'reopen-pay' }, { onSettled: () => setAsking(false) })}
            />
        </Card>
    );
}

function Facts({ proposal }: { proposal: FinalPayProposal }) {
    const facts: [string, string][] = [
        ['Monthly salary', formatCurrency(proposal.monthly_salary)],
        ['Joined', proposal.date_joined ? formatDate(proposal.date_joined) : 'Not set'],
        ['Completed years', String(proposal.completed_years)],
        ['Notice', `${proposal.notice_served} of ${proposal.notice_days} days served`],
        ['Unused leave', `${formatNumber(proposal.unused_leave)} days`],
        ['Pension', proposal.pension_covered ? 'NSSF or a scheme' : 'None']
    ];
    return (
        <Card>
            <dl className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 lg:grid-cols-6">
                {facts.map(([label, value]) => (
                    <div key={label}>
                        <dt className="text-xs text-muted-foreground">{label}</dt>
                        <dd className="text-sm font-semibold">{value}</dd>
                    </div>
                ))}
            </dl>
            {!!proposal.leave?.length && (
                <ul className="space-y-1 border-t border-border p-4 text-xs text-muted-foreground">
                    {proposal.leave.map((l) => (
                        <li key={l.category_id}>
                            <span className="font-medium text-foreground">{l.category}</span>: {formatNumber(l.brought_forward)} brought forward, {formatNumber(l.earned)} earned, {formatNumber(l.taken)} taken, {formatNumber(l.unused)} left
                        </li>
                    ))}
                </ul>
            )}
            {!!proposal.warnings?.length && (
                <ul className="space-y-1 border-t border-border bg-yellow-500/5 p-4 text-sm">
                    {proposal.warnings.map((w) => (
                        <li key={w}>{w}</li>
                    ))}
                </ul>
            )}
        </Card>
    );
}

function Editor({ exit, proposal }: { exit: ExitDetail; proposal: FinalPayProposal }) {
    const step = useExitStep(exit.id);
    const preview = useFinalPayPreview(exit.id);
    // A final pay taken back from payroll keeps HR's lines; otherwise start from the proposal.
    const [lines, setLines] = useState<FinalPayLine[]>(() => exit.final_pay?.lines ?? proposal.lines.filter((l) => !l.optional));
    const [ownTax, setOwnTax] = useState('');
    const [confirming, setConfirming] = useState(false);

    const change = (i: number, patch: Partial<FinalPayLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
    const suggestions = proposal.lines.filter((l) => !lines.some((x) => x.code === l.code));
    const valid = lines.every((l) => l.label.trim() && Number(l.amount) > 0);
    const input: FinalPayInput = { lines: lines.map((l) => ({ ...l, label: l.label.trim(), amount: String(l.amount) })), lump_sum_tax: ownTax.trim() || null };
    const month = formatMonth(proposal.month);

    return (
        <div className="space-y-4">
            <Facts proposal={proposal} />
            <Card>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
                    <div className="max-w-3xl">
                        <h3 className="text-sm font-bold text-foreground">Final pay on the {month} payslip</h3>
                        <p className="text-xs text-muted-foreground">
                            Salary up to the last working day comes by itself. Check the lines below, then release them to payroll. Only a confirmed final pay makes payroll take everything still owed (loans, advances, charges) from the last payslip, so confirm it even when there is no line.
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => setLines((ls) => [...ls, { code: '', label: '', amount: '', tax: 'month' }])}>
                            <Plus className="mr-1.5 size-4" /> Add a payment
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setLines((ls) => [...ls, { code: '', label: '', amount: '', deduct: true }])}>
                            <Plus className="mr-1.5 size-4" /> Add a deduction
                        </Button>
                    </div>
                </div>
                {lines.length === 0 && <p className="p-4 text-sm text-muted-foreground">No line yet: only the salary of the month is paid.</p>}
                <ul className="divide-y divide-border">
                    {lines.map((l, i) => (
                        <li key={i} className="grid gap-3 p-4 sm:grid-cols-[1fr_10rem_16rem_2.5rem] sm:items-start">
                            <div>
                                <Input aria-label="Name on the payslip" placeholder={l.deduct ? 'What is taken off' : 'What is paid'} maxLength={120} value={l.label} onChange={(e) => change(i, { label: e.target.value })} />
                                {l.note && <p className="mt-1 text-xs text-muted-foreground">{l.note}</p>}
                            </div>
                            <Input aria-label="Amount" type="number" min={0} step="0.01" value={l.amount} onChange={(e) => change(i, { amount: e.target.value })} />
                            {l.deduct ? (
                                <span className="py-2 text-sm text-destructive">Taken off</span>
                            ) : (
                                <Select aria-label="How it is taxed" value={l.tax || 'month'} onChange={(e) => change(i, { tax: e.target.value as LineTax })}>
                                    {LINE_TAX.map((t) => (
                                        <option key={t.value} value={t.value}>
                                            {t.label}
                                        </option>
                                    ))}
                                </Select>
                            )}
                            <IconButton label="Remove" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>
                                <Trash2 className="size-4 text-destructive" />
                            </IconButton>
                        </li>
                    ))}
                </ul>
                {suggestions.length > 0 && (
                    <div className="space-y-2 border-t border-border p-4">
                        <p className="text-xs font-semibold text-muted-foreground">Not added</p>
                        {suggestions.map((l) => (
                            <div key={l.code} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                <span>
                                    {l.label}, {l.deduct ? 'take off' : 'pay'} {formatCurrency(l.amount)} {l.note && <span className="text-xs text-muted-foreground">({l.note})</span>}
                                </span>
                                <Button size="sm" variant="ghost" onClick={() => setLines((ls) => [...ls, l])}>
                                    <Plus className="mr-1.5 size-4" /> Add
                                </Button>
                            </div>
                        ))}
                    </div>
                )}
                <div className="flex flex-wrap items-end justify-between gap-4 border-t border-border p-4">
                    <Field
                        label="PAYE on severance, service and notice pay"
                        htmlFor="lump-tax"
                        className="max-w-md"
                        help="Leave empty to use the figure worked out by KRA's rule for lump sums. Type an amount when KRA gave you a different one."
                    >
                        <Input id="lump-tax" type="number" min={0} step="0.01" placeholder="Worked out" value={ownTax} onChange={(e) => setOwnTax(e.target.value)} />
                    </Field>
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="text-sm">
                            Total before tax <strong>{formatCurrency(total(lines))}</strong>
                        </span>
                        <Button size="sm" variant="outline" disabled={!valid || preview.isPending} onClick={() => preview.mutate(input)}>
                            {preview.isPending ? 'Working it out' : 'Show the last payslip'}
                        </Button>
                        <Button size="sm" disabled={!valid || step.isPending} onClick={() => setConfirming(true)}>
                            Confirm final pay
                        </Button>
                    </div>
                </div>
            </Card>

            <Dialog open={!!preview.data} onClose={preview.reset} title={`Last payslip, ${formatMonth(preview.data?.month)}`} description="Worked out now. Nothing is saved." maxWidth="max-w-4xl">
                {preview.data?.payslip ? <PaySummaryTable data={preview.data.payslip} /> : <p className="text-sm text-muted-foreground">Payroll cannot work out this month yet.</p>}
                {Number(preview.data?.lump_sum_tax) > 0 && (
                    <p className="mt-3 text-xs text-muted-foreground">
                        PAYE on the lump sum {formatCurrency(preview.data?.lump_sum_tax)}. {preview.data?.lump_sum_tax_note}
                    </p>
                )}
            </Dialog>
            <ConfirmDialog
                open={confirming}
                title="Release the final pay to payroll?"
                description={`It goes on the ${month} payslip of ${exit.employee.name}, together with everything they still owe. You can take it back until that payslip is posted for payment.`}
                confirmLabel="Confirm final pay"
                loading={step.isPending}
                onCancel={() => setConfirming(false)}
                onConfirm={() => step.mutate({ do: 'confirm-pay', input }, { onSettled: () => setConfirming(false) })}
            />
        </div>
    );
}
