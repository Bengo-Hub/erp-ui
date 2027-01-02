// The steps to a page never link to an address without a page.
// Run from the app folder: node --experimental-strip-types --test node-tests/*.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { crumbsOf, SECTIONS_WITHOUT_PAGE } from '../src/lib/breadcrumbs.ts';

/** The pages below an organisation, as paths such as "hrm/employees". The sign-in pages show no steps. */
const pages = (readdirSync(join('src', 'app', '[orgSlug]'), { recursive: true }) as string[])
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => file.endsWith('/page.tsx') && !file.startsWith('auth/'))
    .map((file) => file.slice(0, -'/page.tsx'.length));

test('sections without a page are the ones on the list', () => {
    const sections = pages.flatMap((page) =>
        page
            .split('/')
            .slice(0, -1)
            .map((_, i, parts) => parts.slice(0, i + 1).join('/'))
    );
    const missing = new Set(sections.filter((section) => !pages.includes(section)));
    assert.deepEqual([...missing].sort(), [...SECTIONS_WITHOUT_PAGE].sort());
});

test('a section without a page is plain text, the page itself too', () => {
    assert.deepEqual(crumbsOf('payroll/bank-files'), [
        { path: 'payroll', label: 'Payroll', link: false },
        { path: 'payroll/bank-files', label: 'Bank Files', link: false }
    ]);
    assert.deepEqual(
        crumbsOf('hrm/employees/3249deeb-4136-4ca4-905e-8b8a4e7a3b44').map((c) => [c.label, c.link]),
        [
            ['Hrm', true],
            ['Employees', true],
            ['Details', false]
        ]
    );
    assert.deepEqual(crumbsOf(''), []);
});
