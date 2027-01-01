/** How attendance changes the monthly pay: an inherited setting of erp-api (see lib/api/inherited). */

export const ATTENDANCE_PAY_PATH = '/hrm/payroll-settings/attendance-pay';

export interface AttendancePay {
    /** Whether the pay follows the month sheet, or is the same every month. */
    basis: 'attendance' | 'fixed';
    /** What the salary is divided by for the pay of one day. */
    day_rate: 'calendar_days' | 'working_days' | 'fixed_days';
    /** Used with `fixed_days` only: 20 to 31. */
    days_per_month: number;
    /** Days nobody filled in on the month sheet. */
    empty_days: 'paid' | 'unpaid' | 'block';
    /** What a half day still pays, 0 to 100. */
    half_day_percent: number;
}

/** What keeps the rule from being saved, or nothing. */
export function attendancePayProblem({ days_per_month, half_day_percent }: AttendancePay): string | null {
    if (!(Number.isInteger(days_per_month) && days_per_month >= 20 && days_per_month <= 31)) return 'The days in every month are a whole number from 20 to 31.';
    if (!(Number.isInteger(half_day_percent) && half_day_percent >= 0 && half_day_percent <= 100)) return 'The pay of a half day is a whole number from 0 to 100 percent.';
    return null;
}

/** What waits on the attendance deductions page, and why. */
export function deductionsNote(basis: AttendancePay['basis']): string {
    return basis === 'fixed'
        ? 'The pay is the same every month here, so absent days wait on this page for your review, together with late arrivals.'
        : 'Payroll takes absent days, unpaid leave and half days off the pay by itself, so only penalties for late arrival wait on this page.';
}
