import assert from 'node:assert/strict';
import { test } from 'node:test';

import { interestText, loanTypeBody, loanTypeFormOf, loanTypeProblem, periodsFor, withMethod } from '../src/lib/loan-type.ts';

test('a new loan type has no interest and no fringe benefit tax', () => {
    const form = loanTypeFormOf();
    assert.deepEqual([form.method, form.fringe_benefit, form.is_active, form.installments], ['none', false, true, '']);
    assert.equal(loanTypeProblem(form), 'Enter the name.');
    assert.deepEqual(loanTypeBody({ ...form, title: ' School fees ', rate: '9' }), {
        title: 'School fees',
        account_code: '',
        interest_method: 'none',
        interest_rate: '0',
        interest_period: 'year',
        installments: 0,
        fringe_benefit: false,
        is_active: true
    });
});

test('the form starts with the saved terms', () => {
    const form = loanTypeFormOf({ id: 'a', title: 'Car', account_code: '1425', interest_rate: '12.50', interest_method: 'flat', interest_period: 'once', installments: 24, fringe_benefit: true, is_active: false });
    assert.deepEqual(form, { title: 'Car', account_code: '1425', method: 'flat', rate: '12.5', period: 'once', installments: '24', fringe_benefit: true, is_active: false });
    assert.equal(loanTypeProblem(form), null);
});

test('interest needs a rate, and payments a whole number', () => {
    const form = { ...loanTypeFormOf(), title: 'Car' };
    assert.match(loanTypeProblem({ ...form, method: 'flat' }) ?? '', /interest rate/);
    assert.match(loanTypeProblem({ ...form, method: 'flat', rate: '101' }) ?? '', /interest rate/);
    assert.match(loanTypeProblem({ ...form, installments: '2.5' }) ?? '', /whole number/);
    assert.match(loanTypeProblem({ ...form, installments: '601' }) ?? '', /whole number/);
});

test('a reducing balance is never charged once', () => {
    assert.deepEqual(
        periodsFor('reducing').map((p) => p.value),
        ['year', 'month']
    );
    assert.equal(withMethod({ method: 'flat', rate: '2', period: 'once' }, 'reducing').period, 'month');
    assert.equal(withMethod({ method: 'flat', rate: '2', period: 'year' }, 'reducing').period, 'year');
});

test('the interest in words', () => {
    assert.equal(interestText({ interest_method: 'reducing', interest_rate: '12.00', interest_period: 'year' }), '12% a year, of what is still owed');
    assert.equal(interestText({ interest_method: 'flat', interest_rate: '10', interest_period: 'once' }), '10% once, of the full amount lent');
    assert.equal(interestText({ interest_method: 'none', interest_rate: '10' }), 'No interest');
    assert.equal(interestText({}), 'No interest');
});
