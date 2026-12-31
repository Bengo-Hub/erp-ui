import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calculationsFor, componentBody, componentFormOf, componentProblem, givenTo, matchingComponents, monthsOf, taxTreatmentsFor, workedOutBy } from '../src/lib/pay-component.ts';

const pension = {
    id: 'c1',
    name: 'Pension',
    calculation: 'percentage' as const,
    amount: '0.00',
    percentage: '5.00',
    percent_of: 'gross',
    employer_amount: '0.00',
    employer_percentage: '7.50',
    unit_rate: '0.00',
    quantity: '0.00',
    registration_no: 'RBA 1',
    applies_to: 'chosen',
    effective_from: '2026-01-01',
    effective_to: '2026-12-31',
    is_active: true,
    description: 'Staff scheme'
};

test('the form starts with every value of the component', () => {
    const form = componentFormOf(pension, 'Deductions');
    assert.deepEqual([form.name, form.calculation, form.percentage, form.percent_of, form.amount], ['Pension', 'percentage', '5', 'gross', '']);
    assert.deepEqual([form.employer, form.employer_percentage, form.registration_no, form.description], ['percentage', '7.5', 'RBA 1', 'Staff scheme']);
    assert.deepEqual([form.effective_from, form.effective_to, form.applies_to, form.is_active], ['2026-01', '2026-12', 'chosen', true]);
});

test('only what changed is sent, and a new way of calculating clears the other values', () => {
    const saved = componentFormOf(pension, 'Deductions');
    assert.deepEqual(componentBody(saved, saved, 'Deductions'), {});
    assert.deepEqual(componentBody({ ...saved, description: ' ', effective_to: '' }, saved, 'Deductions'), { description: '', effective_to: '' });
    assert.deepEqual(componentBody({ ...saved, calculation: 'amount', amount: '1500' }, saved, 'Deductions'), {
        calculation: 'amount',
        amount: '1500',
        percentage: '',
        unit_type: '',
        unit_rate: '',
        quantity: ''
    });
    // The employer's part and the pay it is a percentage of change by themselves.
    assert.deepEqual(componentBody({ ...saved, employer: 'none', percent_of: 'basic' }, saved, 'Deductions'), { employer_percentage: '', percent_of: 'basic' });
});

test('a new component is sent whole', () => {
    const body = componentBody({ ...componentFormOf(undefined, 'Earnings'), name: ' Night work ', calculation: 'units', unit_type: 'hours', unit_rate: '150', amount: '99' }, null, 'Earnings');
    assert.deepEqual([body.name, body.category, body.calculation, body.unit_type, body.unit_rate, body.amount, body.taxable_status], ['Night work', 'Earnings', 'units', 'hours', '150', '', 'taxable']);
    assert.equal(componentFormOf(undefined, 'Deductions').taxable_status, 'nontaxable');
});

test('what still has to be filled in', () => {
    const form = { ...componentFormOf(undefined, 'Earnings'), name: 'Allowance' };
    assert.equal(componentProblem(form), null);
    assert.equal(componentProblem({ ...form, name: ' ' }), 'Enter the name.');
    assert.equal(componentProblem({ ...form, applies_to: 'everyone' }), 'Enter the amount, so everyone can get it.');
    assert.equal(componentProblem({ ...form, applies_to: 'everyone', calculation: 'units', unit_rate: '10' }), 'Enter how many a month, so everyone can get it.');
    assert.equal(componentProblem({ ...form, calculation: 'percentage', percentage: '120' }), 'A percentage cannot be more than 100.');
    assert.equal(componentProblem({ ...form, effective_from: '2026-05', effective_to: '2026-04' }), 'The last month is before the first month.');
});

test('each kind offers only what the payroll run can work with', () => {
    const ways = (category: 'Earnings' | 'Deductions' | 'Benefits') => calculationsFor(category).map((c) => c.value);
    assert.deepEqual(ways('Earnings'), ['amount', 'percentage', 'units']);
    assert.deepEqual(ways('Deductions'), ['amount', 'percentage']);
    assert.deepEqual(ways('Benefits'), ['amount']);
    assert.deepEqual([taxTreatmentsFor('Earnings').length, taxTreatmentsFor('Benefits').length, taxTreatmentsFor('Deductions').length], [4, 2, 0]);
});

test('who gets it and when, in words', () => {
    assert.equal(givenTo({ applies_to: 'everyone', people_left_out: 2 }), 'Everyone, 2 left out');
    assert.equal(givenTo({ applies_to: 'chosen', people: 1 }), '1 person');
    assert.equal(givenTo({ applies_to: 'chosen' }), 'Nobody yet');
    assert.equal(givenTo({ managed_by: 'loans' }), 'Everyone it concerns');
    assert.equal(monthsOf(pension), 'January 2026 to December 2026');
    assert.equal(monthsOf({ effective_from: '2026-03-01', effective_to: '2026-03-31' }), 'Only March 2026');
    assert.equal(monthsOf({}), '');
    assert.equal(workedOutBy({ managed_by: 'loans' }), 'Comes from staff loans');
    assert.equal(workedOutBy({ statutory: true, managed_by: 'statutory_formula' }), 'Worked out by law');
});

test('the filters of the list', () => {
    const rows = [pension, { id: 'c2', name: 'P.A.Y.E.', statutory: true, is_active: true }, { id: 'c3', name: 'Welfare', applies_to: 'everyone', is_active: false }];
    const names = (values: Record<string, string>) => matchingComponents(rows, values).map((c) => c.name);
    assert.deepEqual(names({ search: 'scheme' }), ['Pension']);
    assert.deepEqual(names({ on: 'no' }), ['Welfare']);
    assert.deepEqual(names({ given: 'everyone' }), ['P.A.Y.E.', 'Welfare']);
    assert.equal(names({}).length, 3);
});
