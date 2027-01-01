import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clockOutcome, reviewNotes } from '../src/lib/attendance-review.ts';

const metres = (m: number) => `${m} m`;

test('a day with nothing open needs no look', () => {
    assert.deepEqual(reviewNotes({}, metres), []);
    assert.deepEqual(reviewNotes({ review: [], metadata: { geo_in: { checked: true, inside: false, distance_m: 900 } } }, metres), []);
    assert.deepEqual(reviewNotes({ review: [], metadata: null }, metres), []);
});

test('a flagged day says why it was flagged', () => {
    const why = (metadata: Record<string, unknown>) => reviewNotes({ review: ['flagged'], metadata }, metres)[0].detail;
    assert.equal(why({ geo_in: { checked: true, inside: false, distance_m: 900, site_name: 'Main shop' } }), 'Clocked in 900 m from Main shop.');
    assert.equal(why({ geo_in: { checked: true, inside: true }, geo_out: { checked: true, inside: false, distance_m: 450 } }), 'Clocked out 450 m from the work site.');
    assert.match(why({ geo_in: { checked: false } }), /no work site is set up/);
    assert.match(why({ photo_missing: true }), /without the photo/);
    assert.equal(why({}), 'The clock-in was flagged.');
});

test('a day can have both a flag and no clock-out', () => {
    assert.deepEqual(
        reviewNotes({ review: ['flagged', 'no_clock_out'] }, metres).map((n) => n.key),
        ['flagged', 'no_clock_out']
    );
});

test('the clock-in card tells what was found', () => {
    assert.deepEqual(clockOutcome({ fence: { checked: true, inside: true, site_name: 'Main shop' }, flagged: false }, metres), { tone: 'ok', text: 'Inside Main shop.' });
    assert.deepEqual(clockOutcome({ fence: { checked: true, inside: false, distance_m: 900, site_name: 'Main shop' }, flagged: true }, metres), {
        tone: 'warn',
        text: '900 m from Main shop. Your manager will check this day.'
    });
    // A place nobody compared with anything is never called a distance.
    assert.deepEqual(clockOutcome({ fence: { checked: false, inside: false, distance_m: 0 }, flagged: true }, metres), { tone: 'warn', text: 'No work site is set up yet. Your manager will check this day.' });
    assert.equal(clockOutcome({ fence: { checked: false, inside: false, distance_m: 0 }, flagged: false }, metres), null);
    assert.equal(clockOutcome({ fence: null, flagged: false }, metres), null);
    // Field staff work anywhere.
    assert.deepEqual(clockOutcome({ fence: { checked: true, inside: false, distance_m: 900 }, flagged: false }, metres), { tone: 'ok', text: '900 m from your work site.' });
});
