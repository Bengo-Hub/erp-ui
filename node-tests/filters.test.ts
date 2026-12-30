// How a filter bar keeps its values in the page address and names them.
// Run from the app folder: node --experimental-strip-types --test node-tests/*.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeFilters, filterParams, isDefault, periodsOf, periodText, readFilters, writeFilters, type FilterField } from '../src/lib/filters.ts';

const today = '2026-12-30'; // a Wednesday
const period = (id: string, ahead = false) => {
    const p = periodsOf(today, ahead).find((x) => x.id === id);
    return p && [p.from, p.to];
};

test('ready-made periods', () => {
    assert.deepEqual(period('today'), [today, today]);
    assert.deepEqual(period('yesterday'), ['2026-12-29', '2026-12-29']);
    assert.deepEqual(period('this-week'), ['2026-12-28', '2027-01-03']);
    assert.deepEqual(period('last-week'), ['2026-12-21', '2026-12-27']);
    assert.deepEqual(period('this-month'), ['2026-12-01', '2026-12-31']);
    assert.deepEqual(period('last-month'), ['2026-11-01', '2026-11-30']);
    assert.deepEqual(period('next-month', true), ['2027-01-01', '2027-01-31']);
    assert.equal(period('next-month'), undefined);
    assert.deepEqual(
        periodsOf('2028-02-10')
            .filter((p) => p.id === 'this-month')
            .map((p) => p.to),
        ['2028-02-29']
    );
});

test('the address holds only what differs from the start', () => {
    const defaults = { search: '', status: '', from: '2026-12-01', to: '2026-12-31', page: '1' };
    const query = writeFilters(defaults, 'tab=team&page=3', { status: 'late', from: '2026-12-29' });
    assert.equal(query, 'tab=team&status=late&from=2026-12-29');
    assert.deepEqual(readFilters(defaults, new URLSearchParams(query)), { search: '', status: 'late', from: '2026-12-29', to: '2026-12-31', page: '1' });
    assert.equal(writeFilters(defaults, query, { status: '', from: '2026-12-01' }), 'tab=team');
    assert.equal(writeFilters(defaults, query, { page: '2' }), `${query}&page=2`);
    // A cleared default stays cleared.
    assert.equal(readFilters(defaults, new URLSearchParams(writeFilters(defaults, '', { from: '', to: '' }))).from, '');
});

test('filters in words', () => {
    const fields: FilterField[] = [
        { kind: 'search', key: 'search', label: 'Search' },
        { kind: 'period', label: 'Period' },
        { kind: 'choice', key: 'department_id', label: 'Department', options: [{ value: 'k', label: 'Kitchen' }] }
    ];
    const values = { search: '', from: '2026-12-01', to: '2026-12-31', department_id: 'k' };
    assert.deepEqual(
        activeFilters(fields, values, today).map((f) => `${f.label}: ${f.value}`),
        ['Period: This month', 'Department: Kitchen']
    );
    assert.equal(periodText('2026-12-02', '2026-12-05', today), '2 Dec 2026 to 5 Dec 2026');
    assert.equal(periodText('2026-12-02', '', today), 'From 2 Dec 2026');
    assert.deepEqual(filterParams(values), { from: '2026-12-01', to: '2026-12-31', department_id: 'k' });
    assert.equal(isDefault(fields[1], values, { from: '2026-12-01', to: '2026-12-31' }), true);
    assert.equal(isDefault(fields[2], values, {}), false);
});
