import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DATE_FORMATS, restartsFor, sampleNumber } from '../src/lib/document-numbers.ts';

const format = { prefix: 'ACME', separator: '/', date_format: 'YYYY', padding: 3, reset_freq: 'yearly' };

test('a number in every date format', () => {
    const numbers = DATE_FORMATS.map((d) => sampleNumber({ ...format, date_format: d.value }, 7, '2027-01-05'));
    assert.deepEqual(numbers, ['ACME/007', 'ACME/2027/007', 'ACME/0127/007', 'ACME/270105/007', 'ACME/20270105/007', 'ACME/050127/007']);
});

test('parts that are left out leave no separator behind', () => {
    assert.equal(sampleNumber({ ...format, prefix: ' ', date_format: '', padding: 0 }, 12, '2027-01-05'), '12');
});

test('numbers start again only as often as their date changes', () => {
    const values = (date: string) => restartsFor(date).map((r) => r.value);
    assert.deepEqual(values(''), ['never']);
    assert.deepEqual(values('YYYY'), ['never', 'yearly']);
    assert.deepEqual(values('MMYY'), ['never', 'yearly', 'monthly']);
    assert.deepEqual(values('YYMMDD'), ['never', 'yearly', 'monthly', 'daily']);
});
