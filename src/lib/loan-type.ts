/** Interest on staff loans, and the usual terms a loan type gives to a new loan. */

import type { InterestMethod, InterestPeriod, LoanType } from './api/payroll-settings';

export const INTEREST_METHODS: { value: InterestMethod; label: string; short: string }[] = [
    { value: 'none', label: 'No interest', short: '' },
    { value: 'flat', label: 'On the full amount lent (flat)', short: 'of the full amount lent' },
    { value: 'reducing', label: 'On what is still owed (reducing balance)', short: 'of what is still owed' }
];

export const INTEREST_PERIODS: { value: InterestPeriod; label: string }[] = [
    { value: 'year', label: 'a year' },
    { value: 'month', label: 'a month' },
    { value: 'once', label: 'once, for the whole loan' }
];

export interface Interest {
    method: InterestMethod;
    /** Percent, as typed. */
    rate: string;
    period: InterestPeriod;
}

/** A reducing balance needs a rate for a time, so it cannot be charged once. */
export const periodsFor = (method: InterestMethod) => INTEREST_PERIODS.filter((p) => method === 'flat' || p.value !== 'once');
export const withMethod = (i: Interest, method: InterestMethod): Interest => ({ ...i, method, period: method === 'reducing' && i.period === 'once' ? 'month' : i.period });

/** 12.00 is shown as 12, and nothing set as an empty field. */
export const filled = (n?: string | number) => (Number(n) ? String(Number(n)) : '');

/** The most monthly payments the API takes. */
const MOST_PAYMENTS = 600;

export interface LoanTypeForm extends Interest {
    title: string;
    account_code: string;
    /** Usual number of monthly payments; empty when it differs. */
    installments: string;
    fringe_benefit: boolean;
    is_active: boolean;
}

/** Fringe benefit tax is off until the company chooses it. */
export const loanTypeFormOf = (t?: LoanType): LoanTypeForm => ({
    title: t?.title ?? '',
    account_code: t?.account_code ?? '',
    method: t?.interest_method ?? 'none',
    rate: filled(t?.interest_rate),
    period: t?.interest_period ?? 'year',
    installments: filled(t?.installments),
    fringe_benefit: t?.fringe_benefit ?? false,
    is_active: t?.is_active ?? true
});

export function loanTypeProblem(f: LoanTypeForm): string | null {
    if (!f.title.trim()) return 'Enter the name.';
    if (f.method !== 'none' && !(Number(f.rate) > 0 && Number(f.rate) <= 100)) return 'Enter an interest rate between 0 and 100, or choose no interest.';
    const months = Number(f.installments || 0);
    if (!Number.isInteger(months) || months < 0 || months > MOST_PAYMENTS) return `The monthly payments must be a whole number up to ${MOST_PAYMENTS}.`;
    return null;
}

export const loanTypeBody = (f: LoanTypeForm): Partial<LoanType> => ({
    title: f.title.trim(),
    account_code: f.account_code.trim(),
    interest_method: f.method,
    interest_rate: f.method === 'none' ? '0' : f.rate,
    interest_period: f.period,
    installments: Number(f.installments || 0),
    fringe_benefit: f.fringe_benefit,
    is_active: f.is_active
});

/** "12% a year of what is still owed", or "No interest". */
export function interestText(t: Pick<LoanType, 'interest_method' | 'interest_rate' | 'interest_period'>): string {
    const method = INTEREST_METHODS.find((m) => m.value === t.interest_method);
    if (!method?.short || !Number(t.interest_rate)) return 'No interest';
    const period = t.interest_period === 'once' ? 'once' : (INTEREST_PERIODS.find((p) => p.value === t.interest_period)?.label ?? 'a year');
    return `${Number(t.interest_rate)}% ${period}, ${method.short}`;
}
