/** Leaving the company: exits, clearance, final pay, interview and certificate (erp-api /hrm/exits). */

import { apiClient } from '@/lib/api/client';
import { type ListParams, type Paginated } from '@/lib/api/drf';
import { type PaySummary } from '@/lib/api/payroll';
import { type Person } from '@/lib/api/people';

const EXITS = '/hrm/exits';

export type ExitKind = 'resignation' | 'termination' | 'dismissal' | 'redundancy' | 'contract_end' | 'probation_end' | 'retirement' | 'mutual_agreement' | 'death';
export type ExitStatus = 'requested' | 'open' | 'closed' | 'cancelled';
export type FinalPayState = 'not_confirmed' | 'confirmed' | 'on_payslip';
export type ClearanceStatus = 'pending' | 'cleared' | 'not_needed';

export const EXIT_KINDS: { value: ExitKind; label: string }[] = [
    { value: 'resignation', label: 'Resignation' },
    { value: 'termination', label: 'Termination with notice' },
    { value: 'dismissal', label: 'Summary dismissal' },
    { value: 'redundancy', label: 'Redundancy' },
    { value: 'contract_end', label: 'End of contract' },
    { value: 'probation_end', label: 'Ended during probation' },
    { value: 'retirement', label: 'Retirement' },
    { value: 'mutual_agreement', label: 'Mutual agreement' },
    { value: 'death', label: 'Death' }
];
export const EXIT_KIND_LABELS = Object.fromEntries(EXIT_KINDS.map((k) => [k.value, k.label])) as Record<string, string>;

export const EXIT_STATUS_LABELS: Record<string, string> = {
    requested: 'Resignation pending',
    open: 'In progress',
    closed: 'Closed',
    cancelled: 'Cancelled'
};

export const FINAL_PAY_LABELS: Record<string, string> = {
    not_confirmed: 'Not confirmed',
    confirmed: 'Confirmed, on the next payroll',
    on_payslip: 'On a payslip'
};

export interface ExitRow {
    id: string;
    employee: Person;
    kind: ExitKind;
    status: ExitStatus;
    notice_date?: string;
    last_working_day: string;
    reason?: string;
    cancel_reason?: string;
    requested_by_employee: boolean;
    clearance_total: number;
    clearance_done: number;
    final_pay_state: FinalPayState;
    closed_at?: string;
    created_at: string;
}

export interface ClearancePoint {
    id: string;
    exit_id: string;
    area: string;
    title: string;
    status: ClearanceStatus;
    note?: string;
    responsible_id?: string;
    responsible?: string;
    /** The loss and damage record raised for something not returned. */
    charge_id?: string;
    done_at?: string;
}

/** A point somebody else's exit gave the signed-in person. */
export interface MyClearancePoint extends ClearancePoint {
    employee_id: string;
    employee: string;
    last_working_day: string;
}

export type LineTax = 'month' | 'next_month' | 'spread_back' | 'none';

export const LINE_TAX: { value: LineTax; label: string }[] = [
    { value: 'month', label: 'With this month’s pay' },
    { value: 'next_month', label: 'As pay of the following month' },
    { value: 'spread_back', label: 'Spread over the years worked' },
    { value: 'none', label: 'Not taxed' }
];

/** Amounts are decimal text; `deduct` takes the amount off. */
export interface FinalPayLine {
    code: string;
    label: string;
    amount: string;
    deduct?: boolean;
    tax?: LineTax | '';
    note?: string;
    /** Money the leaver may owe: proposed, never added by itself. */
    optional?: boolean;
}

export interface FinalPayStatement {
    lines: FinalPayLine[];
    lump_sum_tax: string;
    lump_sum_tax_note?: string;
    confirmed_at?: string;
}

export interface ExitLeave {
    category_id: string;
    category: string;
    per_year: string;
    brought_forward: string;
    earned: string;
    taken: string;
    unused: string;
}

export interface FinalPayProposal {
    monthly_salary: string;
    date_joined?: string;
    completed_years: number;
    notice_days: number;
    notice_served: number;
    pension_covered: boolean;
    leave: ExitLeave[] | null;
    unused_leave: string;
    lines: FinalPayLine[];
    /** YYYY-MM of the payslip it goes on. */
    month: string;
    warnings: string[] | null;
}

export interface FinalPayInput {
    lines: FinalPayLine[];
    /** Replaces the worked out tax; null keeps it. */
    lump_sum_tax: string | null;
}

export interface FinalPayPreview {
    lump_sum_tax: string;
    lump_sum_tax_note?: string;
    month: string;
    payslip: PaySummary | null;
}

export interface ExitInterview {
    held_on?: string;
    held_by?: string;
    answers?: { question: string; answer: string }[];
    note?: string;
}

export interface ExitDetail extends ExitRow {
    date_joined?: string;
    clearance: ClearancePoint[];
    final_pay?: FinalPayStatement;
    final_payslip_id?: string;
    interview?: ExitInterview;
    /** Name of the person who held the interview. */
    interviewer?: string;
    questions?: string[];
}

export interface ExitSummary {
    requested: number;
    open: number;
    leaving_this_month: number;
}

export interface ExitInput {
    employee_id?: string;
    kind: ExitKind;
    notice_date?: string;
    last_working_day: string;
    reason?: string;
}

/** An empty `responsible_id` takes the name off. */
export interface ClearanceChange {
    status?: ClearanceStatus;
    note?: string;
    responsible_id?: string;
}

export const exitsApi = {
    list: (params?: ListParams, signal?: AbortSignal) => apiClient.get<Paginated<ExitRow>>(EXITS, params, { signal }),
    summary: () => apiClient.get<ExitSummary>(`${EXITS}/summary`),
    get: (id: string) => apiClient.get<ExitDetail>(`${EXITS}/${id}`),
    open: (input: ExitInput) => apiClient.post<ExitDetail>(EXITS, input),
    update: (id: string, input: ExitInput) => apiClient.put<ExitDetail>(`${EXITS}/${id}`, input),
    accept: (id: string, last_working_day: string) => apiClient.post<ExitDetail>(`${EXITS}/${id}/accept`, { last_working_day }),
    cancel: (id: string, reason: string) => apiClient.post<ExitDetail>(`${EXITS}/${id}/cancel`, { reason }),
    close: (id: string) => apiClient.post<ExitDetail>(`${EXITS}/${id}/close`),
    saveInterview: (id: string, interview: ExitInterview) => apiClient.put<ExitDetail>(`${EXITS}/${id}/interview`, interview),

    addPoint: (id: string, input: { area: string; title: string }) => apiClient.post<ExitDetail>(`${EXITS}/${id}/clearances`, input),
    updatePoint: (pointId: string, change: ClearanceChange) => apiClient.put<ExitDetail>(`${EXITS}/clearances/${pointId}`, change),
    removePoint: (pointId: string) => apiClient.delete<ExitDetail>(`${EXITS}/clearances/${pointId}`),
    chargePoint: (pointId: string, input: { amount: string; note: string }) => apiClient.post<ExitDetail>(`${EXITS}/clearances/${pointId}/charge`, input),

    proposal: (id: string) => apiClient.get<FinalPayProposal>(`${EXITS}/${id}/final-pay`),
    preview: (id: string, input: FinalPayInput) => apiClient.post<FinalPayPreview>(`${EXITS}/${id}/final-pay/preview`, input),
    confirmPay: (id: string, input: FinalPayInput) => apiClient.post<ExitDetail>(`${EXITS}/${id}/final-pay/confirm`, input),
    reopenPay: (id: string) => apiClient.post<ExitDetail>(`${EXITS}/${id}/final-pay/reopen`),

    certificate: (id: string, format: 'pdf' | 'docx') => apiClient.getBlob(`${EXITS}/${id}/certificate`, `certificate-of-service.${format}`, { format }),

    mine: () => apiClient.get<{ exit: ExitDetail | null }>(`${EXITS}/me`).then((r) => r.exit),
    resign: (input: { last_working_day: string; reason: string }) => apiClient.post<{ exit: ExitDetail }>(`${EXITS}/me`, input),
    withdraw: () => apiClient.delete<void>(`${EXITS}/me`),
    myPoints: () => apiClient.get<Paginated<MyClearancePoint>>(`${EXITS}/my-clearances`, { limit: 200 }).then((r) => r.data ?? []),
    answerPoint: (pointId: string, change: { status: ClearanceStatus; note: string }) => apiClient.put<void>(`${EXITS}/my-clearances/${pointId}`, change)
};
