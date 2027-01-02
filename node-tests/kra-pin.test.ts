import assert from 'node:assert/strict';
import { test } from 'node:test';

import { companyPinProblem, tidyPin } from '../src/lib/kra-pin.ts';

test('the KRA PIN of a company', () => {
    for (const [pin, want] of [
        [undefined, 'missing'],
        ['  ', 'missing'],
        ['P000000001X', null],
        ['a000 000 001 z', null],
        ['P00000001X', 'wrong'],
        ['X000000001P', 'wrong'],
        ['P0000000012', 'wrong']
    ] as const) {
        assert.equal(companyPinProblem(pin), want, String(pin));
    }
    assert.equal(tidyPin(' p000 000001x '), 'P000000001X');
});
