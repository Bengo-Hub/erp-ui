'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
    attendanceApi,
    type AttendanceOverride,
    type AttendanceRecord,
    type AttendanceRule,
    type OffDay,
    type PlannerCellInput,
    type RosterPlan,
    SHIFT_PATTERNS_PATH,
    type ShiftPattern,
    type ShiftPatterns,
    type Timesheet,
    type WorkShift,
    type WorkShiftSchedule
} from '@/lib/api/attendance';
import { type ListParams } from '@/lib/api/drf';
import { extractApiError } from '@/lib/api/error';
import { inheritedApi } from '@/lib/api/inherited';
import { makeActionHook, makeResourceHooks } from '@/hooks/use-crud-resource';
import { useInheritedValue } from '@/hooks/use-inherited-setting';

const records = makeResourceHooks<AttendanceRecord>('attendance-records', attendanceApi.records, 'Attendance record');
export const useAttendanceRecords = records.useList;
export const useSaveAttendanceRecord = records.useSave;
export const useDeleteAttendanceRecord = records.useRemove;

/** Manual check-in (POST /records/check-in). */
export function useCheckIn() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data: Record<string, unknown>) => attendanceApi.checkIn(data),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['attendance-records'] });
            toast.success('Checked in');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to check in'))
    });
}

/** Manual check-out (POST /records/{id}/check-out), now or at the time given. */
export function useCheckOut() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, time }: { id: number | string; time?: string }) => attendanceApi.checkOut(id, { check_out: time || undefined }),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['attendance-records'] });
            toast.success('Checked out');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to check out'))
    });
}

/** A manager's answer to a flagged day (POST /records/{id}/answer-flag). */
export function useAnswerFlag() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, ...answer }: { id: number | string; at_work: boolean; note?: string }) => attendanceApi.answerFlag(id, answer),
        onSuccess: (_res, answer) => {
            qc.invalidateQueries({ queryKey: ['attendance-records'] });
            toast.success(answer.at_work ? 'Confirmed, the day is paid' : 'The day counts as absent');
        },
        onError: (e) => toast.error(extractApiError(e, 'Could not save the answer'))
    });
}

const shifts = makeResourceHooks<WorkShift>('work-shifts', attendanceApi.workShifts, 'Work shift');
export const useWorkShifts = shifts.useList;
export const useWorkShift = shifts.useDetail;
export const useSaveWorkShift = shifts.useSave;
export const useDeleteWorkShift = shifts.useRemove;

// ---- Work-shift day-wise schedules ----
export function useShiftSchedules(shiftId: number | string | null) {
    return useQuery({
        queryKey: ['work-shift-schedules', shiftId],
        queryFn: () => attendanceApi.workShifts.listSchedules(shiftId as number | string),
        enabled: shiftId != null
    });
}

export function useUpsertShiftSchedule() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ shiftId, data }: { shiftId: number | string; data: WorkShiftSchedule }) => attendanceApi.workShifts.upsertSchedule(shiftId, data),
        onSuccess: (_res, vars) => {
            qc.invalidateQueries({ queryKey: ['work-shift-schedules', vars.shiftId] });
        },
        onError: (e) => toast.error(extractApiError(e))
    });
}

/** People whose hours are kept, of one outlet or of the company. */
export function useAttendanceStaff(outletId?: string, enabled = true) {
    return useQuery({
        queryKey: ['attendance-staff', outletId ?? ''],
        queryFn: async () => (await attendanceApi.staff(outletId)).data ?? [],
        enabled
    });
}

/** The shift one person works now. It turns with the roster, so it is asked for again on each visit. */
export function useStaffShift(employeeId: string) {
    return useQuery({
        queryKey: ['staff-shift', employeeId],
        queryFn: () => attendanceApi.staffShift(employeeId),
        staleTime: 0
    });
}

const offDays = makeResourceHooks<OffDay>('off-days', attendanceApi.offDays, 'Off day');
export const useOffDays = offDays.useList;
export const useSaveOffDay = offDays.useSave;
export const useDeleteOffDay = offDays.useRemove;

const rules = makeResourceHooks<AttendanceRule>('attendance-rules', attendanceApi.rules, 'Rule');
export const useAttendanceRules = rules.useList;
export const useSaveAttendanceRule = rules.useSave;
export const useDeleteAttendanceRule = rules.useRemove;

// ---- Timesheets ----
const KEY = 'timesheets';

export function useTimesheets(params?: ListParams) {
    return useQuery({
        queryKey: [KEY, 'list', params ?? {}],
        queryFn: () => attendanceApi.timesheets.list(params)
    });
}

export function useTimesheet(id: number | string | undefined) {
    return useQuery({
        queryKey: [KEY, 'detail', id],
        queryFn: () => attendanceApi.timesheets.get(id!),
        enabled: !!id
    });
}

export function useSaveTimesheet() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, data }: { id?: number | string; data: Partial<Timesheet> }) => (id ? attendanceApi.timesheets.update(id, data) : attendanceApi.timesheets.create(data)),
        onSuccess: (_r, v) => {
            qc.invalidateQueries({ queryKey: [KEY] });
            toast.success(v.id ? 'Timesheet updated' : 'Timesheet created');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save timesheet'))
    });
}

export const useSubmitTimesheet = makeActionHook(KEY, (id) => attendanceApi.timesheets.submit(id), 'Timesheet submitted', 'Failed to submit timesheet');
export const useApproveTimesheet = makeActionHook(KEY, (id) => attendanceApi.timesheets.approve(id), 'Timesheet approved', 'Failed to approve timesheet');

export function useRejectTimesheet() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, reason }: { id: number | string; reason: string }) => attendanceApi.timesheets.reject(id, reason),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [KEY] });
            toast.success('Timesheet rejected');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to reject timesheet'))
    });
}

// ---- Shift planner ----
export function usePlannerResolve(params: { from: string; to: string; outlet_id?: string }) {
    return useQuery({
        queryKey: ['shift-planner', params],
        queryFn: () => attendanceApi.resolvePlanner(params),
        // The last week stays on screen while the next one loads.
        placeholderData: (prev) => prev
    });
}

/**
 * Changes single dates of the plan: `set` holds the new plan of a date, `clear` takes a change
 * back so that the roster or the usual shift applies again.
 */
export function useChangePlanner() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: async ({ set = [], clear = [] }: { set?: PlannerCellInput[]; clear?: { employee_id: string; date: string }[] }) => {
            for (const cell of set) await attendanceApi.upsertPlannerCell(cell);
            for (const cell of clear) await attendanceApi.clearPlannerCell(cell.employee_id, cell.date);
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save the change')),
        onSettled: () => {
            qc.invalidateQueries({ queryKey: ['shift-planner'] });
            qc.invalidateQueries({ queryKey: [OVERRIDE_KEY] });
        }
    });
}

// ---- Rosters ----
const ROSTER_KEY = 'shift-rosters';

export function useRosters(params?: ListParams) {
    return useQuery({
        queryKey: [ROSTER_KEY, 'list', params ?? {}],
        queryFn: () => attendanceApi.rosters.list(params)
    });
}

/** A roster with everybody on it. Never served from the cache: the page edits what it loads. */
export function useRoster(id: string | null) {
    return useQuery({
        queryKey: [ROSTER_KEY, 'plan', id],
        queryFn: () => attendanceApi.rosters.get(id!),
        enabled: !!id,
        gcTime: 0
    });
}

/** The rotations to fill a roster with: the platform's list until the company keeps its own. */
export function useShiftPatterns() {
    return useInheritedValue<ShiftPatterns>(SHIFT_PATTERNS_PATH);
}

/** Stores the company's own list of patterns, or goes back to the platform's list with null. */
export function useSaveShiftPatterns() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (patterns: ShiftPattern[] | null) => (patterns ? inheritedApi.save<ShiftPatterns>(SHIFT_PATTERNS_PATH, 'tenant', { patterns }) : inheritedApi.reset<ShiftPatterns>(SHIFT_PATTERNS_PATH, 'tenant')),
        onSuccess: (_r, patterns) => {
            qc.invalidateQueries({ queryKey: ['inherited-setting', SHIFT_PATTERNS_PATH] });
            toast.success(patterns ? 'Patterns saved' : 'Back to the standard patterns');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save the patterns'))
    });
}

/** Saves a roster as a whole: its name, cycle, people and days. */
export function useSaveRoster() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (plan: RosterPlan) => attendanceApi.rosters.save(plan),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [ROSTER_KEY, 'list'] });
            qc.invalidateQueries({ queryKey: ['shift-planner'] });
            toast.success('Roster saved');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save the roster'))
    });
}

export function useDeleteRoster() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => attendanceApi.rosters.remove(id),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [ROSTER_KEY] });
            qc.invalidateQueries({ queryKey: ['shift-planner'] });
            toast.success('Roster deleted');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to delete roster'))
    });
}

// ---- Overrides ----
const OVERRIDE_KEY = 'attendance-overrides';

export function useAttendanceOverrides(params?: ListParams) {
    return useQuery({
        queryKey: [OVERRIDE_KEY, 'list', params ?? {}],
        queryFn: () => attendanceApi.listOverrides(params)
    });
}

export function useCreateOverride() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data: Partial<AttendanceOverride>) => attendanceApi.createOverride(data),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [OVERRIDE_KEY] });
            qc.invalidateQueries({ queryKey: ['shift-planner'] });
            toast.success('Override created');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to create override'))
    });
}

/** Edit an override. The weekly shift planner shows the same rows, so its grid refreshes too. */
export function useUpdateOverride() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<AttendanceOverride> }) => attendanceApi.updateOverride(id, data),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [OVERRIDE_KEY] });
            qc.invalidateQueries({ queryKey: ['shift-planner'] });
            toast.success('Override updated');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to update override'))
    });
}

/** Delete an override; for a planner row this clears the planner cell. */
export function useDeleteOverride() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => attendanceApi.deleteOverride(id),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [OVERRIDE_KEY] });
            qc.invalidateQueries({ queryKey: ['shift-planner'] });
            toast.success('Override deleted');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to delete override'))
    });
}
