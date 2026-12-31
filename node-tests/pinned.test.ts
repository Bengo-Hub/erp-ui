import assert from 'node:assert/strict';
import test from 'node:test';

import { pinnedCells } from '../src/lib/pinned.ts';

test('pinned columns stand next to each other, the others scroll', () => {
    const [name, gross, tax, bonus, net] = pinnedCells([{ side: 'left', width: 12 }, { side: 'left', width: 10 }, undefined, { side: 'right', width: 8 }, { side: 'right', width: 9 }]);
    assert.equal(name?.style.left, '0rem');
    assert.equal(gross?.style.left, '12rem');
    assert.equal(tax, undefined);
    assert.equal(bonus?.style.right, '9rem');
    assert.equal(net?.style.right, '0rem');
    assert.equal(net?.style.left, undefined);
    assert.equal(gross?.style.minWidth, '10rem');
});

test('only the first column stays on a phone', () => {
    const cells = pinnedCells([{ side: 'left', width: 12 }, { side: 'left', width: 10 }, { side: 'right', width: 9 }]);
    assert.deepEqual(
        cells.map((c) => c?.className.split(' ')[0]),
        ['sticky', 'md:sticky', 'md:sticky']
    );
});

test('a line marks both ends of the scrolling part', () => {
    const [name, gross, , net] = pinnedCells([{ side: 'left', width: 12 }, { side: 'left', width: 10 }, undefined, { side: 'right', width: 9 }]);
    assert.ok(!name?.className.includes('shadow'));
    assert.ok(gross?.className.includes('inset_-1px'));
    assert.ok(net?.className.includes('inset_1px'));
});
