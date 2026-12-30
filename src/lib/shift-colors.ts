import { type DayDescription } from '@/lib/roster';

/** Colours of shifts and days. Shifts take theirs by their place in the day, so two shifts of a company never look the same. */
export interface ShiftColor {
    bg: string;
    text: string;
    border: string;
    /** Solid swatch for legends. */
    dot: string;
}

const PALETTE: ShiftColor[] = [
    { bg: 'bg-sky-500/15', text: 'text-sky-800 dark:text-sky-200', border: 'border-sky-500/30', dot: 'bg-sky-500' },
    { bg: 'bg-violet-500/15', text: 'text-violet-800 dark:text-violet-200', border: 'border-violet-500/30', dot: 'bg-violet-500' },
    { bg: 'bg-emerald-500/15', text: 'text-emerald-800 dark:text-emerald-200', border: 'border-emerald-500/30', dot: 'bg-emerald-500' },
    { bg: 'bg-rose-500/15', text: 'text-rose-800 dark:text-rose-200', border: 'border-rose-500/30', dot: 'bg-rose-500' },
    { bg: 'bg-cyan-500/15', text: 'text-cyan-800 dark:text-cyan-200', border: 'border-cyan-500/30', dot: 'bg-cyan-500' },
    { bg: 'bg-fuchsia-500/15', text: 'text-fuchsia-800 dark:text-fuchsia-200', border: 'border-fuchsia-500/30', dot: 'bg-fuchsia-500' },
    { bg: 'bg-lime-500/15', text: 'text-lime-800 dark:text-lime-200', border: 'border-lime-500/30', dot: 'bg-lime-500' },
    { bg: 'bg-indigo-500/15', text: 'text-indigo-800 dark:text-indigo-200', border: 'border-indigo-500/30', dot: 'bg-indigo-500' }
];

const STRAIGHT: ShiftColor = { bg: 'bg-amber-500/20', text: 'text-amber-900 dark:text-amber-200', border: 'border-amber-500/40', dot: 'bg-amber-500' };
const HOURS: ShiftColor = { bg: 'bg-teal-500/15', text: 'text-teal-800 dark:text-teal-200', border: 'border-teal-500/30', dot: 'bg-teal-500' };
const OFF: ShiftColor = { bg: 'bg-muted', text: 'text-muted-foreground', border: 'border-border', dot: 'bg-muted-foreground/50' };
const USUAL: ShiftColor = { bg: 'bg-transparent', text: 'text-muted-foreground', border: 'border-dashed border-border', dot: 'bg-transparent ring-1 ring-border' };

export function dayColor(d: DayDescription): ShiftColor {
    if (d.kind === 'shift') return PALETTE[(d.index ?? 0) % PALETTE.length];
    if (d.kind === 'straight') return STRAIGHT;
    if (d.kind === 'hours') return HOURS;
    return d.kind === 'off' ? OFF : USUAL;
}
