/**
 * Attendance settings (read and saved as an inherited setting, see lib/api/inherited.ts), correction
 * (regularisation) requests and overtime requests. Decisions on requests go through the approvals
 * engine (/approvals/requests/{id}/approve|reject).
 */

import { apiClient } from '@/lib/api/client';
import { type Paginated } from '@/lib/api/drf';
import { emptyPage, orFallback } from '@/lib/api/not-found';
import { type GeoMode } from '@/lib/api/attendance-self';

const ATT = '/hrm/attendance';

export interface AttendanceSettings {
    geo_mode: GeoMode;
    geo_tolerance_m: number;
    require_photo: boolean;
    device_online_minutes: number;
    auto_absent_enabled: boolean;
    /** HH:MM, company time. */
    auto_absent_time: string;
    /** Hours and rates come as text ("1.5") and may be saved as a number. */
    ot_threshold_hours: number | string;
    ot_max_hours: number | string;
    min_work_hours: number | string;
    ot_multiplier: number | string;
    holiday_multiplier: number | string;
    standard_monthly_hours: number | string;
    early_leave_grace_minutes: number;
    punch_pair_window_minutes: number;
    overnight_cutoff_hours: number;
    /** Weekday names, for a shift without days of its own. */
    default_working_days: string[];
    payroll_overtime_enabled: boolean;
    overtime_requires_approval: boolean;
    /** Clock-in station: ask for a PIN, take a photo. */
    station_pin: boolean;
    station_photo: boolean;
    /** A shift started or ended on the till clocks the person in or out. */
    till_clock: boolean;
}

export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface Regularisation {
    id: string;
    employee_id: string;
    employee_name?: string;
    date: string;
    check_in?: string | null;
    check_out?: string | null;
    reason: string;
    status: RequestStatus;
    approval_request_id?: string | null;
    record_id?: string | null;
    before?: { check_in?: string | null; check_out?: string | null } | null;
    created_at?: string;
}

export interface RegularisationInput {
    /** HR only; self-service requests are always for the caller. */
    employee_id?: string;
    date: string;
    check_in?: string;
    check_out?: string;
    reason: string;
}

export interface OvertimeRequest {
    id: string;
    employee_id: string;
    employee_name?: string;
    date: string;
    hours: number;
    reason: string;
    status: RequestStatus;
    approval_request_id?: string | null;
    created_at?: string;
}

export interface OvertimeInput {
    employee_id?: string;
    date: string;
    hours: number;
    reason: string;
}

export interface RequestFilters {
    status?: string;
    from?: string;
    to?: string;
    employee_id?: string;
    page?: number;
    limit?: number;
}

const list = <T>(url: string, params?: object) => orFallback(apiClient.get<Paginated<T>>(url, params), emptyPage<T>());

export const regularisationsApi = {
    list: (params?: RequestFilters) => list<Regularisation>(`${ATT}/regularisations`, params),
    create: (data: RegularisationInput) => apiClient.post<Regularisation>(`${ATT}/regularisations`, data)
};

export const overtimeRequestsApi = {
    list: (params?: RequestFilters) => list<OvertimeRequest>(`${ATT}/overtime-requests`, params),
    create: (data: OvertimeInput) => apiClient.post<OvertimeRequest>(`${ATT}/overtime-requests`, data)
};

export const approvalDecisionApi = {
    approve: (requestId: string, comment?: string) => apiClient.post(`/approvals/requests/${requestId}/approve`, { comment: comment ?? '' }),
    reject: (requestId: string, comment: string) => apiClient.post(`/approvals/requests/${requestId}/reject`, { comment })
};
