/** Grievances (erp-api /hrm/grievances). The API decides who may read one; the person named never can. */

import { apiClient } from '@/lib/api/client';
import { type ListParams, type Paginated } from '@/lib/api/drf';
import { type Person } from '@/lib/api/people';

const G = '/hrm/grievances';

export type GrievanceStatus = 'new' | 'in_review' | 'resolved' | 'appealed' | 'closed' | 'withdrawn';

export const GRIEVANCE_STATUSES: { value: GrievanceStatus; label: string }[] = [
    { value: 'new', label: 'New' },
    { value: 'in_review', label: 'In review' },
    { value: 'resolved', label: 'Answered' },
    { value: 'appealed', label: 'Appealed' },
    { value: 'closed', label: 'Closed' },
    { value: 'withdrawn', label: 'Withdrawn' }
];

/** States in which somebody owes an answer. */
export const WAITING: GrievanceStatus[] = ['new', 'in_review', 'appealed'];

export interface Grievance {
    id: string;
    reference: string;
    category: string;
    subject: string;
    status: GrievanceStatus;
    anonymous: boolean;
    raised_by?: Person;
    about?: Person;
    handler?: Person;
    due_date?: string;
    overdue: boolean;
    resolved_at?: string;
    created_at: string;
}

export interface GrievanceStep {
    at: string;
    by?: string;
    kind: 'raised' | 'assigned' | 'note' | 'reply' | 'outcome' | 'appeal' | 'status';
    text?: string;
    /** The person who raised it can read this step. */
    shared: boolean;
}

export interface GrievanceDetail extends Grievance {
    details?: string;
    outcome?: string;
    disciplinary_id?: string;
    log: GrievanceStep[];
    /** The signed-in person raised it. */
    mine: boolean;
}

export interface GrievanceSummary {
    new: number;
    waiting: number;
    overdue: number;
}

export interface GrievanceInput {
    category: string;
    subject: string;
    details: string;
    about_employee_id?: string;
    anonymous: boolean;
}

/** What can be done to one grievance; each answers with the grievance after it. */
export type GrievanceAction =
    | { do: 'note'; text: string; shared: boolean }
    | { do: 'assign'; handler_employee_id: string; due_date?: string }
    | { do: 'resolve'; outcome: string }
    | { do: 'close' }
    | { do: 'appeal'; reason: string }
    | { do: 'withdraw' }
    | { do: 'disciplinary'; category: string; description: string; incident_date?: string };

export const grievancesApi = {
    list: (params?: ListParams, signal?: AbortSignal) => apiClient.get<Paginated<Grievance>>(G, params, { signal }),
    summary: () => apiClient.get<GrievanceSummary>(`${G}/summary`),
    mine: (params?: ListParams) => apiClient.get<Paginated<Grievance>>(`${G}/mine`, params),
    assigned: (params?: ListParams) => apiClient.get<Paginated<Grievance>>(`${G}/assigned`, params),
    get: (id: string) => apiClient.get<GrievanceDetail>(`${G}/${id}`),
    /** An anonymous grievance answers with its reference only. */
    raise: (input: GrievanceInput) => apiClient.post<{ reference: string; anonymous: boolean; id?: string }>(`${G}/mine`, input),
    act: (id: string, { do: action, ...body }: GrievanceAction) => apiClient.post<GrievanceDetail>(`${G}/${id}/${action === 'note' ? 'notes' : action}`, body)
};
