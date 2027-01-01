import assert from 'node:assert/strict';
import { test } from 'node:test';

import { attendancePayProblem, deductionsNote, type AttendancePay } from '../src/lib/attendance-pay.ts';

const rule: AttendancePay = { basis: 'attendance', day_rate: 'fixed_days', days_per_month: 26, empty_days: 'paid', half_day_percent: 50 };

test('the rule is only saved with numbers the API takes', () => {
    assert.equal(attendancePayProblem(rule), null);
    for (const days_per_month of [0, 19, 32, 25.5, NaN]) assert.match(attendancePayProblem({ ...rule, days_per_month })!, /20 to 31/);
    for (const half_day_percent of [-1, 101, 33.3]) assert.match(attendancePayProblem({ ...rule, half_day_percent })!, /0 to 100/);
});

test('a company paid by attendance only reviews late arrivals', () => {
    assert.match(deductionsNote('attendance'), /by itself.*only penalties for late arrival/);
});

test('a company with a fixed pay reviews absent days too', () => {
    assert.match(deductionsNote('fixed'), /same every month.*absent days wait on this page/);
});
