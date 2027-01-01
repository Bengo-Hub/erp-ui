import assert from 'node:assert/strict';
import { test } from 'node:test';

import { changedFields, ownFieldsBut } from '../src/lib/inherited.ts';
import { delayText, joinDelay, settingsProblem, splitDelay, textProblem, unknownPlaceholders, WORDINGS, wordingFor, type PayEmailSettings } from '../src/lib/pay-email-settings.ts';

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
    assert.equal(wordingFor('payslip', 'permanent'), 'regular');
    assert.equal(wordingFor('payslip'), 'regular');
    assert.equal(wordingFor('payslip', 'Casual'), 'casual');
    assert.equal(wordingFor('payslip', 'internship'), 'intern');
    assert.equal(wordingFor('final_payslip', 'casual'), 'final_pay');
    assert.equal(wordingFor('exit_documents'), 'exit_papers');
    for (const w of WORDINGS) assert.equal(wordingFor(w.kind, w.employment), w.key);
});

test('a text needs both parts and known placeholders', () => {
    assert.equal(textProblem(text), null);
    assert.equal(textProblem({ ...text, subject: ' ' }), 'Every email needs a subject and a message.');
    assert.equal(textProblem({ subject: '', message: '' }, true), null);
    assert.match(textProblem({ ...text, subject: 'x'.repeat(201) })!, /at most 200/);
    assert.match(textProblem({ ...text, message: 'x'.repeat(5001) })!, /5,000/);
    assert.deepEqual(unknownPlaceholders('{{month}} {{moth}} {{moth}} { {x} }'), ['{{moth}}']);
    assert.equal(textProblem({ ...text, message: '{{name}}' }), 'Nothing takes the place of {{name}}. Choose one from the list.');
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
    assert.equal(joinDelay(1.5, 'hours'), 90);
    assert.equal(joinDelay(NaN, 'days'), 0);
    assert.equal(delayText(0), 'at once');
    assert.equal(delayText(1), '1 minute');
    assert.equal(delayText(90), '1 hour 30 minutes');
    assert.equal(delayText(2880), '2 days');
});
