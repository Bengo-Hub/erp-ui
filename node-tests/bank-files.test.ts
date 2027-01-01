import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { PayingAccount } from '../src/lib/api/bank-files.ts';
import { bankFilePath, columnOptions, fixFor, formatName, headLines, isBankFileSource, moveColumn, startPayer, unsavedPayer, withField, withFormat } from '../src/lib/bank-files.ts';

const account = (id: string): PayingAccount => ({ id, name: 'Main', bank: 'Example Bank', account: '0011', sort_code: '01100' });

test('the page opens with the choice of the page it came from', () => {
    assert.equal(bankFilePath('acme', 'casual', '2026-12-01'), '/acme/payroll/bank-files?source=casual&month=2026-12');
    assert.equal(bankFilePath('acme', 'vouchers', ''), '/acme/payroll/bank-files?source=vouchers');
    assert.ok(isBankFileSource('advances'));
    assert.ok(!isBankFileSource('suppliers') && !isBankFileSource(null));
});

test('every reason that can be fixed leads to the place to fix it', () => {
    const fix = (code: string, employee_id?: string, source: 'payroll' | 'casual' = 'payroll') => fixFor('acme', source, '2026-12', { code, employee_id })?.href ?? null;
    assert.equal(fix('no_branch_code', 'e1'), '/acme/hrm/employees/e1?tab=bank');
    assert.equal(fix('no_account', 'e1'), '/acme/hrm/employees/e1?tab=bank');
    assert.equal(fix('no_phone', 'e1'), '/acme/hrm/employees/e1?tab=salary');
    assert.equal(fix('not_approved', 'e1'), '/acme/payroll/process?month=2026-12');
    assert.equal(fix('not_approved', 'e1', 'casual'), '/acme/payroll/casual-labor?tab=payments');
    assert.equal(fix('no_payee', undefined, 'casual'), '/acme/payroll/casual-labor?tab=payments');
    assert.equal(fix('no_account'), null);
    assert.equal(fix('paid', 'e1'), null);
    assert.equal(fix('cash', 'e1'), null);
});

test('the paying account starts with the one used last time', () => {
    const both = [account('a'), account('b')];
    assert.deepEqual(startPayer(both, { account_id: 'b', sort_code: '01100' }), { account_id: 'b', sort_code: '01100' });
    assert.deepEqual(startPayer([], { account: '0011', sort_code: '01100' }), { account: '0011', sort_code: '01100' });
    assert.deepEqual(startPayer(both, { account_id: 'gone' }), {});
    assert.deepEqual(startPayer([account('a')], undefined), { account_id: 'a' });
    assert.deepEqual(startPayer(both, undefined), {});
});

test('typed account details can be saved in Treasury once they are complete', () => {
    const blank = { ...account('a'), sort_code: '' };
    assert.deepEqual(unsavedPayer([blank], { account_id: 'a', sort_code: '01303' }), { account_id: 'a', sort_code: '01303' });
    assert.equal(unsavedPayer([blank], { account_id: 'a', sort_code: '303' }), null);
    assert.equal(unsavedPayer([account('a')], { account_id: 'a', sort_code: '01303' }), null);
    const typed = { name: 'Wages', bank: 'Example Bank', account: '7788', sort_code: '68001' };
    assert.deepEqual(unsavedPayer([account('a')], typed), typed);
    assert.equal(unsavedPayer([], { ...typed, bank: '' }), null);
});

test('a column moves one place and stops at the ends', () => {
    const columns = ['A', 'B', 'C'].map((header) => ({ header, field: 'name' }));
    const order = (from: number, by: 1 | -1) =>
        moveColumn(columns, from, by)
            .map((c) => c.header)
            .join('');
    assert.equal(order(1, -1), 'BAC');
    assert.equal(order(1, 1), 'ACB');
    assert.equal(order(0, -1), 'ABC');
    assert.equal(order(2, 1), 'ABC');
    assert.equal(columns.map((c) => c.header).join(''), 'ABC');
});

test('a column that shows something else keeps its heading and drops the formats that no longer fit', () => {
    const plain = (v: object) => JSON.parse(JSON.stringify(v));
    assert.deepEqual(plain(withField({ header: 'Net Pay', field: 'amount', whole_amount: true, required: true }, 'account')), { header: 'Net Pay', field: 'account', required: true });
    assert.deepEqual(plain(withField({ header: 'X', field: 'text', text: 'SALARY', required: true }, 'empty')), { header: 'X', field: 'empty' });
});

test('an account, a code and an amount are never cut short', () => {
    for (const field of ['account', 'from_account', 'sort_code', 'from_sort_code', 'bank_code', 'branch_code', 'amount']) assert.equal(columnOptions(field).length, false, field);
    assert.equal(columnOptions('name').length, true);
});

test('the head of a file and its name', () => {
    assert.deepEqual(withFormat('excel'), { format: 'excel', extension: 'xlsx' });
    assert.equal(headLines({ title_row: true, header_row: true }), 2);
    assert.equal(headLines({ title_row: false, header_row: true }), 1);
    assert.equal(formatName({ format: 'text', extension: 'txt' }), 'Text file (.txt)');
});
