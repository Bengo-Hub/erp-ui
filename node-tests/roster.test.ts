// How patterns fill a roster and how days are named.
// Run from the app folder: node --experimental-strip-types --test node-tests/*.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, daysBetween, mondayOf, monthStartOf, weekdayOf } from '../src/lib/iso-date.ts';
import { covers, cycleDayOn, describeDay, describeRow, fillWithPattern, longestRun, patternDays, repeatText, straightDay, usableShifts, weeklyHours, type RosterRow } from '../src/lib/roster.ts';

const shifts = usableShifts([
    { id: 'e', name: 'Evening', start_time: '13:00:00', end_time: '22:30:00' },
    { id: 'm', name: 'Morning', start_time: '07:30', end_time: '15:30' },
    { id: 'x', name: 'Old', start_time: '06:00', end_time: '09:00', is_active: false }
]);
const morning = { start: '07:30', end: '15:30' };
const evening = { start: '13:00', end: '22:30' };
const straight = { start: '07:30', end: '22:30' };
const row = (id: string, days: RosterRow['days'] = Array(7).fill(null)): RosterRow => ({ employee_id: id, name: id, days });

test('shifts are ordered by their start and a straight day spans them', () => {
    assert.deepEqual(
        shifts.map((s) => s.name),
        ['Morning', 'Evening']
    );
    assert.deepEqual(straightDay(shifts), straight);
    assert.equal(straightDay(shifts.slice(0, 1)), null);
    const night = usableShifts([
        { id: 'd', name: 'Day', start_time: '06:00', end_time: '18:00' },
        { id: 'n', name: 'Night', start_time: '18:00', end_time: '06:00' }
    ]);
    assert.deepEqual(straightDay(night), { start: '06:00', end: '06:00' });
});

test('days are named by their hours', () => {
    assert.deepEqual(describeDay(evening, shifts), { kind: 'shift', label: 'Evening', index: 1 });
    assert.equal(describeDay(straight, shifts).kind, 'straight');
    assert.equal(describeDay({ start: '09:00', end: '12:00' }, shifts).kind, 'hours');
    assert.equal(describeDay(null, shifts).kind, 'usual');
});

test('a straight day covers both shifts', () => {
    assert.deepEqual(
        shifts.map((s) => covers(straight, s)),
        [true, true]
    );
    assert.deepEqual(
        shifts.map((s) => covers(morning, s)),
        [true, false]
    );
    assert.equal(covers('off', shifts[0]), false);
});

test('a row is described with its hours and its days without rest', () => {
    const days = [morning, morning, morning, morning, morning, straight, 'off' as const];
    assert.equal(describeRow(days, shifts), '5 Morning, 1 straight day, 1 day off');
    assert.equal(weeklyHours(days), 55);
    assert.equal(longestRun(days), 6);
    assert.equal(longestRun([morning]), Infinity);
    // The run goes on over the end of the cycle.
    assert.equal(longestRun([morning, morning, 'off', morning]), 3);
    assert.equal(longestRun([null, null]), 0);
});

test('a pattern needs the shifts it names', () => {
    const early = { kind: 'shift' as const, shift_no: 1, days: 2 };
    assert.deepEqual(patternDays([early, { kind: 'straight', days: 1 }, { kind: 'off', days: 1 }], shifts), [morning, morning, straight, 'off']);
    assert.equal(patternDays([{ kind: 'shift', shift_no: 3, days: 1 }], shifts), null);
    assert.deepEqual(patternDays([{ kind: 'shift', work_shift_id: 'e', days: 1 }], shifts), [evening]);
});

test('filling everybody sets the cycle, and later starts spread the days off', () => {
    const got = fillWithPattern([row('a'), row('b')], 7, new Set(['a', 'b']), [straight, 'off'], 1);
    assert.equal(got?.cycle, 14);
    assert.deepEqual(got?.rows[0].days.slice(0, 3), [straight, 'off', straight]);
    assert.deepEqual(got?.rows[1].days.slice(0, 3), ['off', straight, 'off']);
    // Six days would need six weeks to line up with the weekdays, so the roster repeats every six days.
    const six = [morning, morning, morning, morning, 'off' as const, 'off' as const];
    assert.equal(fillWithPattern([row('a')], 7, new Set(['a']), six, 0)?.cycle, 6);
});

test('filling some people keeps the others and grows the cycle', () => {
    const week = [morning, morning, morning, morning, morning, morning, 'off' as const];
    const two = [...week.slice(0, 6), 'off' as const, ...Array(6).fill(evening), 'off' as const];
    const got = fillWithPattern([row('a', week), row('b')], 7, new Set(['b']), two, 0);
    assert.equal(got?.cycle, 14);
    assert.deepEqual(got?.rows[0].days, [...week, ...week]);
    assert.deepEqual(got?.rows[1].days, two);
    assert.equal(fillWithPattern([row('a', week), row('b')], 77, new Set(['b']), [morning, 'off'], 0), null);
});

test('dates and the place in the cycle', () => {
    assert.equal(addDays('2026-12-30', 3), '2027-01-02');
    assert.equal(daysBetween('2026-12-28', '2026-12-30'), 2);
    assert.equal(mondayOf('2026-12-30'), '2026-12-28');
    assert.equal(mondayOf('2026-12-28'), '2026-12-28');
    assert.equal(weekdayOf('2027-01-03'), 6);
    assert.equal(monthStartOf('2026-12-30'), '2026-12-01');
    assert.equal(cycleDayOn('2026-12-28', 7, '2027-01-05'), 1);
    assert.equal(cycleDayOn('2026-12-28', 7, '2026-12-27'), 6);
    assert.equal(repeatText(14), 'every 2 weeks');
    assert.equal(repeatText(6), 'every 6 days');
});
