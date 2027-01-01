import type { StaffLogin } from './api/employees.ts';
import type { FilterOption } from './filters.ts';

export type LoginState = 'open' | 'linked' | 'removed';

/** Where a login can stand, the ones that need somebody first. */
export const LOGIN_STATES: (FilterOption & { value: LoginState })[] = [
    { value: 'open', label: 'Without a staff record' },
    { value: 'linked', label: 'With a staff record' },
    { value: 'removed', label: 'Taken off the staff list' }
];

export const loginState = (login: StaffLogin): LoginState => (login.employee ? 'linked' : login.removed ? 'removed' : 'open');

/** How many logins stand where. */
export function countLogins(logins: StaffLogin[]): Record<LoginState, number> {
    const counts = { open: 0, linked: 0, removed: 0 };
    for (const login of logins) counts[loginState(login)]++;
    return counts;
}

/** The logins a search and a state leave. The search looks at the login and at the person it belongs to. */
export function filterLogins(logins: StaffLogin[], { search = '', state = '' }: { search?: string; state?: string }): StaffLogin[] {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return logins.filter((login) => {
        if (state && loginState(login) !== state) return false;
        const text = [login.name, login.email, login.employee?.name, login.employee?.employee_number].join(' ').toLowerCase();
        return words.every((word) => text.includes(word));
    });
}

/** "Cashier, floor supervisor". The customer role says nothing about the work of a person. */
export function rolesText(roles: string[] | null | undefined): string {
    const text = (roles ?? [])
        .filter((role) => role !== 'customer')
        .map((role) => role.replaceAll('_', ' '))
        .join(', ');
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/** What is known about a login without a record, in a sentence. */
export function loginHint({ employee, suggested, removed }: StaffLogin): string {
    if (employee) return '';
    const gone = removed ? 'The record of this login was taken off the staff list. ' : '';
    if (!suggested) return gone || 'Nobody on the staff list has this name or email address.';
    return gone + (suggested.has_login ? `${suggested.name} has the same name and already uses another login.` : `This looks like ${suggested.name}.`);
}
