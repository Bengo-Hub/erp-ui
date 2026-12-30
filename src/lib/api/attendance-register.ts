/** The month register: one mark per person and day, for paper attendance sheets and corrections. */

import { apiClient } from '@/lib/api/client';

const REGISTER = '/hrm/attendance/register';

/** P present, H half day, A absent, O day off, L leave, "" nothing recorded. */
export type RegisterMark = 'P' | 'H' | 'A' | 'O' | 'L' | '';

export interface RegisterDay {
    mark: RegisterMark;
    in?: string;
    out?: string;
    late_minutes?: number;
    /** Set for a day with a clock-in; it is changed through a correction, not here. */
    clocked?: boolean;
}

export interface RegisterRow {
    employee_id: string;
    name: string;
    employee_number?: string;
    left?: boolean;
    /** By YYYY-MM-DD. */
    days: Record<string, RegisterDay>;
    totals: Partial<Record<Exclude<RegisterMark, ''>, number>>;
}

export interface MonthRegister {
    month: string;
    days: number;
    rows: RegisterRow[];
}

export interface RegisterChange {
    employee_id: string;
    /** YYYY-MM-DD. */
    date: string;
    mark: RegisterMark;
}

export interface RegisterResult {
    saved: number;
    skipped: { employee_id: string; date: string; reason: string }[];
}

export const registerApi = {
    get: (month: string, outletId?: string) => apiClient.get<MonthRegister>(REGISTER, { month, outlet_id: outletId || undefined }),
    save: (marks: RegisterChange[]) => apiClient.put<RegisterResult>(REGISTER, { marks })
};
