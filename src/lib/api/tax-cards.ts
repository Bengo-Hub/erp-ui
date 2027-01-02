/** Yearly tax deduction cards, P9 (erp-api /hrm/payroll/tax-cards). */

import { apiClient } from '@/lib/api/client';
import { type ListParams, type Paginated } from '@/lib/api/drf';
import { type PayEmailEntry, type PayEmailOrder, type PayEmailResult } from '@/lib/api/pay-emails';

const BASE = '/hrm/payroll/tax-cards';

/** Where the figures of a month come from. Empty: nothing was paid, or the month is not over. */
export type MonthSource = 'payslip' | 'entered' | 'not_paid' | 'missing' | 'waiting' | '';

/** The columns of KRA's card, A to O. */
export interface TaxCardAmounts {
    basic: string;
    benefits: string;
    quarters: string;
    gross: string;
    pension_share: string;
    /** NSSF included. */
    pension: string;
    pension_limit: string;
    housing_levy: string;
    shif: string;
    medical: string;
    interest: string;
    deductions: string;
    chargeable: string;
    tax: string;
    personal_relief: string;
    insurance_relief: string;
    paye: string;
    disability_exempt: string;
}

export interface TaxCardMonth extends TaxCardAmounts {
    /** 1 to 12 */
    month: number;
    source: MonthSource;
}

export interface TaxCard {
    employee_id: string;
    employee_name: string;
    employee_number: string;
    kra_pin: string;
    year: number;
    months: TaxCardMonth[];
    total: TaxCardAmounts;
    /** Things HR should look at. They do not hold the card back. */
    checks: string[] | null;
    missing_months: number[];
    waiting_months: number[];
    ready: boolean;
    not_ready?: string;
    /** The card only waits for the KRA PIN of the company. */
    no_employer_pin?: boolean;
    /** When the person said that the return is filed. */
    filed_at: string | null;
}

/** A card in HR's list, with the last email about it. */
export interface TaxCardRow extends TaxCard {
    email: string;
    last_email: PayEmailEntry | null;
    last_reminder: PayEmailEntry | null;
}

export interface TaxCardList extends Paginated<TaxCardRow> {
    year: number;
    counts: Record<'ready' | 'missing' | 'waiting' | 'employer' | 'open' | 'filed' | 'no_email', number>;
    /** The day the complete cards go out by themselves, and the last day to file. */
    send_from: string;
    filing_deadline: string;
}

/** One card with the years there is pay for. `card` is null for a year without pay. */
export interface TaxCardAnswer {
    card: TaxCard | null;
    year: number;
    years: number[];
    filing_deadline: string;
}

/** What HR fills in for a month. */
export interface TaxCardEntry {
    not_paid?: boolean;
    basic?: number;
    benefits?: number;
    quarters?: number;
    pension?: number;
    housing_levy?: number;
    shif?: number;
    medical?: number;
    interest?: number;
    insurance_relief?: number;
    paye?: number;
}

/** The months by number; null empties one. */
export interface PersonMonths {
    employee_id: string;
    months: Record<number, TaxCardEntry | null>;
}

export const taxCardsApi = {
    list: (year: string, params?: ListParams) => apiClient.get<TaxCardList>(BASE, { ...params, year }),
    one: (employeeId: string, year: string) => apiClient.get<TaxCardAnswer>(`${BASE}/${employeeId}`, { year }),
    pdf: (employeeId: string, year: string) => apiClient.getBlob(`${BASE}/${employeeId}/pdf`, `p9-${year}.pdf`, { year }),
    mine: (year: string) => apiClient.get<TaxCardAnswer>(`${BASE}/me`, year ? { year } : undefined),
    myPdf: (year: string) => apiClient.getBlob(`${BASE}/me/pdf`, `p9-${year}.pdf`, { year }),
    markFiled: (year: number, filed: boolean) => apiClient.post<{ year: number; filed: boolean }>(`${BASE}/me/filed`, { year, filed }),
    saveMonths: (year: number, people: PersonMonths[]) => apiClient.put<{ data: TaxCard[]; year: number }>(`${BASE}/earlier-months`, { year, people }),
    /** Sends the cards of a year. The items name people, not papers. */
    send: (year: number, { items, ...order }: PayEmailOrder) => apiClient.post<PayEmailResult>(`${BASE}/send`, { ...order, year, kind: items[0]?.kind, employee_ids: items.map((i) => i.id) })
};
