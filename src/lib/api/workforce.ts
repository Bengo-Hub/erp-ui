/** Staffing plan (erp-api /hrm/headcount) and succession plan (/hrm/succession). */

import { apiClient } from '@/lib/api/client';
import { type Person } from '@/lib/api/people';

export interface Ref {
    id: string;
    name: string;
}

export type PositionStatus = 'draft' | 'approved' | 'frozen';

export const POSITION_STATUS_LABELS: Record<string, string> = { draft: 'Draft', approved: 'Approved', frozen: 'On hold' };

/** One line of the plan: so many people with one job title, against who is on staff today. */
export interface Position {
    id: string;
    year: number;
    job_title: Ref;
    department?: Ref;
    outlet?: Ref;
    employment_type?: string;
    planned: number;
    monthly_cost: string;
    start_month: number;
    year_cost: string;
    status: PositionStatus;
    note?: string;
    approved_at?: string;
    filled: number;
    /** Still to hire; a line on hold hires nobody. */
    open: number;
    recruiting: number;
}

/** People on staff that no line of the plan covers. */
export interface Unplanned {
    job_title?: Ref;
    department?: Ref;
    outlet?: Ref;
    people: number;
}

export interface HeadcountPlan {
    year: number;
    positions: Position[];
    unplanned: Unplanned[];
    totals: { planned: number; filled: number; open: number; surplus: number; year_cost: string };
}

export interface PositionInput {
    year: number;
    job_title_id: string;
    department_id: string | null;
    outlet_id: string | null;
    employment_type: string;
    planned: number;
    monthly_cost: string;
    start_month: number;
    note: string;
}

export type Level = 'low' | 'medium' | 'high';
export type Readiness = 'now' | 'one_year' | 'two_years';

export const LEVELS: { value: Level; label: string }[] = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' }
];

export const READINESS: { value: Readiness; label: string }[] = [
    { value: 'now', label: 'Ready now' },
    { value: 'one_year', label: 'Ready in a year' },
    { value: 'two_years', label: 'Ready in two years' }
];

export interface KeyJobCandidate {
    person: Person;
    readiness: Readiness;
    note?: string;
    /** The candidate is no longer on staff. */
    left: boolean;
}

export interface KeyJob {
    id: string;
    job_title: Ref;
    department?: Ref;
    incumbent?: Person;
    /** Set when the person in the job has an exit. */
    leaving_on?: string;
    risk: Level;
    impact: Level;
    /** 1 to 9: risk times impact. */
    priority: number;
    candidates: KeyJobCandidate[];
    /** Somebody on staff is ready now. */
    covered: boolean;
    note?: string;
    review_on?: string;
}

export interface KeyJobInput {
    job_title_id: string;
    department_id: string | null;
    incumbent_id: string | null;
    risk: Level;
    impact: Level;
    candidates: { employee_id: string; readiness: Readiness; note?: string }[];
    note: string;
    review_on: string;
}

const HC = '/hrm/headcount';
const SP = '/hrm/succession';

export const workforceApi = {
    plan: (year: number) => apiClient.get<HeadcountPlan>(HC, { year }),
    /** The salary budget approved in treasury for the year, 0 when there is none. */
    salaryBudget: (year: number) => apiClient.get<{ budget: string }>(`${HC}/budget`, { year }).then((r) => Number(r.budget)),
    addPosition: (input: PositionInput) => apiClient.post<{ id: string }>(HC, input),
    updatePosition: (id: string, input: PositionInput) => apiClient.put<void>(`${HC}/${id}`, input),
    removePosition: (id: string) => apiClient.delete<void>(`${HC}/${id}`),
    setStatus: (ids: string[], status: PositionStatus) => apiClient.post<void>(`${HC}/status`, { ids, status }),
    copyYear: (from: number, to: number) => apiClient.post<{ copied: number }>(`${HC}/copy`, { from, to }),

    keyJobs: () => apiClient.get<{ data: KeyJob[] }>(SP).then((r) => r.data ?? []),
    addKeyJob: (input: KeyJobInput) => apiClient.post<KeyJob>(SP, input),
    updateKeyJob: (id: string, input: KeyJobInput) => apiClient.put<KeyJob>(`${SP}/${id}`, input),
    removeKeyJob: (id: string) => apiClient.delete<void>(`${SP}/${id}`)
};
