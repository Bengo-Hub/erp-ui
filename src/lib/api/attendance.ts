/** erp-api attendance endpoints: records, work shifts, off days, timesheets (+ approvals),
 *  rosters, the shift planner and overrides. */

import { apiClient } from '@/lib/api/client';
import { type ListParams, type Paginated } from '@/lib/api/drf';
import { orFallback } from '@/lib/api/not-found';
import { type PatternStep } from '@/lib/roster';
import { type CurrentShift } from '@/lib/shift-text';

const ATT = '/hrm/attendance';

export interface AttendanceRecord {
    id: number | string;
    employee?: number | string;
    employee_name?: string;
    date?: string;
    check_in?: string;
    check_out?: string;
    status?: string;
    hours_worked?: string | number;
    /** Why somebody should look at the day before it is paid: flagged, no_clock_out. */
    review?: string[];
    outlet?: number | string;
    [key: string]: unknown;
}

export interface WorkShift {
    id: number | string;
    name?: string;
    start_time?: string;
    end_time?: string;
    break_duration?: string | number;
    grace_period?: string | number;
    is_active?: boolean;
    [key: string]: unknown;
}

/** A day-wise schedule row for a work shift (erp-api WorkShiftSchedule). */
export interface WorkShiftSchedule {
    id?: number | string;
    work_shift_id?: string;
    day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
    start_time?: string;
    end_time?: string;
    break_hours?: string | number;
    is_working_day?: boolean;
    [key: string]: unknown;
}

/** A day off granted to one employee (erp-api OffDay). Public holidays are a separate model. */
export interface OffDay {
    id: number | string;
    employee_id?: string;
    employee_name?: string;
    employee_number?: string;
    date?: string;
    reason?: string | null;
    [key: string]: unknown;
}

export type AttendanceRuleType = 'late_policy' | 'overtime_policy' | 'absenteeism_policy' | 'work_hours_policy' | 'break_policy' | 'holiday_policy';

export const RULE_TYPES: { value: AttendanceRuleType; label: string }[] = [
    { value: 'late_policy', label: 'Lateness' },
    { value: 'overtime_policy', label: 'Overtime' },
    { value: 'absenteeism_policy', label: 'Absenteeism' },
    { value: 'work_hours_policy', label: 'Work hours' },
    { value: 'break_policy', label: 'Breaks' },
    { value: 'holiday_policy', label: 'Holiday pay' }
];

/** erp-api AttendanceRule; decimals arrive as strings. */
export interface AttendanceRule {
    id: number | string;
    name?: string;
    rule_type?: AttendanceRuleType;
    description?: string | null;
    is_active?: boolean;
    priority?: number;
    late_threshold_minutes?: number;
    late_penalty_type?: string;
    late_penalty_value?: string;
    overtime_threshold_hours?: string;
    overtime_rate_multiplier?: string;
    max_overtime_hours?: string;
    standard_work_hours?: string;
    min_work_hours?: string;
    max_work_hours?: string;
    consecutive_absent_threshold?: number;
    monthly_absent_threshold?: number;
    absenteeism_action?: string;
    break_duration_minutes?: number;
    holiday_pay_multiplier?: string;
    [key: string]: unknown;
}

export interface Timesheet {
    id: number | string;
    employee?: number | string;
    employee_id?: string;
    employee_name?: string;
    employee_number?: string;
    period_start?: string;
    period_end?: string;
    start_date?: string;
    end_date?: string;
    total_hours?: string | number;
    status?: string;
    rejection_reason?: string;
    created_at?: string;
    [key: string]: unknown;
}

export interface TimesheetEntry {
    id: number | string;
    timesheet?: number;
    date?: string;
    hours?: string | number;
    description?: string;
    [key: string]: unknown;
}

/** Somebody whose hours are kept: active staff, without directors who do not work as staff. */
export interface StaffMember {
    id: string;
    name: string;
    employee_number?: string;
    outlet_id?: string;
}

/** A roster in the list. */
export interface RosterSummary {
    id: string;
    name: string;
    cycle_days: number;
    start_date: string;
    people: number;
}

/** What one person does on one day of the cycle (from 1). Days left out follow their usual shift. */
export interface RosterDay {
    cycle_day: number;
    start_time?: string;
    end_time?: string;
    is_off_day: boolean;
}

/** A roster as a whole: it is read and saved with everybody on it. */
export interface RosterPlan {
    id?: string;
    name: string;
    cycle_days: number;
    start_date: string;
    people: { employee_id: string; name?: string; days: RosterDay[] }[];
}

/** The rotations a roster can be filled with (inherited setting `shift-patterns`). */
export interface ShiftPattern {
    name: string;
    steps: PatternStep[];
}
export interface ShiftPatterns {
    patterns: ShiftPattern[];
}
export const SHIFT_PATTERNS_PATH = '/hrm/attendance/shift-patterns';

/** A one-off attendance override for an employee on a date (extra shift, off, etc.). */
export interface AttendanceOverride {
    id: string;
    employee_id?: string;
    employee_name?: string;
    date?: string;
    override_type?: OverrideType;
    work_shift_id?: string | null;
    start_time?: string | null;
    end_time?: string | null;
    /** Work shift name and default hours, for rows the weekly shift planner wrote. */
    shift_name?: string;
    shift_start_time?: string;
    shift_end_time?: string;
    /** True for rows the weekly shift planner wrote. */
    from_planner?: boolean;
    reason?: string | null;
    status?: string;
    [key: string]: unknown;
}

/** erp-api staff_shift_override.override_type values. */
export type OverrideType = 'off_duty' | 'manual_shift' | 'half_day';

export const OVERRIDE_TYPES: { value: OverrideType; label: string }[] = [
    { value: 'off_duty', label: 'Day off' },
    { value: 'manual_shift', label: 'Changed shift' },
    { value: 'half_day', label: 'Half day' }
];

/** What somebody is planned to work on a date, and where that comes from: a change made for the
 *  date, their roster, their own shift, or the company's shift. */
export interface PlannerCell {
    employee: string;
    date: string;
    work_shift_id?: string;
    shift_name?: string;
    start_time?: string;
    end_time?: string;
    is_off: boolean;
    source: 'override' | 'roster' | 'employee' | 'default';
}

export interface Planner {
    staff: StaffMember[];
    data: PlannerCell[];
}

/** A change for one date: a shift, hours of its own, or a day off when neither is given. */
export interface PlannerCellInput {
    employee_id: string;
    date: string;
    work_shift_id?: string;
    start_time?: string;
    end_time?: string;
}

function crud<T extends { id: number | string }>(segment: string) {
    const base = `${ATT}/${segment}`;
    return {
        list: (params?: ListParams, signal?: AbortSignal) => apiClient.get<Paginated<T> | T[]>(`${base}/`, params, { signal }),
        get: (id: number | string) => apiClient.get<T>(`${base}/${id}/`),
        create: (data: Partial<T>) => apiClient.post<T>(`${base}/`, data),
        update: (id: number | string, data: Partial<T>) => apiClient.put<T>(`${base}/${id}/`, data),
        remove: (id: number | string) => apiClient.delete<void>(`${base}/${id}/`)
    };
}

export const attendanceApi = {
    // erp-api records are read-only via the list route plus check-in/check-out
    // actions (no generic create/update/delete server-side).
    records: crud<AttendanceRecord>('records'),
    checkIn: (data: Record<string, unknown>) => apiClient.post<AttendanceRecord>(`${ATT}/records/check-in`, data),
    /** `check_out` is "HH:MM" company time on the day of the record; without it the server takes the current time. */
    checkOut: (id: number | string, data: { check_out?: string } = {}) => apiClient.post<AttendanceRecord>(`${ATT}/records/${id}/check-out`, data),
    /** Settles a flagged day. Not at work takes the clock-in back, so the day counts as absent. */
    answerFlag: (id: number | string, data: { at_work: boolean; note?: string }) => apiClient.post<AttendanceRecord>(`${ATT}/records/${id}/answer-flag`, data),
    // Shifts: erp-api create body uses grace_minutes (not grace_period) and has
    // no DELETE-by-other-name — segment is /shifts. (No PUT on a shift; schedule
    // edits go through /shifts/{id}/schedules, a gap for the simple form.)
    workShifts: {
        ...crud<WorkShift>('shifts'),
        create: (data: Partial<WorkShift>) =>
            apiClient.post<WorkShift>(`${ATT}/shifts/`, {
                name: data.name,
                start_time: data.start_time,
                end_time: data.end_time,
                grace_minutes: data.grace_period ?? (data as Record<string, unknown>).grace_minutes,
                total_hours_per_week: (data as Record<string, unknown>).total_hours_per_week
            }),
        // Day-wise schedules: GET lists rows for a shift; PUT upserts ONE day at a
        // time (erp-api UpsertSchedule keys on (shift, day)).
        listSchedules: (shiftId: number | string) => apiClient.get<Paginated<WorkShiftSchedule> | WorkShiftSchedule[]>(`${ATT}/shifts/${shiftId}/schedules`),
        upsertSchedule: (shiftId: number | string, data: WorkShiftSchedule) =>
            apiClient.put<WorkShiftSchedule>(`${ATT}/shifts/${shiftId}/schedules`, {
                day: data.day,
                start_time: data.start_time,
                end_time: data.end_time,
                break_hours: String(data.break_hours ?? '0'),
                is_working_day: data.is_working_day ?? true
            })
    },
    offDays: crud<OffDay>('off-days'),
    /** People whose hours are kept, of one outlet or of the company. */
    staff: (outletId?: string) => apiClient.get<{ data: StaffMember[] }>(`${ATT}/staff`, outletId ? { outlet_id: outletId } : undefined),
    /** The shift one person works now. Null for somebody the caller may not open. */
    staffShift: (employeeId: string) => orFallback<CurrentShift | null>(apiClient.get<CurrentShift>(`${ATT}/staff/${employeeId}/shift`), null),
    rosters: {
        list: (params?: ListParams) => apiClient.get<Paginated<RosterSummary> | RosterSummary[]>(`${ATT}/rosters`, params),
        get: (id: string) => apiClient.get<RosterPlan>(`${ATT}/rosters/${id}`),
        save: (plan: RosterPlan) => (plan.id ? apiClient.put<RosterPlan>(`${ATT}/rosters/${plan.id}`, plan) : apiClient.post<RosterPlan>(`${ATT}/rosters`, plan)),
        remove: (id: string) => apiClient.delete<void>(`${ATT}/rosters/${id}`)
    },
    rules: crud<AttendanceRule>('rules'),

    // Timesheets + lifecycle. erp-api supports list/create + entry upsert +
    // submit/approve/reject (no PUT/DELETE on a timesheet itself).
    timesheets: {
        list: (params?: ListParams) => apiClient.get<Paginated<Timesheet> | Timesheet[]>(`${ATT}/timesheets/`, params),
        get: (id: number | string) => apiClient.get<Timesheet>(`${ATT}/timesheets/${id}/`),
        create: (data: Partial<Timesheet>) =>
            apiClient.post<Timesheet>(`${ATT}/timesheets/`, {
                employee_id: data.employee,
                period_start: data.period_start ?? data.start_date,
                period_end: data.period_end ?? data.end_date,
                notes: (data as Record<string, unknown>).notes
            }),
        // No timesheet-level update in erp-api; route through entry upsert.
        update: (id: number | string, data: Partial<Timesheet>) => apiClient.put<Timesheet>(`${ATT}/timesheets/${id}/entries`, data),
        upsertEntry: (id: number | string, data: Partial<TimesheetEntry>) => apiClient.put<TimesheetEntry>(`${ATT}/timesheets/${id}/entries`, data),
        submit: (id: number | string) => apiClient.post<Timesheet>(`${ATT}/timesheets/${id}/submit/`, {}),
        approve: (id: number | string) => apiClient.post<Timesheet>(`${ATT}/timesheets/${id}/approve/`, {}),
        reject: (id: number | string, reason: string) => apiClient.post<Timesheet>(`${ATT}/timesheets/${id}/reject/`, { reason })
    },

    // Roster overrides (erp-api: /hrm/attendance/overrides).
    listOverrides: (params?: ListParams) => apiClient.get<Paginated<AttendanceOverride> | AttendanceOverride[]>(`${ATT}/overrides/`, params),
    createOverride: (data: Partial<AttendanceOverride>) => apiClient.post<AttendanceOverride>(`${ATT}/overrides/`, data),
    updateOverride: (id: string, data: Partial<AttendanceOverride>) => apiClient.put<AttendanceOverride>(`${ATT}/overrides/${id}/`, data),
    // Planner cells are override rows, so deleting a planner row clears its cell.
    deleteOverride: (id: string) => apiClient.delete<void>(`${ATT}/overrides/${id}/`),
    // The staff of an outlet and what each is planned to work on every day of the range.
    resolvePlanner: (params: { from: string; to: string; outlet_id?: string }) => apiClient.get<Planner>(`${ATT}/shift-planner`, params),
    upsertPlannerCell: (data: PlannerCellInput) => apiClient.put<unknown>(`${ATT}/shift-planner/cell`, data),
    // Takes back the change of one date; the roster or the usual shift applies again.
    clearPlannerCell: (employeeId: string, date: string) => apiClient.delete<void>(`${ATT}/shift-planner/cell?employee_id=${encodeURIComponent(employeeId)}&date=${encodeURIComponent(date)}`)
};
