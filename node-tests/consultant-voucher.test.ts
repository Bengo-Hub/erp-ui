import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isBooked, newVoucherForm, voucherBody, voucherPay, voucherProblem, voucherStatusLabel } from '../src/lib/consultant-voucher.ts';

const rates = { resident_rate: '5', non_resident_rate: '20' };
const form = { ...newVoucherForm('2026-12'), employee_id: 'e1', gross_amount: '10000.50', deductions_amount: '500' };

test('the tax follows where the consultant lives', () => {
    assert.deepEqual(voucherPay(form, rates), { rate: 5, tax: 500.03, net: 9000.47 });
    assert.equal(voucherPay({ ...form, is_resident: false }, rates).tax, 2000.1);
});

test('what still has to be filled in', () => {
    assert.equal(voucherProblem(form, rates), null);
    assert.equal(voucherProblem({ ...form, employee_id: '' }, rates), 'Choose the consultant.');
    assert.equal(voucherProblem({ ...form, gross_amount: '' }, rates), 'Enter the fee.');
    assert.equal(voucherProblem({ ...form, deductions_amount: '9900' }, rates), 'The deductions leave nothing to pay.');
    assert.equal(voucherBody({ ...form, title: ' Audit ', deductions_amount: '' }).title, 'Audit');
    assert.equal(voucherBody({ ...form, deductions_amount: '' }).deductions_amount, '0');
});

test('a voucher in the books can only be read', () => {
    assert.ok(isBooked({ status: 'approved' }) && isBooked({ status: 'paid' }) && !isBooked({ status: 'draft' }));
    assert.deepEqual([voucherStatusLabel({ status: 'draft' }), voucherStatusLabel({ status: 'pending' }), voucherStatusLabel({ status: 'paid' })], ['Waiting', 'Waiting', 'Paid']);
});
