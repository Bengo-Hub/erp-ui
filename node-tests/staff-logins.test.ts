import assert from 'node:assert/strict';
import { test } from 'node:test';

import { countLogins, filterLogins, loginHint, loginState, rolesText } from '../src/lib/staff-logins.ts';

const person = (name: string, has_login: boolean) => ({ id: name, name, employee_number: 'DEMO/2027/001', has_login });
const login = (name: string, more = {}) => ({ user_id: name, name, email: `${name.split(' ')[0].toLowerCase()}@demo.test`, roles: ['cashier'], removed: false, ...more });
const linked = login('Asha Demo', { employee: person('Asha Otieno', true) });
const open = login('Musa Demo', { suggested: person('Musa Demo', false) });
const removed = login('Baraka Demo', { removed: true });

test('a login stands with its record, without one, or off the list', () => {
    assert.deepEqual([linked, open, removed].map(loginState), ['linked', 'open', 'removed']);
    assert.deepEqual(countLogins([linked, open, removed, open]), { open: 2, linked: 1, removed: 1 });
});

test('the search finds the login and the person it belongs to', () => {
    const all = [linked, open, removed];
    assert.deepEqual(filterLogins(all, { search: 'otieno' }), [linked]);
    assert.deepEqual(filterLogins(all, { search: 'MUSA demo.test' }), [open]);
    assert.deepEqual(filterLogins(all, { search: 'demo', state: 'removed' }), [removed]);
    assert.equal(filterLogins(all, {}).length, 3);
});

test('a login without a record says who it may be', () => {
    assert.equal(loginHint(linked), '');
    assert.equal(loginHint(open), 'This looks like Musa Demo.');
    assert.equal(loginHint(login('Musa Demo', { suggested: person('Musa Demo', true) })), 'Musa Demo has the same name and already uses another login.');
    assert.match(loginHint(removed), /taken off the staff list/);
    assert.match(loginHint(login('New Demo')), /^Nobody on the staff list/);
});

test('roles read as words', () => {
    assert.equal(rolesText(['floor_supervisor', 'customer', 'cashier']), 'Floor supervisor, cashier');
    assert.equal(rolesText(null), '');
});
