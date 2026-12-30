// Rosters and planned weeks as print-outs. Plain functions without React, tested in
// node-tests/roster-print.test.ts.

import { addDays, dayLabel } from './iso-date.ts';
import { printTable, type PrintColumn, type PrintTable } from './print-sheet.ts';
import { dayHours, describeDay, straightDay, type DayPlan, type Shift } from './roster.ts';

export interface PlanRow {
    name: string;
    days: DayPlan[];
}

const SHORT: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };

/** What one day says on paper: "Morning 07:30-15:30", "Off". */
export function dayText(day: DayPlan, shifts: Shift[]): string {
    if (day === null) return 'Usual';
    if (day === 'off') return 'Off';
    const { kind, label } = describeDay(day, shifts);
    const hours = `${day.start}-${day.end}`;
    return kind === 'hours' ? hours : `${kind === 'straight' ? 'Straight' : label} ${hours}`;
}

/** One table per week, with everybody's days and hours. `first` is the date of the first day. */
export function planTables(rows: PlanRow[], first: string, shifts: Shift[]): PrintTable[] {
    const length = Math.max(0, ...rows.map((r) => r.days.length));
    return Array.from({ length: Math.ceil(length / 7) }, (_, week) => {
        const from = week * 7;
        const to = Math.min(from + 7, length);
        const columns: PrintColumn<PlanRow>[] = [
            { header: 'Name', text: (r) => r.name, width: 1.6 },
            ...Array.from({ length: to - from }, (_, i): PrintColumn<PlanRow> => ({ header: dayLabel(addDays(first, from + i)), text: (r) => dayText(r.days[from + i] ?? null, shifts), center: true })),
            {
                header: 'Hours',
                text: (r) => Math.round(r.days.slice(from, to).reduce((sum, d) => sum + dayHours(d), 0) * 10) / 10,
                width: 0.6,
                number: true
            }
        ];
        return printTable(columns, rows, `${dayLabel(addDays(first, from), SHORT)} to ${dayLabel(addDays(first, to - 1), { ...SHORT, year: 'numeric' })}`);
    });
}

/** The hours behind the names of the shifts, for the foot of a print-out. */
export function shiftNotes(shifts: Shift[]): string[] {
    const straight = straightDay(shifts);
    const parts = shifts.map((s) => `${s.name}: ${s.start} to ${s.end}`);
    if (straight) parts.push(`Straight day: ${straight.start} to ${straight.end}`);
    return parts.length ? [`${parts.join('. ')}.`] : [];
}
