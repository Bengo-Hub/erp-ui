import assert from 'node:assert/strict';
import { test } from 'node:test';

import { monthStage, payslipStage } from '../src/lib/payroll-stage.ts';
import { coverageGroups, missingText, namesText } from '../src/lib/run-coverage.ts';

const people = (n: number, more = {}) => Array.from({ length: n }, (_, i) => ({ employee_id: `${i}`, employee_name: `Demo ${i + 1}`, net_pay: '100', ...more }));
const coverage = (more = {}) => ({ payment_period: '2026-12', expected: 17, payslips: 17, missing: [], changed: [], extra: [], left_out: [], ...more });
const counts = (more = {}) => ({ draft: 0, pending: 0, approved: 0, rejected: 0, posted: 0, paid: 0, ...more });

test('a payroll with everybody on it says nothing', () => {
    assert.deepEqual(coverageGroups(coverage()), []);
    assert.equal(missingText(coverage()), '');
    assert.equal(missingText(undefined), '');
});

test('a part of a payroll names who is missing', () => {
    const [missing, ...rest] = coverageGroups(coverage({ payslips: 7, missing: people(10) }));
    assert.equal(rest.length, 0);
    assert.equal(missing.title, '10 of 17 people have no payslip for December 2026');
    assert.equal(missing.rerun, true);
    assert.match(missing.people[0].detail, /^Net pay .*100/);
    assert.equal(missingText(coverage({ missing: people(10) })), '10 people have no payslip and will not be paid: Demo 1, Demo 2, Demo 3, Demo 4, Demo 5 and 5 more.');
    assert.equal(missingText(coverage({ missing: people(1) })), '1 person has no payslip and will not be paid: Demo 1.');
});

test('old amounts, people who left and people without a salary have their own words', () => {
    const groups = coverageGroups(coverage({ changed: people(1, { payslip_net: '80' }), extra: people(2, { payslip_net: '80' }), left_out: [{ ...people(1)[0], level: 'left_out', code: 'no_salary', message: 'No salary is recorded.' }] }));
    assert.deepEqual(
        groups.map((g) => [g.key, g.rerun]),
        [
            ['left_out', false],
            ['changed', true],
            ['extra', false]
        ]
    );
    assert.equal(groups[0].people[0].detail, 'No salary is recorded.');
    assert.match(groups[1].people[0].detail, /^Payslip .*80.*, now .*100/);
});

test('days nobody checked are named once per person', () => {
    const day = (id: string, message: string) => ({ employee_id: id, employee_name: `Demo ${id}`, level: 'check', code: 'empty_days', message });
    const [group, ...rest] = coverageGroups(coverage({ attendance: [day('1', 'Empty: 27 December.'), day('2', 'No clock-out: 3 December.'), day('1', 'No clock-out: 4 December.')] }));
    assert.equal(rest.length, 0);
    assert.equal(group.title, '2 people are paid for days nobody has checked');
    assert.deepEqual(
        group.people.map((p) => p.detail),
        ['Empty: 27 December. No clock-out: 4 December.', 'No clock-out: 3 December.']
    );
});

test('names read like a sentence', () => {
    assert.equal(namesText([]), '');
    assert.equal(namesText(['Ann', 'Ben']), 'Ann and Ben');
    assert.equal(namesText(['Ann', 'Ben', 'Carl']), 'Ann, Ben and Carl');
});

test('a month stands where its slowest payslip stands', () => {
    assert.deepEqual(monthStage(counts({ paid: 3 })), { label: 'Paid', variant: 'success' });
    assert.equal(monthStage(counts({ paid: 7, draft: 10 })).label, 'Draft: 10 of 17');
    assert.equal(monthStage(counts({ rejected: 1, approved: 2 })).label, 'Sent back: 1 of 3');
    assert.equal(monthStage(counts()).label, 'Draft');
});

test('a payslip is paid, posted or where its approval is', () => {
    assert.equal(payslipStage({ status: 'approved', payment_status: 'paid', batch_ref: 'a' }).label, 'Paid');
    assert.equal(payslipStage({ status: 'approved', payment_status: 'pending', batch_ref: 'a' }).label, 'Posted, not paid');
    assert.equal(payslipStage({ status: 'approved', payment_status: 'pending' }).label, 'Approved');
    assert.equal(payslipStage({ status: 'pending' }).label, 'Waiting for approval');
    assert.equal(payslipStage({}).label, 'Draft');
});
