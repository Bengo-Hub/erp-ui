// What a person does on a day, and how a pattern of days fills a roster. Plain functions without
// React, tested in node-tests/roster.test.ts.

import { daysBetween } from './iso-date.ts';

/** Longest cycle erp-api accepts: twelve weeks. */
export const MAX_CYCLE_DAYS = 84;

export interface Hours {
    start: string;
    end: string;
}

/** Hours, a day off, or null when the person keeps their usual shift. */
export type DayPlan = Hours | 'off' | null;

/** A work shift with its hours as HH:MM. */
export interface Shift extends Hours {
    id: string;
    name: string;
}

export interface RosterRow {
    employee_id: string;
    name: string;
    days: DayPlan[];
}

/** One step of a pattern (erp-api PatternStep). `shift_no` 1 is the shift that starts first. */
export interface PatternStep {
    kind: 'shift' | 'straight' | 'off';
    days: number;
    work_shift_id?: string;
    shift_no?: number;
}

const hm = (time?: string | null) => (time ?? '').slice(0, 5);

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** End of a day's hours in minutes from midnight; hours that pass midnight end on the next day. */
const endOf = (h: Hours) => minutes(h.end) + (minutes(h.end) <= minutes(h.start) ? 1440 : 0);

/** The shifts in use, the earliest first. */
export function usableShifts(shifts: { id: number | string; name?: string; start_time?: string | null; end_time?: string | null; is_active?: boolean }[]): Shift[] {
    return shifts
        .filter((s) => s.is_active !== false && hm(s.start_time) && hm(s.end_time))
        .map((s) => ({ id: String(s.id), name: s.name || 'Shift', start: hm(s.start_time), end: hm(s.end_time) }))
        .sort((a, b) => minutes(a.start) - minutes(b.start) || endOf(a) - endOf(b));
}

/** A straight day: from the start of the first shift to the end of the last. Needs two shifts. */
export function straightDay(shifts: Shift[]): Hours | null {
    if (shifts.length < 2) return null;
    const last = shifts.reduce((a, b) => (endOf(b) > endOf(a) ? b : a));
    return { start: shifts[0].start, end: last.end };
}

const sameHours = (a: Hours, b: Hours) => a.start === b.start && a.end === b.end;

export interface DayDescription {
    kind: 'shift' | 'straight' | 'hours' | 'off' | 'usual';
    label: string;
    /** Place of the shift in the list, for its colour. */
    index?: number;
}

/** What a day is called: the shift with these hours, a straight day, or the hours themselves. */
export function describeDay(day: DayPlan, shifts: Shift[]): DayDescription {
    if (day === null) return { kind: 'usual', label: 'Usual shift' };
    if (day === 'off') return { kind: 'off', label: 'Day off' };
    const index = shifts.findIndex((s) => sameHours(s, day));
    if (index >= 0) return { kind: 'shift', label: shifts[index].name, index };
    const straight = straightDay(shifts);
    if (straight && sameHours(straight, day)) return { kind: 'straight', label: 'Straight day' };
    return { kind: 'hours', label: 'Other hours' };
}

export const dayHours = (day: DayPlan) => (day && day !== 'off' ? (endOf(day) - minutes(day.start)) / 60 : 0);

/** Whether somebody with these hours is there for the whole of a shift. */
export function covers(day: DayPlan, shift: Shift): boolean {
    return !!day && day !== 'off' && minutes(day.start) <= minutes(shift.start) && endOf(day) >= endOf(shift);
}

/** A row in words, e.g. "4 Morning, 1 straight day, 2 days off". */
export function describeRow(days: DayPlan[], shifts: Shift[]): string {
    const counts = new Map<string, { n: number; d: DayDescription }>();
    for (const day of days) {
        const d = describeDay(day, shifts);
        const key = `${d.kind}${d.index ?? ''}`;
        const seen = counts.get(key);
        if (seen) seen.n++;
        else counts.set(key, { n: 1, d });
    }
    const order = ['shift', 'straight', 'hours', 'usual', 'off'];
    return [...counts.values()]
        .sort((a, b) => order.indexOf(a.d.kind) - order.indexOf(b.d.kind) || (a.d.index ?? 0) - (b.d.index ?? 0))
        .map(({ n, d }) => {
            const days = n === 1 ? 'day' : 'days';
            if (d.kind === 'off') return `${n} ${days} off`;
            if (d.kind === 'straight') return `${n} straight ${days}`;
            if (d.kind === 'hours') return `${n} ${days} with other hours`;
            if (d.kind === 'usual') return `${n} usual ${days}`;
            return `${n} ${d.label}`;
        })
        .join(', ');
}

/** Average hours a week over the cycle, to one decimal. */
export function weeklyHours(days: DayPlan[]): number {
    if (!days.length) return 0;
    const total = days.reduce((sum, d) => sum + dayHours(d), 0);
    return Math.round((total / days.length) * 70) / 10;
}

/**
 * The longest run of planned days without a day off, going round the cycle. Infinity when the row
 * has none at all. A usual day ends a run, because the roster does not say what it is.
 */
export function longestRun(days: DayPlan[]): number {
    if (days.length && days.every((d) => d && d !== 'off')) return Infinity;
    let best = 0;
    let run = 0;
    for (const day of [...days, ...days]) {
        run = day && day !== 'off' ? run + 1 : 0;
        best = Math.max(best, run);
    }
    return best;
}

/** The days of a pattern, or null when it needs a shift the company does not have. */
export function patternDays(steps: PatternStep[], shifts: Shift[]): DayPlan[] | null {
    const out: DayPlan[] = [];
    for (const step of steps) {
        let day: DayPlan;
        if (step.kind === 'off') day = 'off';
        else {
            const hours = step.kind === 'straight' ? straightDay(shifts) : step.work_shift_id ? shifts.find((s) => s.id === step.work_shift_id) : shifts[(step.shift_no ?? 1) - 1];
            if (!hours) return null;
            day = { start: hours.start, end: hours.end };
        }
        for (let i = 0; i < step.days; i++) out.push(day);
    }
    return out;
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;

/** The cycle a roster needs so that a pattern fits into it a whole number of times. */
export function cycleFor(pattern: number, cycle: number, everybody: boolean): number {
    if (!everybody) return lcm(cycle, pattern);
    // Whole weeks keep the weekday columns; a pattern that needs too many weeks keeps its own length.
    const weeks = lcm(7, pattern);
    return weeks <= 28 ? weeks : pattern;
}

/** Repeats rows until they fill a longer cycle, or cuts them to a shorter one. */
export function resizeRows(rows: RosterRow[], cycle: number): RosterRow[] {
    return rows.map((r) => ({ ...r, days: Array.from({ length: cycle }, (_, i) => (r.days.length ? r.days[i % r.days.length] : null)) }));
}

/**
 * Puts a pattern on the chosen people. Each next person starts `later` days further on in it, so
 * that they do not all get the same day off. Returns null when the cycle would become too long.
 */
export function fillWithPattern(rows: RosterRow[], cycle: number, chosen: Set<string>, pattern: DayPlan[], later: number): { cycle: number; rows: RosterRow[] } | null {
    if (!pattern.length) return null;
    const next = cycleFor(
        pattern.length,
        cycle,
        rows.every((r) => chosen.has(r.employee_id))
    );
    if (next > MAX_CYCLE_DAYS) return null;
    let place = 0;
    return {
        cycle: next,
        rows: resizeRows(rows, next).map((r) => {
            if (!chosen.has(r.employee_id)) return r;
            const from = place++ * later;
            return { ...r, days: r.days.map((_, i) => pattern[(i + from) % pattern.length]) };
        })
    };
}

/** Which day of the cycle (from 0) a date is. */
export function cycleDayOn(start: string, cycle: number, date: string): number {
    return ((daysBetween(start, date) % cycle) + cycle) % cycle;
}

/** "every week", "every 2 weeks" or "every 6 days". */
export function repeatText(cycle: number): string {
    if (cycle === 7) return 'every week';
    if (cycle % 7 === 0) return `every ${cycle / 7} weeks`;
    return cycle === 1 ? 'every day' : `every ${cycle} days`;
}
