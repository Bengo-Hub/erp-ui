/** Expense claims: what the list and the forms make of a claim. */

import type { Claim } from './api/payroll';
import { plainText } from './pay-records.ts';

export const CLAIM_TYPES = [
    { value: 'reimbursement', label: 'Reimbursement', next: 'Save, then add each expense with its receipt.' },
    { value: 'mileage', label: 'Mileage', next: 'Save, then add each trip with its distance and rate.' },
    { value: 'per_diem', label: 'Per diem', next: '' },
    { value: 'other', label: 'Other', next: 'Save, then add each expense with its receipt.' }
];

export const claimTypeLabel = (type?: string) => CLAIM_TYPES.find((t) => t.value === type)?.label ?? 'Other';

export type ClaimStatus = 'pending' | 'approved' | 'paid';

/** The statuses as the API filters them, with their names on screen. */
export const CLAIM_STATUSES: { value: ClaimStatus; label: string }[] = [
    { value: 'pending', label: 'Waiting' },
    { value: 'approved', label: 'Approved' },
    { value: 'paid', label: 'Paid' }
];

export const claimStatus = (c: Pick<Claim, 'status'>): ClaimStatus => CLAIM_STATUSES.find((s) => s.value === c.status)?.value ?? 'pending';
export const claimStatusLabel = (c: Pick<Claim, 'status'>) => CLAIM_STATUSES.find((s) => s.value === claimStatus(c))?.label ?? '';

/** An approved claim is booked in finance and goes on a payslip, so only a waiting one changes. */
export const canChangeClaim = (c: Pick<Claim, 'status'>) => claimStatus(c) === 'pending';

/** Whether the claim is about the signed-in person (`me` is their employee id). */
export const isOwnClaim = (c: Pick<Claim, 'employee_id'>, me?: string) => !!me && c.employee_id === me;

/** Nobody approves their own claim, and payroll skips a claim without an amount. */
export const canApproveClaim = (c: Pick<Claim, 'status' | 'amount' | 'employee_id'>, me?: string) => canChangeClaim(c) && Number(c.amount) > 0 && !isOwnClaim(c, me);

/** Claims raised by another service name their source. */
const SOURCES: Record<string, string> = { logistics: 'a logistics trip' };

/** "From a logistics trip, 2 days, 340 km". */
export function claimSource(c: Pick<Claim, 'source' | 'source_details'>): string {
    if (!c.source) return '';
    const { days, distance_km } = c.source_details ?? {};
    return [`From ${SOURCES[c.source] ?? c.source}`, days && `${days} ${days === 1 ? 'day' : 'days'}`, distance_km && `${distance_km} km`].filter(Boolean).join(', ');
}

/** How the employee gets the money, once the claim is approved. */
export function claimPayment(c: { claim_type?: string; taxable?: boolean }): string {
    if (c.taxable) return 'Paid with the next payslip and taxed like pay.';
    if (c.claim_type === 'per_diem') return 'Paid with the next payslip. Only the part above the tax-free amount per day is taxed.';
    return 'Paid with the next payslip, without tax. Finance can also pay it earlier with a voucher.';
}

export interface ClaimForm {
    employee_id: string;
    claim_type: string;
    category: string;
    date: string; // YYYY-MM-DD
    project_id: string;
    cost_center_id: string;
    taxable: boolean;
    description: string;
    /** Per diem only. */
    days: string;
    rate: string;
}

const typed = (value?: string | number) => (Number(value) ? String(Number(value)) : '');

export function claimFormOf(claim: Claim | null, today: string): ClaimForm {
    return {
        employee_id: claim?.employee_id ?? '',
        claim_type: claim?.claim_type || CLAIM_TYPES[0].value,
        // The API fills an empty category with the type.
        category: claim?.category && claim.category !== claim.claim_type ? claim.category : '',
        date: claim ? (claim.date ?? '') : today,
        project_id: claim?.project_id ?? '',
        cost_center_id: claim?.cost_center_id ?? '',
        taxable: !!claim?.taxable,
        description: plainText(claim?.description),
        days: typed(claim?.days ?? claim?.source_details?.days),
        rate: typed(claim?.daily_rate ?? claim?.source_details?.daily_rate)
    };
}

/** Days times the daily rate, or nothing while one of them is missing. */
const perDiem = (form: ClaimForm) => (form.claim_type === 'per_diem' ? Number(form.days) * Number(form.rate) : 0);

/** What the claim comes to: a per diem follows the form, the others the lines the API added up. */
export const claimTotal = (form: ClaimForm, saved?: string | number) => perDiem(form) || Number(saved ?? 0);

/** What still has to be filled in, or nothing when the claim can be saved. */
export function claimProblem(form: ClaimForm, saved?: string | number): string | null {
    if (!form.employee_id) return 'Choose the employee.';
    if (!form.date) return 'Choose the date.';
    // An older per diem holds its total only, so it may stay without days and rate.
    const untouched = Number(saved) > 0 && !form.days && !form.rate;
    if (form.claim_type === 'per_diem' && !(perDiem(form) > 0) && !untouched) return 'Enter the days and the daily rate.';
    return null;
}

/** The employee and the type of a saved claim stay, and its lines make the amount. */
export function claimBody(form: ClaimForm, isNew: boolean): Partial<Claim> {
    const total = perDiem(form);
    return {
        ...(isNew && { employee_id: form.employee_id, claim_type: form.claim_type, amount: '0' }),
        category: form.category.trim() || form.claim_type,
        date: form.date,
        // Sent when empty as well, which is how a project or cost centre is taken off a claim.
        project_id: form.project_id,
        cost_center_id: form.cost_center_id,
        taxable: form.taxable,
        description: form.description.trim(),
        ...(total > 0 && { amount: total.toFixed(2), days: Number(form.days), daily_rate: form.rate })
    };
}
