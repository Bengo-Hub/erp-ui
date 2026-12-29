/** People as other HR records name them, and the search that finds a colleague (erp-api /hrm/employees/lookup). */

import { apiClient } from '@/lib/api/client';

/** A member of staff as an exit, a grievance or a plan shows them. */
export interface Person {
    id: string;
    name: string;
    employee_number?: string;
    job_title?: string;
    department?: string;
    outlet?: string;
}

/** Someone without the staff list permission gets names only, for at least two letters. */
export interface LookupRow {
    id: string;
    name: string;
    employee_number?: string;
    email?: string;
}

export const peopleApi = {
    lookup: (q: string, signal?: AbortSignal) => apiClient.get<{ data: LookupRow[] }>('/hrm/employees/lookup', { q: q || undefined, limit: 20 }, { signal }).then((r) => r.data ?? [])
};

/** "Cashier, Front office, BUSIA (HQ)": what tells two people with one name apart. */
export function personHint(p?: Person | null): string {
    return [p?.job_title, p?.department, p?.outlet].filter(Boolean).join(', ');
}
