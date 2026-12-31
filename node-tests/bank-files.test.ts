import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { PayingAccount } from '../src/lib/api/bank-files.ts';
import { bankFilePath, fixFor, formatName, headLines, isBankFileSource, startPayer } from '../src/lib/bank-files.ts';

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
    assert.equal(fix('not_approved', 'e1', 'casual'), '/acme/payroll/casual-labor');
    assert.equal(fix('no_payee', undefined, 'casual'), '/acme/payroll/casual-labor');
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

test('the head of a file and its name', () => {
    assert.equal(headLines({ title_row: true, header_row: true }), 2);
    assert.equal(headLines({ title_row: false, header_row: true }), 1);
    assert.equal(formatName({ format: 'text', extension: 'txt' }), 'Text file (.txt)');
});
