/** Staff purchases: names on screen, and what the form needs. */

import type { StaffPurchase, StaffPurchaseInput, StaffPurchaseStatus } from './api/payroll-staff-purchases';

export const PURCHASE_STATUSES: { value: StaffPurchaseStatus; label: string }[] = [
    { value: 'active', label: 'Being recovered' },
    { value: 'settled', label: 'Recovered' },
    { value: 'cancelled', label: 'Cancelled' }
];

export const purchaseStatusLabel = (row: Pick<StaffPurchase, 'status'>) => PURCHASE_STATUSES.find((s) => s.value === row.status)?.label ?? row.status;

export const fromTill = (row: Pick<StaffPurchase, 'origin'>) => row.origin !== 'manual';

/** Where it was recorded, with the number of the sale at the till. */
export function purchaseSource(row: Pick<StaffPurchase, 'origin' | 'pos_reference'>): string {
    if (!fromTill(row)) return 'Recorded by HR';
    return `${row.origin === 'layaway' ? 'Till, layaway' : 'Till, credit sale'}${row.pos_reference ? ` ${row.pos_reference}` : ''}`;
}

/** Until payroll has taken a part. A purchase made at the till can only be returned there. */
export const canEditPurchase = (row: Pick<StaffPurchase, 'locked' | 'status'>) => !row.locked && row.status === 'active';
export const canDeletePurchase = (row: Pick<StaffPurchase, 'locked' | 'status' | 'origin' | 'on_payslip'>) => canEditPurchase(row) && !fromTill(row) && !row.on_payslip;

/** The API's limits. The text has to fit on the payslip. */
export const MAX_DESCRIPTION = 120;
export const MAX_MONTHS = 60;

export interface PurchaseForm {
    employee_id: string;
    description: string;
    amount: string;
    purchased_on: string; // YYYY-MM-DD
    recover_from: string; // YYYY-MM
    months: string;
}

export function purchaseFormOf(row: StaffPurchase | null, today: string): PurchaseForm {
    if (!row) return { employee_id: '', description: '', amount: '', purchased_on: today, recover_from: today.slice(0, 7), months: '1' };
    return {
        employee_id: row.employee_id,
        description: row.description,
        amount: String(Number(row.amount)),
        purchased_on: row.purchased_on,
        recover_from: row.recover_from,
        months: String(row.installments)
    };
}

/** The form with another day of purchase. Payroll cannot take it before the month it was bought in. */
export function withPurchaseDay(form: PurchaseForm, purchased_on: string): PurchaseForm {
    const month = purchased_on.slice(0, 7);
    return { ...form, purchased_on, recover_from: month > form.recover_from ? month : form.recover_from };
}

/** What still has to be filled in, or nothing when the purchase can be saved. */
export function purchaseProblem(form: PurchaseForm): string | null {
    const months = Number(form.months);
    if (!form.employee_id) return 'Choose the employee.';
    if (!form.description.trim()) return 'Write what was bought.';
    if (!(Number(form.amount) > 0)) return 'Enter the amount.';
    if (!form.purchased_on) return 'Choose the day of the purchase.';
    if (!form.recover_from) return 'Choose the first payroll month.';
    if (form.recover_from < form.purchased_on.slice(0, 7)) return 'The payroll month cannot be before the purchase.';
    if (!Number.isInteger(months) || months < 1 || months > MAX_MONTHS) return `Take it back over 1 to ${MAX_MONTHS} months.`;
    return null;
}

export const purchaseBody = ({ months, ...form }: PurchaseForm): StaffPurchaseInput => ({ ...form, description: form.description.trim(), installments: Number(months) });
