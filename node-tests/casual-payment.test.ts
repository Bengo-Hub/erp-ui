import assert from 'node:assert/strict';
import { test } from 'node:test';

import { canChangeCasual, canPayBy, casualAmount, casualBody, casualFormOf, casualProblem, isKenyanMobile, isRepeating, isUnpaidCasual, newCasualForm, paymentDateText, phoneProblem, withoutRepeat, withPayee, withWageType } from '../src/lib/casual-payment.ts';

test('a person without a staff record is paid a fixed amount by M-Pesa', () => {
    const form = withPayee({ ...newCasualForm('2026-12-01'), quantity: '3', payment_option: 'bank_transfer' }, 'named');
    assert.equal(form.wage_type, 'lump_sum');
    assert.equal(form.quantity, '1');
    assert.equal(form.payment_option, 'mobile_money');
    assert.equal(form.payroll_month, '2026-12');
    assert.equal(casualProblem(form), 'Write the name of the person paid.');
    const filled = { ...form, worker_name: ' Demo Collector ', task_description: 'Rubbish collection', worker_phone: '0700 000 000', rate: '3500' };
    assert.equal(casualProblem({ ...filled, task_description: ' ' }), 'Write what the work was.');
    assert.equal(casualProblem({ ...filled, worker_phone: '12345' }), 'Write the Kenyan mobile number the M-Pesa payment goes to.');
    assert.equal(casualProblem({ ...filled, worker_phone: '', payment_option: 'cash' }), null);
    assert.equal(casualProblem({ ...filled, rate: '' }), 'The amount must be more than zero.');
    assert.equal(casualProblem(filled), null);
    assert.equal(casualBody(filled).worker_name, 'Demo Collector');
});

test('a payment only names the person it goes to', () => {
    const all = { ...newCasualForm(), employee_id: 'e1', worker_name: 'Demo', worker_phone: '0700000000', worker_id_number: '1', engaged_by_employee_id: 'e2', rate: '10' };
    const who = (payee: 'employee' | 'named' | 'refund') => {
        const { settlement_mode, employee_id, worker_name, engaged_by_employee_id } = casualBody({ ...all, payee });
        return [settlement_mode, employee_id, worker_name, engaged_by_employee_id];
    };
    assert.deepEqual(who('employee'), ['direct_payout', 'e1', '', '']);
    assert.deepEqual(who('named'), ['direct_payout', '', 'Demo', '']);
    assert.deepEqual(who('refund'), ['reimburse_engager', '', 'Demo', 'e2']);
    assert.equal(casualProblem({ ...all, employee_id: '' }), 'Choose the casual employee.');
    assert.equal(casualProblem({ ...all, payee: 'refund', engaged_by_employee_id: '' }), 'Choose the employee who paid the worker.');
    assert.ok(!('payee' in casualBody(all)));
});

test('a saved payment opens as it was', () => {
    const named = casualFormOf({ id: '1', settlement_mode: 'direct_payout', worker_name: 'Demo', wage_type: 'lump_sum', quantity: '0', rate: '3500.00', amount: '3500.00', payroll_month: '2026-12-01' });
    assert.equal(named.payee, 'named');
    assert.equal(casualAmount(named), 3500);
    assert.equal(named.payroll_month, '2026-12');
    const employee = casualFormOf({ id: '2', settlement_mode: 'direct_payout', employee_id: 'e1', wage_type: 'daily_wages', quantity: '2.50', rate: '800.00', amount: '2000.00', payment_option: 'bank_transfer' });
    assert.equal(employee.payee, 'employee');
    assert.equal(employee.payment_option, 'bank_transfer');
    assert.equal(casualAmount(employee), 2000);
    assert.equal(casualFormOf({ id: '3', settlement_mode: 'reimburse_engager', worker_name: 'Demo' }).payee, 'refund');
});

test('only a payment to a person without a staff record repeats every month', () => {
    const form = { ...newCasualForm('2026-12'), payee: 'named' as const, worker_name: 'Demo Collector', worker_phone: '0700000000', task_description: 'Rubbish collection', wage_type: 'lump_sum', rate: '3500', payment_option: 'mobile_money', repeats: true, repeat_until: '2027-06' };
    assert.equal(casualProblem(form), null);
    const sent = casualBody(form);
    assert.deepEqual([sent.repeat, sent.repeat_until], ['monthly', '2027-06']);
    assert.ok(!('repeats' in sent));
    assert.deepEqual([casualBody({ ...form, payee: 'employee' }).repeat, casualBody({ ...form, payee: 'employee' }).repeat_until], ['', '']);
    assert.equal(casualProblem({ ...form, repeat_until: '2026-12' }), 'The last month has to come after the payroll month.');
    assert.equal(casualProblem({ ...form, payroll_month: '', repeat_until: '' }), 'Choose the payroll month the payment starts in.');

    const saved = { id: '1', status: 'approved', settlement_mode: 'direct_payout', worker_name: 'Demo Collector', worker_phone: '0700000000', task_description: 'Rubbish collection', wage_type: 'lump_sum', amount: '3500.00', payment_option: 'mobile_money', payroll_month: '2026-12-01', repeat: 'monthly' as const, repeat_until: '2027-06' };
    assert.ok(isRepeating(saved) && !isRepeating({}));
    const { repeat, repeat_until, ...rest } = withoutRepeat(saved);
    const { repeat: before, repeat_until: until, ...same } = casualBody(casualFormOf(saved));
    assert.deepEqual([repeat, repeat_until, before, until], ['', '', 'monthly', '2027-06']);
    assert.deepEqual(rest, same);
});

test('only a payment that is not approved can be changed', () => {
    assert.ok(canChangeCasual({ status: 'pending' }) && canChangeCasual({}));
    assert.ok(!canChangeCasual({ status: 'approved' }) && !canChangeCasual({ status: 'paid' }));
});

test('an approved payment without a date is not paid yet', () => {
    assert.equal(paymentDateText({ status: 'approved' }), 'Not paid yet');
    assert.match(paymentDateText({ status: 'approved', payment_date: '2026-12-31' }), /31 Dec 2026/);
    assert.deepEqual([paymentDateText({ status: 'pending' }), paymentDateText({ status: 'paid' })], ['', '']);
    assert.ok(isUnpaidCasual({ status: 'approved' }) && !isUnpaidCasual({ status: 'paid' }) && !isUnpaidCasual({ status: 'pending' }));
});

test('putting an approved payment right leaves what is in the books as it was', () => {
    const row = { id: '1', status: 'approved', settlement_mode: 'direct_payout', worker_name: 'Demo', wage_type: 'lump_sum', amount: '3500.00', payment_option: 'mobile_money', worker_phone: '070000', payroll_month: '2026-12-01' };
    const form = casualFormOf(row);
    // The work was never written down, which no longer matters here; the phone number does.
    assert.match(phoneProblem(form)!, /Kenyan mobile number/);
    assert.equal(phoneProblem({ ...form, payment_option: 'cash' }), null);
    const sent = casualBody({ ...form, worker_phone: '0700000000', payment_date: '2027-01-02' });
    const { worker_phone, payment_date, ...rest } = sent;
    const { worker_phone: wrong, payment_date: none, ...before } = casualBody(form);
    assert.deepEqual([worker_phone, payment_date, wrong, none], ['0700000000', '2027-01-02', '070000', '']);
    assert.deepEqual(rest, before);
});

test('the ways to pay and the phone numbers that work', () => {
    assert.ok(canPayBy('employee', 'bank_transfer') && canPayBy('named', 'cash') && !canPayBy('named', 'bank_transfer') && !canPayBy('named', ''));
    for (const phone of ['0700000000', '0110 000 000', '+254 700 000 000', '700000000']) assert.ok(isKenyanMobile(phone), phone);
    for (const phone of ['', '0200000000', '07000', '255700000000']) assert.ok(!isKenyanMobile(phone), phone);
    assert.equal(withWageType({ ...newCasualForm(), quantity: '5' }, 'lump_sum').quantity, '1');
    assert.equal(withWageType({ ...newCasualForm(), quantity: '5' }, 'hourly_wages').quantity, '5');
});
