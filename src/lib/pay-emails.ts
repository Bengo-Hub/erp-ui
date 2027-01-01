/** The emails about pay: what the page shows, whom it can send to, and when it looks again. */

import type { PayEmailEntry, PayEmailHistory, PayEmailKind, PayEmailOrder, PayEmailRecipient, PayEmailRef, PayEmailResult, PayEmailStatus } from './api/pay-emails';
import type { FilterValues } from './filters.ts';
import { formatDateTime } from './format.ts';
import { clockAt } from './zone.ts';

type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'outline' | 'secondary';

export const PAY_EMAIL_KINDS: { value: PayEmailKind; label: string; one: string; many: string }[] = [
    { value: 'payslip', label: 'Payslip', one: 'payslip', many: 'payslips' },
    { value: 'final_payslip', label: 'Final payslip', one: 'final payslip', many: 'final payslips' },
    { value: 'consultant_voucher', label: 'Consultant voucher', one: 'consultant voucher', many: 'consultant vouchers' },
    { value: 'casual_payment', label: 'Casual payment', one: 'payment advice', many: 'payment advices' },
    { value: 'exit_documents', label: 'Exit documents', one: 'set of exit documents', many: 'sets of exit documents' }
];

export const PAY_EMAIL_STATUSES: { value: PayEmailStatus; label: string; variant: BadgeVariant }[] = [
    { value: 'scheduled', label: 'Scheduled', variant: 'warning' },
    { value: 'sending', label: 'Sending', variant: 'default' },
    { value: 'sent', label: 'Sent', variant: 'success' },
    { value: 'failed', label: 'Failed', variant: 'error' },
    { value: 'bounced', label: 'Bounced', variant: 'error' },
    { value: 'skipped', label: 'Not sent', variant: 'error' },
    { value: 'cancelled', label: 'Stopped', variant: 'secondary' },
    { value: 'handed_over', label: 'Handed over', variant: 'secondary' }
];

export const PAY_EMAIL_TRIGGERS = [
    { value: 'manual', label: 'By hand' },
    { value: 'automatic', label: 'Automatic' }
];

export const kindLabel = (kind: PayEmailKind) => PAY_EMAIL_KINDS.find((k) => k.value === kind)?.label ?? kind;
export const statusOf = (status: PayEmailStatus) => PAY_EMAIL_STATUSES.find((s) => s.value === status) ?? { value: status, label: status, variant: 'secondary' as const };
export const triggerLabel = (e: Pick<PayEmailEntry, 'trigger' | 'sent_by'>) => (e.trigger === 'automatic' ? 'Automatic' : e.sent_by || 'By hand');

/** Names a paper in a list and in a selection. */
export const refKey = ({ kind, id }: PayEmailRef) => `${kind}:${id}`;

/** What they get, in words: the work of a casual payment, the number of a voucher. */
export const paperNote = (r: Pick<PayEmailRecipient, 'work' | 'reference'>) => [r.reference, r.work].filter(Boolean).join(', ');

/** "9 payslips, 1 consultant voucher" */
export function papersText(papers: PayEmailRef[]): string {
    return PAY_EMAIL_KINDS.map((k) => ({ ...k, n: papers.filter((p) => p.kind === k.value).length }))
        .filter((k) => k.n)
        .map((k) => `${k.n} ${k.n === 1 ? k.one : k.many}`)
        .join(', ');
}

/** Somebody to send a paper to. Without `email` or `last_email` the page does not know them, and the API answers for it. */
export type Addressee = PayEmailRef & { name: string; email?: string; last_email?: Pick<PayEmailEntry, 'status'> };

/** Whether they already have theirs, so sending it again is asked first. One that waits just gets the new time and words. */
export const alreadyHas = (r: Pick<Addressee, 'last_email'>) => ['sending', 'sent', 'handed_over'].includes(r.last_email?.status ?? '');

/** Nothing was sent, nothing waits and nobody handed it over. */
export const isOpen = (r: Pick<Addressee, 'last_email'>) => !alreadyHas(r) && r.last_email?.status !== 'scheduled';

/** What the list of people can be narrowed to besides the usual filters. */
export const RECIPIENT_STATES = [
    { value: 'not_sent', label: 'Not sent yet' },
    { value: 'no_address', label: 'No address' },
    { value: 'not_ready', label: 'Not ready' }
];

const STATE: Record<string, (r: PayEmailRecipient) => boolean> = { not_sent: isOpen, no_address: (r) => !r.email, not_ready: (r) => !r.ready };

/** The rows the filters leave. The API gives everybody of a month at once, so this happens here. */
export function matchingRecipients(rows: PayEmailRecipient[], { search = '', kind = '', employment_type = '', state = '' }: FilterValues): PayEmailRecipient[] {
    const wanted = search.trim().toLowerCase();
    return rows.filter(
        (r) =>
            (!wanted || [r.name, r.employee_number, r.email, r.work, r.reference].some((text) => text?.toLowerCase().includes(wanted))) &&
            (!kind || r.kind === kind) &&
            // Contracts say "internship" where the staff record says "intern".
            (r.employment_type ?? '').toLowerCase().startsWith(employment_type) &&
            (!STATE[state] || STATE[state](r))
    );
}

/** The query of the history: the filters with the month of the page, which can be left out for every month. */
export const historyQuery = <P extends object>(month: string, params: P): P & { payment_period?: string } => (month ? { ...params, payment_period: month } : params);

/** The words somebody wrote for one sending. Empty takes the company's own. */
export interface OwnText {
    subject: string;
    message: string;
}

/** Who of the chosen people gets an email now, and who does not. */
export function sendingPlan<A extends Addressee>(chosen: A[], again: boolean) {
    const have = chosen.filter(alreadyHas);
    const items = again ? chosen : chosen.filter((r) => !alreadyHas(r));
    const noAddress = items.filter((r) => r.email === '');
    return { items, have, noAddress, emails: items.length - noAddress.length };
}

/** Those the API left out only because they already have theirs: they can be sent it again. */
export const leftWithTheirs = (left: PayEmailResult['left']) => left.filter((l) => /^(already sent|marked as handed over)/i.test(l.reason));

/** The request for a sending. `sendAt` is empty for now. */
export function orderOf(items: PayEmailRef[], text: OwnText, sendAt = '', again = false): PayEmailOrder {
    return {
        items: items.map(({ kind, id }) => ({ kind, id })),
        ...(text.subject.trim() && { subject: text.subject.trim() }),
        ...(text.message.trim() && { message: text.message.trim() }),
        ...(sendAt && { send_at: sendAt }),
        ...(again && { again })
    };
}

const count = (n: number, one: string, many: string) => (n === 1 ? `One ${one}` : `${n} ${many}`);

/** "12 emails are on their way". `when` is filled in for a later time, such as "on 2 Jan 2027, 09:00". */
export function resultText(result: Pick<PayEmailResult, 'scheduled'>, when = ''): string {
    if (!result.scheduled) return 'No email goes out';
    return when ? `${count(result.scheduled, 'email goes', 'emails go')} out ${when}` : `${count(result.scheduled, 'email is on its', 'emails are on their')} way`;
}

export const leftText = (n: number) => `${count(n, 'person was', 'people were')} left out`;
export const releasedText = (n: number) => (n ? resultText({ scheduled: n }) : 'Nothing is waiting any more');
export const handedOverText = (n: number) => (n ? `${count(n, 'paper is', 'papers are')} marked as handed over` : 'They already have theirs');

/** "at 18:40" today, "on 2 Jan 2027, 09:00" on another day. */
export function whenText(moment: string | number, now: number, zone: string): string {
    const clock = clockAt(moment, zone);
    return clock.slice(0, 10) === clockAt(now, zone).slice(0, 10) ? `at ${clock.slice(11)}` : `on ${formatDateTime(moment, zone)}`;
}

/** Where the emails of a month stand: how many of each status, and the ones that wait for their time. */
export interface PayEmailSummary {
    counts: PayEmailHistory['counts'];
    waiting: PayEmailEntry[];
}

const dueTimes = (waiting: PayEmailEntry[]) => waiting.map((e) => Date.parse(e.scheduled_at)).sort((a, b) => a - b);

/** What waits, in a sentence, or nothing. */
export function waitingText({ counts, waiting }: PayEmailSummary, { now, zone, onFinanceApproval }: { now: number; zone: string; onFinanceApproval: boolean }): string {
    const total = Math.max(counts.scheduled ?? 0, waiting.length);
    if (!waiting.length) return '';
    const [first, ...later] = dueTimes(waiting);
    if (first <= now) return total === 1 ? 'One email is about to go out.' : `${total} emails are waiting, and the first are about to go out.`;
    // Finance only releases the payslips that were scheduled by themselves.
    const sooner = onFinanceApproval && waiting.some((e) => e.trigger === 'automatic' && ['payslip', 'final_payslip'].includes(e.kind)) ? ', or as soon as finance approves the payout' : '';
    const when = whenText(first, now, zone);
    if (later.every((at) => clockAt(at, zone) === clockAt(first, zone))) return `${count(total, 'email goes', 'emails go')} out ${when}${sooner}.`;
    return `${total} emails are waiting. The first goes out ${when}${sooner}.`;
}

export const REFRESH_MS = 15_000;
const A_DAY = 24 * 3600 * 1000;

/**
 * When the page looks again by itself: every 15 seconds while an email is being sent or is due, once at
 * the time the next one is due, and not at all when nothing happens in the coming day.
 */
export function refreshIn(summary: PayEmailSummary | undefined, now: number): number | false {
    if (!summary) return false;
    if (summary.counts.sending) return REFRESH_MS;
    if (!summary.waiting.length) return false;
    const next = dueTimes(summary.waiting)[0] - now;
    return next <= 0 ? REFRESH_MS : next < A_DAY ? Math.max(next, 1000) : false;
}
