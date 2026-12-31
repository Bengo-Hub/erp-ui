import assert from 'node:assert/strict';
import { test } from 'node:test';

import { deductionsNote } from '../src/lib/attendance-pay.ts';

test('a company paid by attendance only reviews late arrivals', () => {
    assert.match(deductionsNote('attendance'), /by itself.*only penalties for late arrival/);
});

test('a company with a fixed pay reviews absent days too', () => {
    assert.match(deductionsNote('fixed'), /same every month.*absent days wait on this page/);
});
