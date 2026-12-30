import assert from 'node:assert/strict';
import { test } from 'node:test';

import { allRows, printFacts } from '../src/lib/print-sheet.ts';
import { type DayPlan, type Shift } from '../src/lib/roster.ts';
import { dayText, planTables, shiftNotes } from '../src/lib/roster-print.ts';

const shifts: Shift[] = [
    { id: 'm', name: 'Morning', start: '07:30', end: '15:30' },
    { id: 'e', name: 'Evening', start: '13:00', end: '22:30' }
];
const morning = { start: '07:30', end: '15:30' };
const evening = { start: '13:00', end: '22:30' };

test('a day is written with its shift and hours', () => {
    assert.equal(dayText(morning, shifts), 'Morning 07:30-15:30');
    assert.equal(dayText({ start: '07:30', end: '22:30' }, shifts), 'Straight 07:30-22:30');
    assert.equal(dayText({ start: '09:00', end: '12:00' }, shifts), '09:00-12:00');
    assert.equal(dayText('off', shifts), 'Off');
    assert.equal(dayText(null, shifts), 'Usual');
});

test('a plan prints one table per week with the hours of the week', () => {
    const days: DayPlan[] = [...Array(6).fill(morning), 'off', ...Array(3).fill(evening)];
    const tables = planTables([{ name: 'A', days }], '2026-12-28', shifts);
    assert.equal(tables.length, 2);
    assert.equal(tables[0].title, '28 Dec to 3 Jan 2027');
    assert.deepEqual(
        // Some versions of the date library write a comma after the weekday.
        tables[0].columns.map((c) => c.header.replace(',', '')),
        ['Name', 'Mon 28 Dec', 'Tue 29 Dec', 'Wed 30 Dec', 'Thu 31 Dec', 'Fri 1 Jan', 'Sat 2 Jan', 'Sun 3 Jan', 'Hours']
    );
    assert.equal(tables[0].rows[0][8], '48');
    assert.equal(tables[1].title, '4 Jan to 6 Jan 2027');
    assert.equal(tables[1].rows[0].length, 5);
    assert.equal(tables[1].rows[0][4], '28.5');
    assert.deepEqual(planTables([], '2026-12-28', shifts), []);
});

test('the shifts are explained at the foot', () => {
    assert.deepEqual(shiftNotes(shifts), ['Morning: 07:30 to 15:30. Evening: 13:00 to 22:30. Straight day: 07:30 to 22:30.']);
    assert.deepEqual(shiftNotes([]), []);
});

test('a print-out loads every page and names its filters', async () => {
    const all = Array.from({ length: 1203 }, (_, i) => i);
    const asked: number[] = [];
    const rows = await allRows(async ({ page, page_size }) => {
        asked.push(page);
        return { results: all.slice((page - 1) * page_size, page * page_size), count: all.length };
    });
    assert.deepEqual(rows, all);
    assert.deepEqual(asked, [1, 2, 3]);
    await assert.rejects(
        allRows(async () => ({ results: [1], count: 6000 })),
        /too many for one print-out/
    );
    assert.deepEqual(printFacts([{ label: 'Department', value: 'Kitchen', keys: ['department_id'] }], 4, 'Employees'), [
        ['Department', 'Kitchen'],
        ['Employees', '4']
    ]);
});
