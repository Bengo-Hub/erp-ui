// A shift in words, for the staff page and the attendance records. Plain functions without React,
// tested in node-tests/shift-text.test.ts.

/** A shift, or planned hours without one (a straight day). Hours are HH:MM. */
export interface ShiftHours {
    name?: string;
    start_time?: string;
    end_time?: string;
    /** A planned day off. */
    off?: boolean;
}

/** Where a shift comes from (erp-api DayShift.source). */
export type ShiftSource = 'override' | 'roster' | 'employee' | 'default' | 'clock_in' | 'forced' | 'none';

/** The shift somebody works now (erp-api CurrentShift). */
export interface CurrentShift extends ShiftHours {
    work_shift_id?: string;
    source: ShiftSource;
    /** The day the shift is of: today, or the last clock-in of somebody nothing is planned for. */
    date: string;
    /** Today's plan, when they came in for another shift. */
    planned?: ShiftHours;
    /** The first day on which the plan changes. */
    next?: ShiftHours & { date: string };
}

/** "Morning, 07:30 to 15:30", "Day off", or nothing when there is no shift. */
export function shiftText(s: ShiftHours | null | undefined): string {
    if (!s) return '';
    if (s.off) return 'Day off';
    const hours = s.start_time && s.end_time ? `${s.start_time.slice(0, 5)} to ${s.end_time.slice(0, 5)}` : '';
    return [s.name, hours].filter(Boolean).join(', ');
}

/** Why this is somebody's shift. `day` writes a date the way the page does. */
export function shiftReason(s: CurrentShift, today: string, day: (iso: string) => string): string {
    switch (s.source) {
        case 'clock_in':
            return s.date === today ? "From today's clock-in." : `From the clock-in on ${day(s.date)}. Nothing is planned.`;
        case 'roster':
            return 'From the roster.';
        case 'override':
            return 'Changed for this day in the shift planner.';
        case 'forced':
            return 'Chosen by HR at the clock-in.';
        case 'employee':
            return 'The standard shift.';
        case 'default':
            return "The company's usual shift.";
        default:
            return 'Nothing is planned, and there is no clock-in from the last 14 days.';
    }
}

/** When and to what the shift changes next. */
export function nextShiftText(next: CurrentShift['next'], day: (iso: string) => string): string {
    if (!next) return '';
    return next.off ? `Day off on ${day(next.date)}.` : `From ${day(next.date)}: ${shiftText(next)}.`;
}

/** The shift an attendance record was made for, and the planned one when that was another. */
export function recordShift(metadata: unknown): { shift: string; planned: string } {
    const m = (metadata ?? {}) as Record<string, string | undefined>;
    return {
        shift: shiftText({ name: m.shift_name, start_time: m.shift_start, end_time: m.shift_end }),
        planned: shiftText({ name: m.planned_shift_name, start_time: m.planned_shift_start, end_time: m.planned_shift_end })
    };
}
