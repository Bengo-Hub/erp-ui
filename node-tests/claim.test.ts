import assert from 'node:assert/strict';
import { test } from 'node:test';

import { canApproveClaim, canChangeClaim, claimBody, claimFormOf, claimPayment, claimProblem, claimSource, claimStatusLabel, claimTotal } from '../src/lib/claim.ts';

const TODAY = '2026-12-31';

test('a new claim starts as a reimbursement of today', () => {
    const form = claimFormOf(null, TODAY);
    assert.equal(form.claim_type, 'reimbursement');
    assert.equal(form.date, TODAY);
    assert.equal(claimProblem(form), 'Choose the employee.');
});

test('the form starts from the saved claim', () => {
    const form = claimFormOf({ id: '1', employee_id: 'e1', claim_type: 'mileage', category: 'mileage', amount: '1500.00', date: '2026-12-03', taxable: true, description: '<p>Site visit</p>' }, TODAY);
    assert.deepEqual(form, { employee_id: 'e1', claim_type: 'mileage', category: '', date: '2026-12-03', project_id: '', cost_center_id: '', taxable: true, description: 'Site visit', days: '', rate: '' });
    // The lines of a saved claim make its amount, and the employee and type stay.
    assert.deepEqual(claimBody(form, false), { category: 'mileage', date: '2026-12-03', project_id: undefined, cost_center_id: undefined, taxable: true, description: 'Site visit' });
    assert.equal(claimTotal(form, '1500.00'), 1500);
});

test('an emptied description is sent, so the API clears it', () => {
    const form = { ...claimFormOf({ id: '1', employee_id: 'e1', date: '2026-12-03', description: 'Old' }, TODAY), description: ' ' };
    assert.equal(claimBody(form, false).description, '');
});

test('a per diem is days times the rate and sends both', () => {
    const form = { ...claimFormOf(null, TODAY), employee_id: 'e1', claim_type: 'per_diem', days: '2.5', rate: '3000' };
    assert.equal(claimTotal(form), 7500);
    assert.equal(claimProblem(form), null);
    const body = claimBody(form, true);
    assert.equal(body.amount, '7500.00');
    assert.equal(body.days, 2.5);
    assert.equal(body.daily_rate, '3000');
    assert.equal(claimProblem({ ...form, rate: '' }), 'Enter the days and the daily rate.');
});

test('an older per diem without days keeps its total', () => {
    const form = claimFormOf({ id: '1', employee_id: 'e1', claim_type: 'per_diem', amount: '6000.00', date: '2026-12-03' }, TODAY);
    assert.equal(claimTotal(form, '6000.00'), 6000);
    assert.equal(claimProblem(form, '6000.00'), null);
    assert.equal('amount' in claimBody(form, false), false);
    assert.equal(claimProblem({ ...form, days: '2' }, '6000.00'), 'Enter the days and the daily rate.');
});

test('days and rate left over from another type are not sent', () => {
    const form = { ...claimFormOf(null, TODAY), employee_id: 'e1', claim_type: 'other', days: '2', rate: '1000' };
    assert.equal(claimBody(form, true).amount, '0');
    assert.equal('days' in claimBody(form, true), false);
});

test('only a waiting claim changes, and only one with an amount is approved', () => {
    assert.equal(claimStatusLabel({ status: 'pending' }), 'Waiting');
    assert.equal(claimStatusLabel({}), 'Waiting');
    assert.equal(canChangeClaim({ status: 'approved' }), false);
    assert.equal(canApproveClaim({ status: 'pending', amount: '0.00' }), false);
    assert.equal(canApproveClaim({ status: 'pending', amount: '10.00' }), true);
    assert.equal(canApproveClaim({ status: 'paid', amount: '10.00' }), false);
});

test('nobody approves their own claim', () => {
    const claim = { status: 'pending', amount: '10.00', employee_id: 'e1' };
    assert.equal(canApproveClaim(claim, 'e1'), false);
    assert.equal(canApproveClaim(claim, 'e2'), true);
    assert.equal(canApproveClaim(claim), true);
});

test('a claim from a trip says so, and every claim says how it is paid', () => {
    assert.equal(claimSource({ source: 'logistics', source_details: { days: 1, distance_km: 340 } }), 'From a logistics trip, 1 day, 340 km');
    assert.equal(claimSource({}), '');
    assert.match(claimPayment({ taxable: true }), /taxed like pay/);
    assert.match(claimPayment({ claim_type: 'per_diem' }), /tax-free/);
    assert.match(claimPayment({ claim_type: 'other' }), /without tax/);
});
