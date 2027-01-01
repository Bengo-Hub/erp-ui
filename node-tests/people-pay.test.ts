import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isSameMonth, lastPayrollMonth, payrollMonths } from '../src/lib/payroll-month.ts';
import { deducted, peoplePay } from '../src/lib/people-pay.ts';

const person = (id: string, more = {}) => ({ id, employee_id: id, employee_name: `Demo ${id}`, employee_number: id, gross_pay: '1000.00', net_pay: '900.00', ...more });

test('the payslip counts once there is one', () => {
    const [made, expected, left] = peoplePay(
        [person('a'), person('b'), person('c', { gross_pay: undefined, net_pay: undefined, left_out: 'No salary is recorded.' })],
        [{ id: 's1', employee_id: 'a', gross_pay: '1200.00', net_pay: '1100.00', status: 'approved', payment_status: 'pending' }]
    );
    assert.deepEqual([made.state, made.net, made.note], ['payslip', 1100, 'Approved']);
    assert.deepEqual([expected.state, expected.net, expected.note], ['expected', 900, 'Not run yet']);
    assert.deepEqual([left.state, left.net, left.note], ['left_out', undefined, 'No salary is recorded.']);
    assert.equal(deducted(made), 100);
    assert.equal(deducted(left), undefined);
});

test('a paid payslip says so', () => {
    const [p] = peoplePay([person('a')], [{ id: 's1', employee_id: 'a', gross_pay: '1', net_pay: '1', status: 'approved', payment_status: 'paid' }]);
    assert.equal(p.note, 'Paid');
});

test('early in a month the last payroll is the one of the month before', () => {
    assert.deepEqual(['2027-01-01', '2027-01-10', '2027-01-11', '2026-12-31'].map(lastPayrollMonth), ['2026-12', '2026-12', '2027-01', '2026-12']);
});

test('a month can be typed in words or in numbers', () => {
    for (const typed of ['December 2026', ' december  2026 ', '2026-12']) assert.ok(isSameMonth(typed, '2026-12'), typed);
    for (const typed of ['', 'December', 'November 2026', '2026-11', '12']) assert.ok(!isSameMonth(typed, '2026-12'), typed);
});

test('the months to choose from, the newest first', () => {
    const months = payrollMonths('2026-12-31', 1);
    assert.equal(months.length, 13);
    assert.deepEqual([months[0].value, months[1].value, months[12].value], ['2027-01', '2026-12', '2026-01']);
    assert.match(months[1].label, /December 2026/);
});
