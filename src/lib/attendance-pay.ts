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

/** What waits on the attendance deductions page, and why. */
export function deductionsNote(basis: AttendancePay['basis']): string {
    return basis === 'fixed'
        ? 'The pay is the same every month here, so absent days wait on this page for your review, together with late arrivals.'
        : 'Payroll takes absent days, unpaid leave and half days off the pay by itself, so only penalties for late arrival wait on this page.';
}
