/** Salary advances and losses or damages: what the list and the form make of a record. */

import type { PayRecord, PayRecordInput, PayRecordKind } from './api/payroll';

/** What each list is called on screen. */
export const PAY_RECORD_KINDS: Record<PayRecordKind, { title: string; subtitle: string; one: string; noun: string; plural: string; dateLabel: string }> = {
    advances: {
        title: 'Salary Advances',
        subtitle: 'Pay given before payday. Payroll takes it back from the next payslips.',
        one: 'Advance',
        noun: 'advance',
        plural: 'advances',
        dateLabel: 'Date given'
    },
    'losses-damages': {
        title: 'Losses & Damages',
        subtitle: 'Lost or damaged goods an employee pays for. Payroll takes the amount from the next payslips.',
        one: 'Loss or damage',
        noun: 'loss or damage',
        plural: 'losses and damages',
        dateLabel: 'Date it happened'
    }
};

export type PayRecordStatus = 'pending' | 'scheduled' | 'recovered' | 'disapproved';

/** The statuses as the API filters them, with their names on screen. */
export const PAY_RECORD_STATUSES: { value: PayRecordStatus; label: string }[] = [
    { value: 'pending', label: 'Waiting' },
    { value: 'scheduled', label: 'Scheduled' },
    { value: 'recovered', label: 'Recovered' },
    { value: 'disapproved', label: 'Declined' }
];

/** Payroll switches an approved record off once the whole amount is recovered. */
export function payRecordStatus(row: Pick<PayRecord, 'approved' | 'is_active'>): PayRecordStatus {
    if (row.approved) return row.is_active === false ? 'recovered' : 'scheduled';
    return row.is_active === false ? 'disapproved' : 'pending';
}

export const payRecordStatusLabel = (row: Pick<PayRecord, 'approved' | 'is_active'>) => PAY_RECORD_STATUSES.find((s) => s.value === payRecordStatus(row))?.label ?? '';

/** What payroll still has to take. */
export const leftToRecover = (row: Pick<PayRecord, 'amount' | 'amount_repaid'>) => Math.max(0, Number(row.amount ?? 0) - Number(row.amount_repaid ?? 0));

/** A record payroll took money for stays, so the payslips keep their history. */
export const canDeletePayRecord = (row: Pick<PayRecord, 'amount_repaid'>) => !(Number(row.amount_repaid) > 0);

const ENTITIES: Record<string, string> = { nbsp: ' ', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", amp: '&' };

/** The text of a note. Older notes were written in a text editor and hold HTML. */
export function plainText(note?: string | null): string {
    return (note ?? '')
        .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr)>/gi, ' ')
        .replace(/<\/?[a-z][^>]*>/gi, '')
        .replace(/&(nbsp|lt|gt|quot|#39|apos|amp);/gi, (_, name: string) => ENTITIES[name.toLowerCase()])
        .replace(/\s+/g, ' ')
        .trim();
}

export const payRecordReason = (row: Pick<PayRecord, 'reason' | 'description'>) => plainText(row.reason || row.description);

export interface PayRecordForm {
    employee_id: string;
    amount: string;
    date: string; // YYYY-MM-DD
    months: string;
    reason: string;
}

export function payRecordFormOf(row: PayRecord | null, today: string): PayRecordForm {
    if (!row) return { employee_id: '', amount: '', date: today, months: '1', reason: '' };
    return {
        employee_id: row.employee_id,
        amount: String(Number(row.amount) || ''),
        date: (row.date ?? '').slice(0, 10),
        months: String(row.no_of_installments || 1),
        reason: payRecordReason(row)
    };
}

/** What still has to be filled in, or nothing when the record can be saved. */
export function payRecordProblem(form: PayRecordForm, repaid = 0): string | null {
    if (!form.employee_id) return 'Choose the employee.';
    if (!(Number(form.amount) > 0)) return 'Enter the amount.';
    if (Number(form.amount) < repaid) return 'The amount cannot be lower than what payroll has already recovered.';
    if (!form.date) return 'Choose the date.';
    if (!(Number(form.months) >= 1) || !Number.isInteger(Number(form.months))) return 'Enter in how many months payroll takes it back.';
    return null;
}

/** The API takes the amount as text. The employee of a saved record stays. */
export const payRecordBody = (form: PayRecordForm): PayRecordInput => ({
    employee_id: form.employee_id,
    amount: form.amount,
    date: form.date,
    reason: form.reason.trim(),
    no_of_installments: Number(form.months)
});

/**
 * What saving does. Whoever may record it may approve it too, so a new record is approved at once,
 * except one about the person who saves it.
 */
export function payRecordSaving(isNew: boolean, aboutMe: boolean): { button: string; note: string } {
    if (isNew) return aboutMe ? { button: 'Send for approval', note: 'This is about you, so somebody else has to approve it.' } : { button: 'Create and approve', note: 'Saving also approves it, so payroll takes it from the next run.' };
    return { button: 'Save changes', note: aboutMe ? 'This is about you, so somebody else has to approve it again after a change.' : '' };
}

/** What the person who saved is told. */
export function payRecordSaved(noun: string, row: Pick<PayRecord, 'approved' | 'is_active'>, isNew: boolean): string {
    if (payRecordStatus(row) === 'pending') return `${noun} saved. Somebody else has to approve it.`;
    return isNew ? `${noun} saved and approved` : `${noun} saved`;
}
