/** The emails about pay (erp-api /hrm/payroll/pay-emails): who can get their papers, and what became of every email. */

import { apiClient } from '@/lib/api/client';
import { type ListParams, type Paginated } from '@/lib/api/drf';

const BASE = '/hrm/payroll/pay-emails';

/** payslip, final_payslip, consultant_voucher and so on: see lib/pay-email-kinds. The API can add kinds before this page names them. */
export type PayEmailKind = string;

export type PayEmailStatus = 'scheduled' | 'sending' | 'sent' | 'failed' | 'bounced' | 'skipped' | 'cancelled' | 'handed_over';

/** One paper: a payslip, a voucher and so on. */
export interface PayEmailRef {
    kind: PayEmailKind;
    id: string;
}

/** One email that waits or was sent. */
export interface PayEmailEntry {
    id: string;
    kind: PayEmailKind;
    object_id: string;
    employee_id?: string;
    /** YYYY-MM */
    payment_period: string;
    name: string;
    employee_number?: string;
    email: string;
    /** What somebody wrote; empty when the company's own wording is used. */
    subject: string;
    status: PayEmailStatus;
    reason?: string;
    trigger: 'manual' | 'automatic';
    sent_by?: string;
    scheduled_at: string;
    sent_at?: string;
    created_at: string;
    updated_at: string;
    can_cancel: boolean;
    can_resend: boolean;
}

/** Somebody who was paid in a month, with the last email about it. */
export interface PayEmailRecipient extends PayEmailRef {
    employee_id?: string;
    name: string;
    employee_number?: string;
    /** Empty when nobody recorded one. */
    email: string;
    employment_type?: string;
    amount: string | number;
    currency: string;
    /** What a casual payment is for. */
    work?: string;
    /** The number of a voucher. */
    reference?: string;
    ready: boolean;
    not_ready?: string;
    last_email?: PayEmailEntry;
}

export interface PayEmailOrder {
    items: PayEmailRef[];
    subject?: string;
    message?: string;
    /** Left out: now. */
    send_at?: string;
    /** Also to people who already have theirs. */
    again?: boolean;
}

export interface PayEmailResult {
    scheduled: number;
    left: (PayEmailRef & { name: string; reason: string })[];
}

export interface PayEmailHistory extends Paginated<PayEmailEntry> {
    /** Emails per status with the other filters on. */
    counts: Partial<Record<PayEmailStatus, number>>;
}

export interface PayEmailPreviewInput {
    kind: PayEmailKind;
    /** Left out: a made-up person. */
    id?: string;
    employment_type?: string;
    subject?: string;
    message?: string;
}

/** The letter as the mail service lays it out. */
export interface PayEmailLetter {
    heading?: string;
    greeting?: string;
    facts?: { label: string; value: string }[];
    files?: string[];
    closing?: string;
    sign_name?: string;
    sign_role?: string;
    note?: string;
}

export interface WrittenPayEmail {
    subject: string;
    message: string;
    letter: PayEmailLetter;
}

export const payEmailsApi = {
    recipients: (params: { payment_period: string; kind?: PayEmailKind; department_id?: string }) => apiClient.get<{ data: PayEmailRecipient[]; total: number }>(`${BASE}/recipients`, params),
    history: (params?: ListParams) => apiClient.get<PayEmailHistory>(BASE, params),
    send: (order: PayEmailOrder) => apiClient.post<PayEmailResult>(BASE, order),
    preview: (input: PayEmailPreviewInput) => apiClient.post<WrittenPayEmail>(`${BASE}/preview`, input),
    /** Lets everything that waits for a month go. */
    sendNow: (payment_period: string) => apiClient.post<{ released: number }>(`${BASE}/send-now`, { payment_period }),
    handOver: (papers: PayEmailRef[]) => apiClient.post<{ marked: number }>(`${BASE}/handed-over`, { items: papers.map(({ kind, id }) => ({ kind, id })) }),
    setAddress: ({ kind, id, email }: PayEmailRef & { email: string }) => apiClient.put<{ email: string }>(`${BASE}/address`, { kind, id, email }),
    cancel: (id: string) => apiClient.post<{ status: PayEmailStatus }>(`${BASE}/${id}/cancel`, {}),
    resend: (id: string) => apiClient.post<PayEmailResult>(`${BASE}/${id}/resend`, {})
};
