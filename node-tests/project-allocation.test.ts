import assert from 'node:assert/strict';
import { test } from 'node:test';

import { allocationBody, allocationFormOf, allocationProblem, allocationRows, matchingAllocations, shareWay } from '../src/lib/project-allocation.ts';

const saved = [
    { id: '1', employee_id: 'e1', project_id: 'p1', project_name: 'Old name', allocation_percent: '60', is_active: true },
    { id: '2', employee_id: 'e2', project_id: 'p1', allocation_percent: '0', fixed_amount: 15000, cost_center_id: 'c1', is_active: true },
    { id: '3', employee_id: 'e1', project_id: 'p9', project_name: 'Closed site', allocation_percent: '40', is_active: false }
];
const rows = allocationRows(saved, new Map([['e1', 'Wanjiru K'], ['e2', 'Achieng O']]), new Map([['p1', 'Clinic']]), new Map([['c1', 'Field work']]));

test('rows show names, in the order of the names', () => {
    assert.deepEqual(rows.map((r) => [r.employee_name, r.project, r.cost_centre]), [
        ['Achieng O', 'Clinic', 'Field work'],
        ['Wanjiru K', 'Clinic', ''],
        ['Wanjiru K', 'Closed site', '']
    ]);
});

test('the filters look at the name and the project', () => {
    assert.deepEqual(matchingAllocations(rows, { search: 'wanj' }).map((r) => r.id), ['1', '3']);
    assert.deepEqual(matchingAllocations(rows, { search: '', project_id: 'p1' }).map((r) => r.id), ['2', '1']);
});

test('a fixed amount wins over a percentage', () => {
    assert.equal(shareWay(saved[0]), 'percent');
    assert.equal(shareWay(saved[1]), 'fixed');
    assert.deepEqual(allocationBody(allocationFormOf(saved[1]), 'Clinic', false), { project_name: 'Clinic', cost_center_id: 'c1', fixed_amount: 15000 });
});

test('shares of one employee stay within their pay', () => {
    const form = { ...allocationFormOf(), employee_id: 'e1', project_id: 'p2', percent: '50' };
    assert.equal(allocationProblem(form, saved), "Other projects already take 60% of this employee's pay, so 40% is left.");
    assert.equal(allocationProblem({ ...form, percent: '40' }, saved), null);
    assert.equal(allocationProblem({ ...form, project_id: 'p1' }, saved), 'This employee already has a share for this project. Change that one.');
    // The saved row itself does not count against its own change.
    assert.equal(allocationProblem({ ...allocationFormOf(saved[0]), percent: '100' }, saved, '1'), null);
    assert.equal(allocationProblem({ ...form, percent: '' }, saved), 'Enter a percentage from 0 to 100.');
});

test('a new allocation sends who and where', () => {
    const form = { ...allocationFormOf(), employee_id: 'e3', project_id: 'p1' };
    assert.deepEqual(allocationBody(form, 'Clinic', true), { employee_id: 'e3', project_id: 'p1', project_name: 'Clinic', cost_center_id: '', allocation_percent: '100', fixed_amount: 0 });
});

test('a percentage takes the place of a fixed amount, and an emptied cost centre is cleared', () => {
    const form = { ...allocationFormOf(saved[1]), way: 'percent' as const, percent: '30', cost_center_id: '' };
    assert.deepEqual(allocationBody(form, 'Clinic', false), { project_name: 'Clinic', cost_center_id: '', allocation_percent: '30', fixed_amount: 0 });
});
