import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { PayEmailEntry, PayEmailRecipient, PayEmailStatus } from '../src/lib/api/pay-emails.ts';
import { alreadyHas, handedOverText, historyQuery, isOpen, lastEmailOf, leftText, leftWithTheirs, matchingRecipients, orderOf, paperNote, refKey, refreshIn, REFRESH_MS, releasedText, resultText, sendingPlan, statusOf, triggerLabel, waitingText, whenText } from '../src/lib/pay-emails.ts';
import { clockAt, momentOf, zoneOf } from '../src/lib/zone.ts';

const NAIROBI = 'Africa/Nairobi';
const NOW = Date.parse('2026-12-31T12:00:00Z'); // 15:00 in Nairobi

const mail = (status: PayEmailStatus, more: Partial<PayEmailEntry> = {}): PayEmailEntry => ({
    id: 'm1',
    kind: 'payslip',
    object_id: 'p1',
    payment_period: '2026-12',
    name: 'Wanjiru K',
    email: 'w@example.com',
    subject: '',
    status,
    trigger: 'automatic',
    scheduled_at: '2026-12-31T15:40:00Z',
    created_at: '2026-12-31T13:40:00Z',
    updated_at: '2026-12-31T13:40:00Z',
    can_cancel: status === 'scheduled',
    can_resend: status !== 'scheduled' && status !== 'sending',
    ...more
});

const person = (id: string, more: Partial<PayEmailRecipient> = {}): PayEmailRecipient => ({ kind: 'payslip', id, name: 'Wanjiru K', email: 'w@example.com', employment_type: 'permanent', amount: '100', currency: 'KES', ready: true, ...more });

const rows = [
    person('1', { employee_number: 'S/001', last_email: mail('sent') }),
    person('2', { name: 'Achieng O', email: '', employment_type: 'casual' }),
    person('3', { kind: 'casual_payment', name: 'Otieno P', work: 'Painting the store', employment_type: undefined, last_email: mail('failed', { reason: 'Mailbox full' }) }),
    person('4', { kind: 'consultant_voucher', name: 'Njeri M', reference: 'CV-7', employment_type: 'consultant', ready: false, not_ready: 'The voucher is not approved yet', last_email: undefined }),
    person('5', { name: 'Kamau N', last_email: mail('scheduled') }),
    person('6', { name: 'Atieno A', last_email: mail('handed_over') })
];
const ids = (list: PayEmailRecipient[]) => list.map((r) => r.id).join('');

test('the filters of the people work together', () => {
    assert.equal(ids(matchingRecipients(rows, {})), '123456');
    assert.equal(ids(matchingRecipients(rows, { search: ' painting ' })), '3');
    assert.equal(ids(matchingRecipients(rows, { search: 's/001' })), '1');
    assert.equal(ids(matchingRecipients(rows, { search: 'cv-7' })), '4');
    assert.equal(ids(matchingRecipients(rows, { kind: 'payslip', employment_type: 'casual' })), '2');
    assert.equal(matchingRecipients([person('7', { employment_type: 'Internship' })], { employment_type: 'intern' }).length, 1);
    assert.equal(ids(matchingRecipients(rows, { state: 'not_sent' })), '234');
    assert.equal(ids(matchingRecipients(rows, { state: 'no_address' })), '2');
    assert.equal(ids(matchingRecipients(rows, { state: 'not_ready' })), '4');
    assert.equal(ids(matchingRecipients(rows, { state: 'made up' })), '123456');
});

test('the history can show one month or all of them', () => {
    assert.deepEqual(historyQuery('2026-12', { status: 'failed', page: 2 }), { status: 'failed', page: 2, payment_period: '2026-12' });
    assert.deepEqual(historyQuery('', { status: 'failed' }), { status: 'failed' });
});

test('who already has theirs is asked about first', () => {
    assert.deepEqual(rows.map(alreadyHas), [true, false, false, false, false, true]);
    assert.deepEqual(rows.map(isOpen), [false, true, true, true, false, false]);

    const chosen = [rows[0], rows[1], rows[2], rows[4]];
    const first = sendingPlan(chosen, false);
    assert.deepEqual([ids(first.items), ids(first.have), ids(first.noAddress), first.emails], ['235', '1', '2', 2]);
    const again = sendingPlan(chosen, true);
    assert.deepEqual([ids(again.items), ids(again.have), again.emails], ['1235', '1', 3]);
    // A page that does not know the address leaves it to the API.
    assert.equal(sendingPlan([{ kind: 'consultant_voucher', id: 'v1', name: 'Njeri M' }], false).emails, 1);

    const left = (reason: string) => ({ kind: 'payslip' as const, id: reason, name: 'Wanjiru K', reason });
    assert.deepEqual(leftWithTheirs([left('Already sent'), left('No email address on record'), left('Marked as handed over')]).map((l) => l.id), ['Already sent', 'Marked as handed over']);
});

test('a sending names the papers only, and leaves out what was not written', () => {
    assert.deepEqual(orderOf([rows[0]], { subject: ' ', message: '' }), { items: [{ kind: 'payslip', id: '1' }] });
    assert.deepEqual(orderOf([rows[0]], { subject: ' Hello ', message: 'Text' }, '2027-01-02T06:00:00.000Z', true), {
        items: [{ kind: 'payslip', id: '1' }],
        subject: 'Hello',
        message: 'Text',
        send_at: '2027-01-02T06:00:00.000Z',
        again: true
    });
    assert.equal(refKey(rows[2]), 'casual_payment:3');
});

test('what came of it is said in a sentence', () => {
    assert.equal(resultText({ scheduled: 1 }), 'One email is on its way');
    assert.equal(resultText({ scheduled: 12 }), '12 emails are on their way');
    assert.equal(resultText({ scheduled: 0 }), 'No email goes out');
    assert.equal(resultText({ scheduled: 2 }, 'at 18:40'), '2 emails go out at 18:40');
    assert.equal(leftText(1), 'One person was left out');
    assert.equal(leftText(3), '3 people were left out');
    assert.equal(releasedText(0), 'Nothing is waiting any more');
    assert.equal(handedOverText(2), '2 papers are marked as handed over');
    assert.equal(handedOverText(0), 'They already have theirs');
});

test('a row names the paper, the status and the sender', () => {
    assert.equal(paperNote({ reference: 'CV-7' }), 'CV-7');
    assert.equal(paperNote({}), '');
    assert.equal(statusOf('skipped').label, 'Not sent');
    assert.equal(statusOf('held_back' as PayEmailStatus).label, 'Held back');
    assert.equal(triggerLabel(mail('sent')), 'Automatic');
    assert.equal(triggerLabel(mail('sent', { trigger: 'manual', sent_by: 'Njeri M' })), 'Njeri M');
    assert.equal(triggerLabel(mail('sent', { trigger: 'manual' })), 'By hand');
});

test('a paper says where its email stands, and why', () => {
    const about = (id: string) => lastEmailOf(rows.find((r) => r.id === id)!, NAIROBI);
    assert.equal(about('2').label, 'Not sent yet');
    assert.deepEqual([about('4').label, about('4').reason], ['Not ready', 'The voucher is not approved yet']);
    assert.deepEqual([about('3').label, about('3').variant, about('3').reason], ['Failed', 'error', 'Mailbox full']);
    assert.match(about('5').time, /^Goes out 31 Dec 2026, 18:40$/);
    const sent = person('7', { last_email: mail('sent', { sent_at: '2026-12-31T06:00:00Z' }) });
    assert.match(lastEmailOf(sent, NAIROBI).time, /^31 Dec 2026, 09:00$/);
    // Sent once, and the payroll was taken back since.
    assert.equal(lastEmailOf({ ...sent, ready: false, not_ready: 'Not approved' }, NAIROBI).reason, 'Not approved');
});

test('the notice says how many wait and when they go', () => {
    const about = { now: NOW, zone: NAIROBI, onFinanceApproval: true };
    const waiting = [mail('scheduled'), mail('scheduled', { id: 'm2' })];
    assert.equal(waitingText({ counts: { scheduled: 2 }, waiting }, about), '2 emails go out at 18:40, or as soon as finance approves the payout.');
    assert.equal(waitingText({ counts: { scheduled: 1 }, waiting: [waiting[0]] }, { ...about, onFinanceApproval: false }), 'One email goes out at 18:40.');
    // Finance releases no vouchers, and nothing that somebody scheduled.
    assert.equal(waitingText({ counts: { scheduled: 1 }, waiting: [mail('scheduled', { trigger: 'manual' })] }, about), 'One email goes out at 18:40.');
    const late = mail('scheduled', { id: 'm3', scheduled_at: '2027-01-02T06:00:00Z', trigger: 'manual' });
    assert.equal(waitingText({ counts: { scheduled: 700 }, waiting: [late, waiting[0]] }, { ...about, onFinanceApproval: false }), '700 emails are waiting. The first goes out at 18:40.');
    assert.equal(waitingText({ counts: { scheduled: 1 }, waiting: [mail('scheduled', { scheduled_at: '2026-12-31T11:59:00Z' })] }, about), 'One email is about to go out.');
    assert.equal(waitingText({ counts: { sent: 4 }, waiting: [] }, about), '');
    assert.match(whenText('2027-01-02T06:00:00Z', NOW, NAIROBI), /^on 2 Jan 2027, 09:00$/);
});

test('the page looks again only while something happens', () => {
    const at = (scheduled_at: string) => ({ counts: { scheduled: 1 }, waiting: [mail('scheduled', { scheduled_at })] });
    assert.equal(refreshIn(undefined, NOW), false);
    assert.equal(refreshIn({ counts: { sent: 9, failed: 1 }, waiting: [] }, NOW), false);
    assert.equal(refreshIn({ counts: { sending: 1 }, waiting: [] }, NOW), REFRESH_MS);
    assert.equal(refreshIn(at('2026-12-31T11:59:00Z'), NOW), REFRESH_MS);
    assert.equal(refreshIn(at('2026-12-31T12:10:00Z'), NOW), 600_000);
    assert.equal(refreshIn(at('2027-01-05T12:00:00Z'), NOW), false);
});

test('times follow the clock of the company', () => {
    assert.equal(clockAt('2026-12-31T21:30:00Z', NAIROBI), '2027-01-01T00:30');
    assert.equal(momentOf('2027-01-01T00:30', NAIROBI), '2026-12-31T21:30:00.000Z');
    // London is an hour ahead in summer.
    assert.equal(momentOf('2027-07-01T09:00', 'Europe/London'), '2027-07-01T08:00:00.000Z');
    assert.equal(momentOf('2027-03-28T03:00', 'Europe/London'), '2027-03-28T02:00:00.000Z');
    assert.equal(zoneOf('Mars/Base'), NAIROBI);
    assert.equal(zoneOf(''), NAIROBI);
    assert.equal(zoneOf('Africa/Kampala'), 'Africa/Kampala');
});
