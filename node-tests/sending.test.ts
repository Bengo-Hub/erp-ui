// The button of a request says whether sending it also approves it.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { sendingWords, sentText } from '../src/lib/sending.ts';

test('only somebody who may approve, and not for themselves, is offered to approve', () => {
    assert.equal(sendingWords(true, false).button, 'Save and approve');
    assert.match(sendingWords(true, false).note, /counts at once/);
    assert.equal(sendingWords(true, true).button, 'Send for approval');
    assert.match(sendingWords(true, true).note, /somebody else/);
    assert.deepEqual(sendingWords(false, false), { button: 'Send for approval', note: '' });
});

test('the message follows what the API answered, not what was expected', () => {
    assert.equal(sentText('Correction', 'approved'), 'Correction saved and approved');
    assert.equal(sentText('Correction', 'pending'), 'Correction sent. It waits for approval now.');
    assert.equal(sentText('Leave request'), 'Leave request sent. It waits for approval now.');
});
