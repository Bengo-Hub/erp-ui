import assert from 'node:assert/strict';
import { test } from 'node:test';

import { changedFields, ownFieldsBut } from '../src/lib/inherited.ts';
import { kindLabel, kindOptions, kindsIn, MONTHLY_KINDS, papersText, placeholderHint, placeholdersOf, textKeyOf, textsIn } from '../src/lib/pay-email-kinds.ts';
import { delayText, joinDelay, settingsProblem, splitDelay, textProblem, type PayEmailSettings } from '../src/lib/pay-email-settings.ts';

const text = { subject: 'Your payslip for {{month}}', message: 'Hello {{first_name}}' };
const saved: PayEmailSettings = {
    automatic: true,
    delay_minutes: 120,
    kinds: ['payslip', 'final_payslip'],
    on_finance_approval: true,
    show_amount: false,
    sign_name: '',
    sign_role: '',
    regular: text,
    casual: text,
    intern: text,
    final_pay: text,
    consultant: text,
    casual_work: text,
    exit_papers: text
};

test('only the wording that changed is sent, whole', () => {
    const casual = { ...text, message: 'Thank you, {{first_name}}' };
    assert.deepEqual(changedFields(saved, { ...saved, casual }), { casual });
    assert.deepEqual(changedFields(saved, { ...saved, casual: { ...text } }), {});
    assert.deepEqual(changedFields(saved, { ...saved, kinds: ['payslip'], delay_minutes: 0 }), { kinds: ['payslip'], delay_minutes: 0 });
});

test('one wording goes back to the default and the other changes stay', () => {
    const record = { value: { ...saved, delay_minutes: 30 }, sources: { regular: 'tenant', casual: 'tenant', delay_minutes: 'tenant', intern: 'platform' } as const };
    assert.deepEqual(ownFieldsBut(record, 'regular'), { casual: text, delay_minutes: 30 });
    assert.deepEqual(ownFieldsBut({ ...record, sources: { regular: 'tenant' } }, 'regular'), {});
});

test('each email starts from its own wording', () => {
    assert.equal(textKeyOf('payslip', 'permanent'), 'regular');
    assert.equal(textKeyOf('payslip'), 'regular');
    assert.equal(textKeyOf('payslip', 'Casual'), 'casual');
    assert.equal(textKeyOf('payslip', 'internship'), 'intern');
    assert.equal(textKeyOf('final_payslip', 'casual'), 'final_pay');
    assert.equal(textKeyOf('exit_documents'), 'exit_papers');
    for (const t of textsIn(saved)) assert.equal(textKeyOf(t.kind, t.employment), t.key);
});

test('the kinds and texts follow what the API knows', () => {
    assert.deepEqual(kindsIn(saved), MONTHLY_KINDS);
    assert.deepEqual(textsIn(saved).map((t) => t.key), ['regular', 'casual', 'intern', 'final_pay', 'consultant', 'casual_work', 'exit_papers']);

    // The next release knows the yearly tax card, a later one something this page has never heard of.
    const newer = { ...saved, bonus_letter: text, tax_reminder: text, tax_card: text, kinds: ['payslip', 'gift_card'] };
    assert.deepEqual(kindsIn(newer), [...MONTHLY_KINDS, 'tax_card', 'tax_reminder', 'bonus_letter', 'gift_card']);
    assert.deepEqual(textsIn(newer).at(-1), { key: 'bonus_letter', label: 'Bonus letter', kind: 'bonus_letter' });
    assert.deepEqual(kindOptions(['tax_card', 'gift_card']), [
        { value: 'tax_card', label: 'Tax card (P9)' },
        { value: 'gift_card', label: 'Gift card' }
    ]);
    assert.equal(textKeyOf('gift_card', 'casual'), 'gift_card');
    assert.equal(kindLabel(''), '');
});

test('the papers are counted per kind', () => {
    const papers = (...kinds: string[]) => papersText(kinds.map((kind) => ({ kind })));
    assert.equal(papers('casual_payment', 'payslip', 'consultant_voucher', 'payslip'), '2 payslips, 1 consultant voucher, 1 payment advice');
    assert.equal(papers('gift_card', 'tax_card'), '1 P9, 1 gift card');
    assert.equal(papers(), '');
});

test('each email offers the placeholders that say something in it', () => {
    const codes = (kind: string) => placeholdersOf(kind).map((p) => p.code.slice(2, -2)).join(' ');
    assert.equal(codes('payslip'), 'first_name month company amount');
    assert.equal(codes('casual_payment'), 'first_name month company amount work');
    assert.equal(codes('exit_documents'), 'first_name month company last_day');
    assert.equal(codes('tax_card'), 'first_name company year deadline');

    assert.equal(placeholderHint(text), null);
    assert.equal(placeholderHint({ subject: '{{year}}', message: '{ {x} }' }), null);
    assert.match(placeholderHint({ ...text, message: '{{moth}} {{moth}} {{name}}' })!, /^\{\{moth\}\} and \{\{name\}\} may stay/);
});

test('a text needs both parts', () => {
    assert.equal(textProblem(text), null);
    assert.equal(textProblem({ ...text, subject: ' ' }), 'Every email needs a subject and a message.');
    assert.equal(textProblem({ subject: '', message: '' }, true), null);
    assert.match(textProblem({ ...text, subject: 'x'.repeat(201) })!, /at most 200/);
    assert.match(textProblem({ ...text, message: 'x'.repeat(5001) })!, /5,000/);
});

test('the setting names the wording that has a problem', () => {
    assert.equal(settingsProblem(saved), null);
    assert.equal(settingsProblem({ ...saved, delay_minutes: 10081 }), 'The wait after the approval can be up to 7 days.');
    assert.equal(settingsProblem({ ...saved, intern: { ...text, message: '' } }), 'Payslip of interns: Every email needs a subject and a message.');
});

test('a wait reads in the unit that fits', () => {
    assert.deepEqual(splitDelay(120), { amount: 2, unit: 'hours' });
    assert.deepEqual(splitDelay(90), { amount: 90, unit: 'minutes' });
    assert.deepEqual(splitDelay(2880), { amount: 2, unit: 'days' });
    assert.deepEqual(splitDelay(0), { amount: 0, unit: 'minutes' });
    // While somebody types the unit stays the one they chose.
    assert.deepEqual(splitDelay(60, 'minutes'), { amount: 60, unit: 'minutes' });
    assert.deepEqual(splitDelay(90, 'hours'), { amount: 1.5, unit: 'hours' });
    assert.equal(joinDelay(1.5, 'hours'), 90);
    assert.equal(joinDelay(NaN, 'days'), 0);
    assert.equal(delayText(0), 'at once');
    assert.equal(delayText(1), '1 minute');
    assert.equal(delayText(90), '1 hour 30 minutes');
    assert.equal(delayText(2880), '2 days');
});
