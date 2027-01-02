import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { TaxCardMonth } from '../src/lib/api/tax-cards.ts';
import { amountOf, changedRows, columnTotal, copyDown, daysOf, ENTRY_COLUMNS, entryOf, entryRow, pasteCells, rowProblem, stateOf, taxCardSettingsProblem, type EntryRow } from '../src/lib/tax-card.ts';

const usual = ENTRY_COLUMNS.filter((c) => !c.rare);
const row = (key: string, label: string, patch: Partial<EntryRow> = {}): EntryRow => ({ key, label, notPaid: false, values: {}, ...patch });
const month = (source: TaxCardMonth['source'], patch: Partial<TaxCardMonth> = {}) => ({ month: 1, source, ...patch }) as TaxCardMonth;

test('amounts as people write them', () => {
    for (const [text, want] of [
        ['50,000.50', 50000.5],
        ['50 000', 50000],
        ['KES 1,200', 1200],
        ['-', 0],
        ['', 0],
        ['-5', null],
        ['absent', null]
    ] as const) {
        assert.equal(amountOf(text), want, text);
    }
});

test('a missing month comes before one that waits', () => {
    const of = (ready: boolean, missing: number[], waiting: number[]) => stateOf({ ready, missing_months: missing, waiting_months: waiting }).value;
    assert.deepEqual([of(true, [], []), of(false, [1], [2]), of(false, [], [2]), of(false, [], [])], ['ready', 'missing', 'waiting', 'open']);
    assert.equal(stateOf({ ready: false, missing_months: [], waiting_months: [], no_employer_pin: true }).value, 'employer');
});

test('a stored month comes back into the grid, a payslip is locked', () => {
    const entered = entryRow('1', 'January', month('entered', { basic: '50000', paye: '5845.85', shif: '0' }));
    assert.deepEqual(entered.values, { basic: '50000', paye: '5845.85' });
    assert.equal(entryRow('1', 'January', month('not_paid')).notPaid, true);
    assert.equal(entryRow('1', 'January', month('payslip', { basic: '50000' })).locked, 'from the payslip');
    assert.equal(entryRow('1', 'January', month('missing')).locked, undefined);
});

test('a column adds up the filled lines only', () => {
    const rows = [row('1', 'January', { values: { basic: '50,000' } }), row('2', 'February', { notPaid: true, values: { basic: '9' } }), row('3', 'March', { locked: 'from the payslip', values: { basic: '7' } }), row('4', 'April', { values: { basic: '1000.5' } })];
    assert.deepEqual([columnTotal(rows, 'basic'), columnTotal(rows, 'paye')], [51000.5, 0]);
});

test('what is saved for a line', () => {
    assert.deepEqual(entryOf(row('1', 'January', { values: { basic: '50,000', shif: '', paye: '5,845.85' } })), { basic: 50000, paye: 5845.85 });
    assert.deepEqual(entryOf(row('1', 'January', { notPaid: true, values: { basic: '1' } })), { not_paid: true });
    assert.equal(entryOf(row('1', 'January')), null);
});

test('only changed lines are saved', () => {
    const before = [row('1', 'January', { values: { basic: '50000' } }), row('2', 'February'), row('3', 'March', { values: { basic: '7' } }), row('4', 'April', { locked: 'from the payslip' })];
    const now = [row('1', 'January', { values: { basic: '50,000.00' } }), row('2', 'February', { notPaid: true }), row('3', 'March'), row('4', 'April', { locked: 'from the payslip', values: { basic: '9' } })];
    assert.deepEqual(
        changedRows(now, before).map((r) => r.key),
        ['2', '3']
    );
});

test('problems of a line', () => {
    assert.equal(rowProblem(row('1', 'January')), null);
    assert.equal(rowProblem(row('1', 'January', { values: { basic: '50000', paye: '5845' } })), null);
    assert.match(rowProblem(row('1', 'January', { values: { basic: 'fifty' } }))!, /January: "fifty" under Pay in cash/);
    assert.match(rowProblem(row('1', 'January', { values: { paye: '5000' } }))!, /write the pay/);
    assert.match(rowProblem(row('1', 'January', { values: { basic: '5000', paye: '5001' } }))!, /more comes off/);
});

test('cells from Excel go in from the chosen cell', () => {
    const rows = [row('1', 'January'), row('2', 'February', { notPaid: true }), row('3', 'March', { locked: 'from the payslip' })];
    const { rows: next, unknown } = pasteCells(rows, usual, { row: 0, column: 1 }, '3,000\t1,375\r\n3,100\t1,400\n9\t9\n9\t9\n');
    assert.deepEqual(unknown, []);
    assert.deepEqual(next[0].values, { pension: '3,000', shif: '1,375' });
    assert.deepEqual([next[1].values, next[1].notPaid], [{ pension: '3,100', shif: '1,400' }, false]);
    assert.deepEqual(next[2], rows[2]);
});

test('lines with names go to the person, in any order', () => {
    const rows = [row('a', 'Ann Mary Doe', { note: 'ACME/2026/001' }), row('b', 'Ben Doe', { note: 'ACME/2026/002' })];
    const sheet = 'Name\tPay\tNSSF\nDOE BEN\t20,000\t1,200\nACME/2026/001\tAnn\t50,000\t3,000\nCarl Roe\t1\t2\n';
    const { rows: next, unknown } = pasteCells(rows, usual, { row: 0, column: 3 }, sheet);
    assert.deepEqual(next[1].values, { basic: '20,000', pension: '1,200' });
    assert.deepEqual(next[0].values, { basic: '50,000', pension: '3,000' });
    assert.deepEqual(unknown, ['Carl Roe']);
});

test('a staff number can be a plain number', () => {
    const rows = [row('a', 'Ann Doe', { note: '001' }), row('b', 'Ben Doe', { note: '002' })];
    const { rows: next } = pasteCells(rows, usual, { row: 0, column: 0 }, '002\tBen\t20,000\n001\tAnn\t50,000');
    assert.deepEqual([next[0].values, next[1].values], [{ basic: '50,000' }, { basic: '20,000' }]);
});

test('months by name as well', () => {
    const rows = [row('1', 'January'), row('2', 'February')];
    assert.deepEqual(pasteCells(rows, usual, { row: 0, column: 0 }, 'February\t40,000').rows[1].values, { basic: '40,000' });
});

test('the first filled line is copied to the empty ones', () => {
    const rows = copyDown([row('1', 'January', { notPaid: true }), row('2', 'February', { values: { basic: '5' } }), row('3', 'March'), row('4', 'April', { values: { basic: '6' } }), row('5', 'May', { locked: 'x' })]);
    assert.deepEqual(
        rows.map((r) => r.values.basic),
        [undefined, '5', '5', '6', undefined]
    );
});

test('reminder days and dates of the setting', () => {
    assert.deepEqual(daysOf('1, 30 7;7'), [30, 7, 1]);
    assert.equal(daysOf('30, soon'), null);
    const ok = { send_from: '01-15', filing_deadline: '04-30', reminder_days: [30, 7, 1], whatsapp: true };
    assert.equal(taxCardSettingsProblem(ok), null);
    assert.match(taxCardSettingsProblem({ ...ok, send_from: '05-01' })!, /before the last day/);
    assert.match(taxCardSettingsProblem({ ...ok, reminder_days: [200] })!, /120 days/);
    assert.match(taxCardSettingsProblem({ ...ok, reminder_days: [NaN] })!, /such as 30, 7, 1/);
});
