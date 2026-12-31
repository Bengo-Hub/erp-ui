import assert from 'node:assert/strict';
import { test } from 'node:test';

import { canDeletePurchase, canEditPurchase, purchaseBody, purchaseFormOf, purchaseProblem, purchaseSource, withPurchaseDay } from '../src/lib/staff-purchase.ts';

const row = {
    id: 'p1',
    employee_id: 'e1',
    employee_name: 'Demo Person',
    employee_number: '1',
    origin: 'manual' as const,
    pos_reference: '',
    description: 'Shoes',
    purchased_on: '2026-12-05',
    recover_from: '2027-01',
    amount: '1500.00',
    installment_amount: '500.00',
    installments: 3,
    recovered: '0',
    outstanding: '1500.00',
    status: 'active' as const,
    locked: false,
    on_payslip: false
};

test('a purchase from the till names the sale and cannot be removed here', () => {
    const till = { ...row, origin: 'credit_sale' as const, pos_reference: 'S-104' };
    assert.equal(purchaseSource(till), 'Till, credit sale S-104');
    assert.equal(purchaseSource(row), 'Recorded by HR');
    assert.equal(canEditPurchase(till), true);
    assert.equal(canDeletePurchase(till), false);
    assert.equal(canDeletePurchase(row), true);
    assert.equal(canDeletePurchase({ ...row, on_payslip: true }), false);
    assert.equal(canEditPurchase({ ...row, locked: true }), false);
    assert.equal(canEditPurchase({ ...row, status: 'settled' }), false);
});

test('the form starts from the purchase and sends every field back', () => {
    const form = purchaseFormOf(row, '2026-12-31');
    assert.equal(purchaseProblem(form), null);
    assert.deepEqual(purchaseBody(form), { employee_id: 'e1', description: 'Shoes', amount: '1500', purchased_on: '2026-12-05', recover_from: '2027-01', installments: 3 });
});

test('payroll never takes a purchase before the month it was bought in', () => {
    const form = purchaseFormOf(row, '2026-12-31');
    assert.equal(withPurchaseDay(form, '2027-02-01').recover_from, '2027-02');
    assert.equal(withPurchaseDay(form, '2026-11-01').recover_from, '2027-01');
    assert.equal(purchaseProblem({ ...form, recover_from: '2026-11' }), 'The payroll month cannot be before the purchase.');
    assert.equal(purchaseProblem({ ...form, months: '61' }), 'Take it back over 1 to 60 months.');
});
