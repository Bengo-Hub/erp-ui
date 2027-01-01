'use client';

import { CheckCircle2, Info } from 'lucide-react';
import { useId, useState } from 'react';

import { Button } from '@/components/ui/base';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/form';
import { useSendPayEmails } from '@/hooks/use-pay-emails';
import { useCompanyZone } from '@/hooks/use-settings';
import { type PayEmailOrder, type PayEmailRef, type PayEmailResult } from '@/lib/api/pay-emails';
import { type EmailWording, kindLabel, papersText } from '@/lib/pay-email-kinds';
import { type Addressee, leftText, leftWithTheirs, orderOf, refKey, resultText, sendingPlan, whenText } from '@/lib/pay-emails';
import { clockAt, momentOf } from '@/lib/zone';

const A_DAY = 24 * 3600 * 1000;
/** The API takes a time up to three months ahead, and three months have at least 89 days. */
const LAST_DAY = 89;
const NO_TEXT: EmailWording = { subject: '', message: '' };
/** More names than this are counted, not listed. */
const SHOWN_NAMES = 6;

function namesOf(people: { name: string }[]): string {
    const names = [...new Set(people.map((p) => p.name))];
    return names.length > SHOWN_NAMES ? `${names.slice(0, SHOWN_NAMES).join(', ')} and ${names.length - SHOWN_NAMES} more` : names.join(', ');
}

/**
 * Sends papers by email, now or at a chosen time. It asks before somebody gets theirs a second time, and
 * says afterwards how many emails go out and who was left out and why. `onClose` learns whether
 * anything was sent. `sender` is for papers that have an address of their own in the API.
 */
export function SendPayEmailsDialog({
    chosen,
    text = NO_TEXT,
    later = false,
    sender,
    onClose
}: {
    chosen: Addressee[];
    text?: EmailWording;
    later?: boolean;
    sender?: (order: PayEmailOrder) => Promise<PayEmailResult>;
    onClose: (sent: boolean) => void;
}) {
    const id = useId();
    const zone = useCompanyZone();
    const send = useSendPayEmails(sender);
    const [opened] = useState(() => Date.now());
    const [again, setAgain] = useState(false);
    const [clock, setClock] = useState(() => `${clockAt(opened + A_DAY, zone).slice(0, 10)}T08:00`);
    const [result, setResult] = useState<PayEmailResult | null>(null);

    const plan = sendingPlan(chosen, again);
    const earliest = clockAt(opened, zone);
    const latest = clockAt(opened + LAST_DAY * A_DAY, zone);
    const timeProblem = !later ? '' : !clock ? 'Choose a date and a time.' : clock <= earliest ? 'Choose a time that is still to come.' : clock > latest ? 'Choose a time in the next three months.' : '';
    const sendAt = later && !timeProblem ? momentOf(clock, zone) : '';
    const when = sendAt && whenText(sendAt, opened, zone);

    const go = (items: PayEmailRef[], repeat: boolean) => send.mutate(orderOf(items, text, sendAt, repeat), { onSuccess: (answer) => setResult(answer) });
    const close = () => onClose(!!result);

    if (result) {
        const repeatable = leftWithTheirs(result.left);
        return (
            <Dialog
                open
                onClose={close}
                title={resultText(result, when)}
                footer={
                    <>
                        {repeatable.length > 0 && (
                            <Button size="sm" variant="outline" disabled={send.isPending} onClick={() => go(repeatable, true)}>
                                {send.isPending ? 'Sending…' : `Send again to ${repeatable.length === 1 ? 'the one who has' : `the ${repeatable.length} who have`} theirs`}
                            </Button>
                        )}
                        {/* A new button with the focus: the one that had it is gone. */}
                        <Button key="close" size="sm" autoFocus onClick={close}>
                            Close
                        </Button>
                    </>
                }
            >
                <div className="space-y-3 text-sm">
                    {result.scheduled > 0 && (
                        <p className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600" aria-hidden /> The History tab of Email Pay Slips shows what becomes of every email.
                        </p>
                    )}
                    {result.left.length > 0 && (
                        <>
                            <p className="font-semibold">{leftText(result.left.length)}</p>
                            <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-lg border border-border">
                                {result.left.map((l) => (
                                    <li key={refKey(l)} className="px-3 py-2">
                                        <span className="font-medium">{l.name || 'Nobody found'}</span>
                                        <span className="text-muted-foreground"> ({kindLabel(l.kind)})</span>
                                        <span className="block text-xs text-muted-foreground">{l.reason}</span>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </div>
            </Dialog>
        );
    }

    return (
        <Dialog
            open
            onClose={close}
            title={later ? 'Schedule the emails' : 'Send the emails now?'}
            footer={
                <>
                    <Button size="sm" variant="outline" disabled={send.isPending} onClick={close}>
                        Cancel
                    </Button>
                    <Button size="sm" disabled={!plan.emails || !!timeProblem || send.isPending} onClick={() => go(plan.items, again)}>
                        {send.isPending ? 'Working…' : later ? 'Schedule' : 'Send now'}
                    </Button>
                </>
            }
        >
            <div className="space-y-4 text-sm">
                <p>
                    {plan.emails ? (
                        <>
                            <span className="font-semibold">{papersText(plan.items.filter((i) => i.email !== ''))}</span> {plan.emails === 1 ? 'goes' : 'go'} out with {text.subject.trim() || text.message.trim() ? 'the text you wrote' : 'the wording of the company'}.
                        </>
                    ) : (
                        'Nobody gets an email yet.'
                    )}
                </p>
                {later && (
                    <Field label="Date and time" htmlFor={`${id}-time`} error={timeProblem || undefined} help={`On the clock of the company (${zone}).`}>
                        <Input id={`${id}-time`} type="datetime-local" value={clock} min={earliest} max={latest} onChange={(e) => setClock(e.target.value)} />
                    </Field>
                )}
                {plan.have.length > 0 && (
                    <label htmlFor={`${id}-again`} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border px-3 py-2.5">
                        <input id={`${id}-again`} type="checkbox" className="mt-0.5 size-4 accent-primary" checked={again} onChange={(e) => setAgain(e.target.checked)} />
                        <span>
                            <span className="font-medium">{plan.have.length === 1 ? 'Send it again to the one who already has it' : `Send it again to the ${plan.have.length} who already have theirs`}</span>
                            <span className="block text-xs text-muted-foreground">{namesOf(plan.have)}</span>
                        </span>
                    </label>
                )}
                {plan.noAddress.length > 0 && (
                    <p className="flex items-start gap-2 text-muted-foreground">
                        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                        <span>No email address, so nothing goes to {namesOf(plan.noAddress)}.</span>
                    </p>
                )}
            </div>
        </Dialog>
    );
}
