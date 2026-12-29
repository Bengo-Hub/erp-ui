'use client';

import { Check, CircleDashed } from 'lucide-react';
import { useState } from 'react';

import { HeldAssetsCard } from '@/components/hrm/held-assets';
import { StatusBadge } from '@/components/hrm/status-badge';
import { Button, Card } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Textarea } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useAnswerClearancePoint, useMyClearancePoints, useMyExit, useResign, useWithdrawResignation } from '@/hooks/use-exits';
import { EXIT_STATUS_LABELS, type ExitDetail, type MyClearancePoint } from '@/lib/api/exits';
import { formatCurrency, formatDate, todayISO } from '@/lib/format';

/** Leaving the company, for the person who leaves, and handovers that wait for the signed-in person. */
export default function MyExitPage() {
    const { data: exit, isLoading, error, refetch } = useMyExit();
    const [resigning, setResigning] = useState(false);

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Leaving and handover" subtitle="Resign, follow your own exit, and sign off what a leaving colleague hands back to you" />
            <HandoverCard />
            <Card>
                {isLoading ? (
                    <LoadingState />
                ) : error ? (
                    <ErrorState error={error} onRetry={refetch} />
                ) : exit ? (
                    <OwnExit exit={exit} />
                ) : (
                    <EmptyState
                        title="You are not leaving"
                        description="A resignation goes to HR, who confirm your last working day. You can take it back until they do."
                        action={
                            <Button size="sm" variant="outline" onClick={() => setResigning(true)}>
                                Resign
                            </Button>
                        }
                    />
                )}
            </Card>
            {exit && <HeldAssetsCard employeeId="me" title="Company assets in your name" hint="Hand these back before your last day." hideEmpty />}
            {resigning &&<ResignDialog onClose={() => setResigning(false)} />}
        </div>
    );
}

function OwnExit({ exit }: { exit: ExitDetail }) {
    const withdraw = useWithdrawResignation();
    const [asking, setAsking] = useState(false);
    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
                <div>
                    <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                        Last working day {formatDate(exit.last_working_day)} <StatusBadge status={exit.status} labels={EXIT_STATUS_LABELS} />
                    </h3>
                    <p className="text-xs text-muted-foreground">{exit.status === 'requested' ? 'HR has not answered yet. The date may still change.' : 'Hand back what is on the list before your last day. Your certificate of service comes from HR.'}</p>
                </div>
                {exit.status === 'requested' && (
                    <Button size="sm" variant="outline" onClick={() => setAsking(true)}>
                        Withdraw
                    </Button>
                )}
            </div>
            {exit.clearance.length > 0 && (
                <ul className="divide-y divide-border">
                    {exit.clearance.map((p) => (
                        <li key={p.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                            {p.status === 'pending' ? <CircleDashed className="size-4 shrink-0 text-muted-foreground" aria-label="Open" /> : <Check className="size-4 shrink-0 text-green-600" aria-label="Done" />}
                            <span className="flex-1">
                                {p.title}
                                <span className="block text-xs text-muted-foreground">{p.responsible ? `${p.area}, ${p.responsible}` : p.area}</span>
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            {exit.final_pay && exit.final_pay.lines.length > 0 && (
                <div className="border-t border-border p-4">
                    <h4 className="mb-2 text-xs font-semibold text-muted-foreground">Final pay, next to your last salary and before tax</h4>
                    <ul className="space-y-1 text-sm">
                        {exit.final_pay.lines.map((l, i) => (
                            <li key={i} className="flex justify-between gap-4">
                                <span>{l.label}</span>
                                <span className="tabular-nums">{formatCurrency(l.deduct ? -Number(l.amount) : l.amount)}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            <ConfirmDialog
                open={asking}
                title="Withdraw your resignation?"
                description="You stay on staff as before."
                confirmLabel="Withdraw"
                cancelLabel="Keep it"
                loading={withdraw.isPending}
                onCancel={() => setAsking(false)}
                onConfirm={() => withdraw.mutate(undefined, { onSettled: () => setAsking(false) })}
            />
        </>
    );
}

function ResignDialog({ onClose }: { onClose: () => void }) {
    const resign = useResign();
    const [day, setDay] = useState('');
    const [reason, setReason] = useState('');
    return (
        <Dialog
            open
            onClose={onClose}
            title="Resign"
            description="HR and your manager are told. Your contract says how much notice you give."
            footer={
                <>
                    <Button variant="outline" size="sm" onClick={onClose} disabled={resign.isPending}>
                        Back
                    </Button>
                    <Button variant="destructive" size="sm" disabled={!day || resign.isPending} onClick={() => resign.mutate({ last_working_day: day, reason: reason.trim() }, { onSuccess: onClose })}>
                        {resign.isPending ? 'Sending' : 'Send my resignation'}
                    </Button>
                </>
            }
        >
            <div className="space-y-4">
                <Field label="Last working day" htmlFor="resign-day" required>
                    <Input id="resign-day" type="date" min={todayISO()} value={day} onChange={(e) => setDay(e.target.value)} />
                </Field>
                <Field label="Message to HR" htmlFor="resign-reason">
                    <Textarea id="resign-reason" rows={5} maxLength={4000} value={reason} onChange={(e) => setReason(e.target.value)} />
                </Field>
            </div>
        </Dialog>
    );
}

/** Things leavers hand back to the signed-in person. Hidden when there is nothing. */
function HandoverCard() {
    const { data: points } = useMyClearancePoints();
    const [chosen, setChosen] = useState<MyClearancePoint | null>(null);
    if (!points?.length) return null;
    return (
        <Card>
            <div className="border-b border-border p-4">
                <h3 className="text-sm font-bold text-foreground">Waiting for you</h3>
                <p className="text-xs text-muted-foreground">Colleagues who are leaving hand these over to you.</p>
            </div>
            <ul className="divide-y divide-border">
                {points.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                        <span>
                            <span className="font-medium">{p.title}</span>
                            <span className="block text-xs text-muted-foreground">
                                {p.employee}, last day {formatDate(p.last_working_day)}
                            </span>
                        </span>
                        <Button size="sm" variant="outline" onClick={() => setChosen(p)}>
                            Sign off
                        </Button>
                    </li>
                ))}
            </ul>
            {chosen && <SignOffDialog point={chosen} onClose={() => setChosen(null)} />}
        </Card>
    );
}

function SignOffDialog({ point, onClose }: { point: MyClearancePoint; onClose: () => void }) {
    const answer = useAnswerClearancePoint();
    const [note, setNote] = useState('');
    const save = (status: 'cleared' | 'not_needed') => answer.mutate({ pointId: point.id, status, note: note.trim() }, { onSuccess: onClose });
    return (
        <Dialog
            open
            onClose={onClose}
            title={point.title}
            description={`${point.employee}, last day ${formatDate(point.last_working_day)}`}
            footer={
                <>
                    <Button variant="outline" size="sm" disabled={answer.isPending} onClick={() => save('not_needed')}>
                        Not needed
                    </Button>
                    <Button size="sm" disabled={answer.isPending} onClick={() => save('cleared')}>
                        Done
                    </Button>
                </>
            }
        >
            <div className="space-y-4">
                <HeldAssetsCard employeeId={point.employee_id} title={`Company assets in the name of ${point.employee}`} />
                <Field label="Note for HR" htmlFor="sign-note" help="If something is missing, leave the point open and tell HR.">
                    <Textarea id="sign-note" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
                </Field>
            </div>
        </Dialog>
    );
}
