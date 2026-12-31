import assert from 'node:assert/strict';
import { test } from 'node:test';

import { canDeletePayRecord, leftToRecover, payRecordBody, payRecordFormOf, payRecordProblem, payRecordReason, payRecordSaved, payRecordSaving, payRecordStatusLabel, plainText } from '../src/lib/pay-records.ts';

test('the status follows the approval and whether payroll still takes it', () => {
    const label = (approved: boolean, is_active: boolean) => payRecordStatusLabel({ approved, is_active });
    assert.equal(label(false, true), 'Waiting');
    assert.equal(label(true, true), 'Scheduled');
    assert.equal(label(true, false), 'Recovered');
    assert.equal(label(false, false), 'Declined');
});

test('a note from the old text editor is shown as plain text', () => {
    assert.equal(plainText('<p>Broken <strong>glasses</strong></p><p>Table&nbsp;4 &amp; 5</p>'), 'Broken glasses Table 4 & 5');
    assert.equal(plainText('Less than <5 litres & more'), 'Less than <5 litres & more');
    assert.equal(plainText('&amp;lt;'), '&lt;');
    assert.equal(plainText(null), '');
    assert.equal(payRecordReason({ reason: '', description: '<div>School fees</div>' }), 'School fees');
});

test('a record can be deleted until payroll recovered something', () => {
    assert.equal(canDeletePayRecord({ amount_repaid: '0.00' }), true);
    assert.equal(canDeletePayRecord({ amount_repaid: '10.00' }), false);
    assert.equal(leftToRecover({ amount: '100.00', amount_repaid: '40.00' }), 60);
});

test('the form starts from the record and sends every field back', () => {
    const form = payRecordFormOf({ id: 'a', employee_id: 'e1', amount: '5000.00', date: '2026-12-05', no_of_installments: 2, reason: '<p>Rent</p>' }, '2026-12-31');
    assert.deepEqual(form, { employee_id: 'e1', amount: '5000', date: '2026-12-05', months: '2', reason: 'Rent' });
    assert.deepEqual(payRecordBody({ ...form, reason: ' ' }), { employee_id: 'e1', amount: '5000', date: '2026-12-05', reason: '', no_of_installments: 2 });
    assert.equal(payRecordProblem(form), null);
    assert.equal(payRecordProblem(form, 6000), 'The amount cannot be lower than what payroll has already recovered.');
    assert.equal(payRecordProblem({ ...form, months: '1.5' }), 'Enter in how many months payroll takes it back.');
    assert.equal(payRecordProblem(payRecordFormOf(null, '2026-12-31')), 'Choose the employee.');
});

test('the button says whether saving also approves', () => {
    assert.equal(payRecordSaving(true, false).button, 'Create and approve');
    assert.equal(payRecordSaving(true, true).button, 'Send for approval');
    assert.equal(payRecordSaving(false, false).note, '');
    assert.equal(payRecordSaved('Advance', { approved: true, is_active: true }, true), 'Advance saved and approved');
    assert.equal(payRecordSaved('Advance', { approved: false, is_active: true }, true), 'Advance saved. Somebody else has to approve it.');
    assert.equal(payRecordSaved('Advance', { approved: true, is_active: true }, false), 'Advance saved');
});
