/** Payment vouchers for consultants outside the monthly run: names on screen, and what the form needs. */

import type { ConsultantVoucher, ConsultantVoucherInput, WhtRates } from './api/payroll';

/** A new voucher is a draft until somebody approves it. */
export const VOUCHER_STATUSES = [
    { value: 'draft', label: 'Waiting' },
    { value: 'approved', label: 'Approved' },
    { value: 'paid', label: 'Paid' }
];

/** Approving puts the voucher in the books and pays it, so it stays as it is. */
export const isBooked = (v: Pick<ConsultantVoucher, 'status'>) => v.status === 'approved' || v.status === 'paid';

export const voucherStatusLabel = (v: Pick<ConsultantVoucher, 'status'>) => VOUCHER_STATUSES.find((s) => s.value === v.status)?.label ?? 'Waiting';

export interface VoucherForm {
    employee_id: string;
    title: string;
    period: string; // YYYY-MM
    gross_amount: string;
    deductions_amount: string;
    is_resident: boolean;
    project_id: string;
}

export const newVoucherForm = (month: string): VoucherForm => ({ employee_id: '', title: '', period: month, gross_amount: '', deductions_amount: '', is_resident: true, project_id: '' });

const number = (text: string) => Number(text) || 0;

/** What the voucher pays: the API works out the same when it is saved. */
export function voucherPay(form: VoucherForm, rates: WhtRates): { rate: number; tax: number; net: number } {
    const rate = number(form.is_resident ? rates.resident_rate : rates.non_resident_rate);
    const tax = Math.round(number(form.gross_amount) * rate) / 100;
    return { rate, tax, net: number(form.gross_amount) - tax - number(form.deductions_amount) };
}

/** What still has to be filled in, or nothing when the voucher can be saved. */
export function voucherProblem(form: VoucherForm, rates: WhtRates | undefined): string | null {
    if (!form.employee_id) return 'Choose the consultant.';
    if (!(number(form.gross_amount) > 0)) return 'Enter the fee.';
    if (!form.period) return 'Choose the month.';
    if (number(form.deductions_amount) < 0) return 'The deductions cannot be below zero.';
    if (rates && voucherPay(form, rates).net <= 0) return 'The deductions leave nothing to pay.';
    return null;
}

export const voucherBody = (form: VoucherForm): ConsultantVoucherInput => ({ ...form, title: form.title.trim(), deductions_amount: form.deductions_amount || '0' });
