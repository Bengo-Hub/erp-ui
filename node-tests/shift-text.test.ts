import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nextShiftText, recordShift, shiftReason, shiftText, type CurrentShift } from '../src/lib/shift-text.ts';

const day = (iso: string) => `<${iso}>`;
const today = '2027-01-04';
const current = (patch: Partial<CurrentShift>): CurrentShift => ({ source: 'roster', date: today, ...patch });

test('a shift in words', () => {
    assert.equal(shiftText({ name: 'Morning', start_time: '07:30', end_time: '15:30:00' }), 'Morning, 07:30 to 15:30');
    assert.equal(shiftText({ start_time: '07:30', end_time: '22:30' }), '07:30 to 22:30');
    assert.equal(shiftText({ name: 'Flexible' }), 'Flexible');
    assert.equal(shiftText({ name: 'Morning', off: true }), 'Day off');
    assert.equal(shiftText({}), '');
    assert.equal(shiftText(null), '');
});

test('where the shift comes from', () => {
    assert.equal(shiftReason(current({ source: 'clock_in' }), today, day), "From today's clock-in.");
    assert.equal(shiftReason(current({ source: 'clock_in', date: '2027-01-02' }), today, day), 'From the clock-in on <2027-01-02>. Nothing is planned.');
    assert.equal(shiftReason(current({}), today, day), 'From the roster.');
    assert.match(shiftReason(current({ source: 'none' }), today, day), /^Nothing is planned/);
});

test('the next change', () => {
    assert.equal(nextShiftText({ date: '2027-01-07', name: 'Evening', start_time: '13:00', end_time: '22:30' }, day), 'From <2027-01-07>: Evening, 13:00 to 22:30.');
    assert.equal(nextShiftText({ date: '2027-01-07', off: true }, day), 'Day off on <2027-01-07>.');
    assert.equal(nextShiftText(undefined, day), '');
});

test('the shift of a record', () => {
    assert.deepEqual(recordShift({ shift_name: 'Morning', shift_start: '07:30', shift_end: '15:30', planned_shift_name: 'Evening', planned_shift_start: '13:00', planned_shift_end: '22:30' }), {
        shift: 'Morning, 07:30 to 15:30',
        planned: 'Evening, 13:00 to 22:30'
    });
    // Records from before the name was kept, and days marked on the month sheet.
    assert.deepEqual(recordShift({ shift_start: '07:30', shift_end: '22:30', late_minutes: 0 }), { shift: '07:30 to 22:30', planned: '' });
    assert.deepEqual(recordShift(null), { shift: '', planned: '' });
});
