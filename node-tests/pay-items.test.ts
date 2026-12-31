import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { PayItem, PayItemSection } from '../src/lib/api/payroll.ts';
import { columnTotal, itemsIn, payColumns } from '../src/lib/pay-items.ts';

const item = (section: PayItemSection, column: string, amount: string, label = column): PayItem => ({ section, code: column, column, label, amount });

const rows = [
    {
        items: [
            item('earning_cash', 'Basic Pay', '30000.00'),
            item('deduction_before_tax', 'NSSF', '1800.00'),
            item('tax', 'PAYE', '731.25'),
            item('relief', 'Personal relief', '2400.00'),
            item('deduction_after_tax', 'Salary Advance', '5000.00', 'Salary Advance, school fees'),
            item('deduction_after_tax', 'Salary Advance', '0.10', 'Salary Advance, taxi'),
            item('employer_contribution', 'NSSF', '1800.00')
        ]
    },
    { items: [item('earning_cash', 'Basic Pay', '9000.00'), item('deduction_after_tax', 'Losses & Damages', '450.00'), item('reimbursement', 'Expense Claims', '200.20')] },
    {}
];

test('columns follow the payslip and appear once', () => {
    assert.deepEqual(payColumns(rows, 'earnings'), ['Basic Pay']);
    assert.deepEqual(payColumns(rows, 'deductions'), ['NSSF', 'PAYE', 'Salary Advance', 'Losses & Damages']);
    assert.deepEqual(payColumns(rows, 'claims'), ['Expense Claims']);
    assert.deepEqual(payColumns(rows, 'others'), ['Personal relief', 'NSSF']);
});

test("the employer's part never counts as a deduction", () => {
    assert.equal(columnTotal(rows, 'deductions', 'NSSF'), 1800);
    assert.equal(columnTotal(rows, 'others', 'NSSF'), 1800);
});

test('two items of one kind share a column', () => {
    assert.deepEqual(
        itemsIn(rows[0], 'deductions', 'Salary Advance').map((i) => i.label),
        ['Salary Advance, school fees', 'Salary Advance, taxi']
    );
    assert.equal(columnTotal([rows[0]], 'deductions', 'Salary Advance'), 5000.1);
    assert.equal(columnTotal(rows, 'earnings', 'Basic Pay'), 39000);
    assert.equal(columnTotal([rows[2]], 'earnings', 'Basic Pay'), 0);
});
