'use client';

import { CalendarOff, Clock, Undo2 } from 'lucide-react';
import { useRef, useState } from 'react';

import { AnchoredPopover } from '@bengo-hub/shared-ui-lib/data-table';

import { Button } from '@/components/ui/base';
import { Input } from '@/components/ui/form';
import { describeDay, straightDay, type DayPlan, type Shift } from '@/lib/roster';
import { dayColor } from '@/lib/shift-colors';
import { cn } from '@/lib/utils';

// The pieces the roster page and the shift planner share: how a day looks, the choices for a day,
// and the row of days to paint with.

export interface DayPick {
    day: DayPlan;
    /** Also make the next day a day off. */
    restAfter?: boolean;
}

const hours = (day: DayPlan) => (day && day !== 'off' ? `${day.start} to ${day.end}` : '');

interface DayOption {
    key: string;
    label: string;
    day: DayPlan;
}

function dayOptions(shifts: Shift[]): DayOption[] {
    const out: DayOption[] = shifts.map((s) => ({ key: s.id, label: s.name, day: { start: s.start, end: s.end } }));
    const straight = straightDay(shifts);
    if (straight) out.push({ key: 'straight', label: 'Straight day', day: straight });
    out.push({ key: 'off', label: 'Day off', day: 'off' });
    return out;
}

const Swatch = ({ day, shifts }: { day: DayPlan; shifts: Shift[] }) => <span className={cn('size-3 shrink-0 rounded-full', dayColor(describeDay(day, shifts)).dot)} aria-hidden />;

/** What one day says inside its cell. */
export function DayFace({ day, shifts }: { day: DayPlan; shifts: Shift[] }) {
    const d = describeDay(day, shifts);
    if (d.kind === 'usual') return <span className="text-[11px]">Usual</span>;
    if (d.kind === 'off') return <span className="font-medium">Off</span>;
    return (
        <span className="flex flex-col items-center leading-tight">
            {d.kind !== 'hours' && <span className="max-w-full truncate font-semibold">{d.kind === 'straight' ? 'Straight' : d.label}</span>}
            {day && day !== 'off' && (
                <span className={cn('tabular-nums', d.kind === 'hours' ? 'text-[11px] font-semibold' : 'text-[10px] opacity-80')}>
                    {day.start}
                    <span className="opacity-60">-</span>
                    {day.end}
                </span>
            )}
        </span>
    );
}

/** A button that shows a day; the same in the roster and in the planner. */
export function DayButton({ day, shifts, label, marked, className, ...props }: { day: DayPlan; shifts: Shift[]; label: string; marked?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
    const d = describeDay(day, shifts);
    const c = dayColor(d);
    return (
        <button
            type="button"
            aria-label={`${label}: ${d.label}${hours(day) ? `, ${hours(day)}` : ''}`}
            className={cn(
                'relative flex h-11 w-full min-w-[4.5rem] items-center justify-center rounded-lg border px-1 text-xs transition-shadow hover:ring-2 hover:ring-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none',
                c.bg,
                c.text,
                c.border,
                className
            )}
            {...props}
        >
            <DayFace day={day} shifts={shifts} />
            {marked && <span className="absolute right-1 top-1 size-1.5 rounded-full bg-primary" aria-hidden />}
        </button>
    );
}

/** The kinds of day as a legend. Choosing one lets the person paint days with it. */
export function DayBrush({ shifts, value, onChange, usual }: { shifts: Shift[]; value: DayPlan | undefined; onChange: (day: DayPlan | undefined) => void; usual?: boolean }) {
    const options = dayOptions(shifts);
    if (usual) options.push({ key: 'usual', label: 'Usual shift', day: null });
    const same = (a: DayPlan | undefined, b: DayPlan) => a !== undefined && JSON.stringify(a) === JSON.stringify(b);
    return (
        <div role="group" aria-label="Kinds of day to paint with" className="flex flex-wrap items-center gap-1.5">
            {options.map((o) => {
                const on = same(value, o.day);
                return (
                    <button
                        key={o.key}
                        type="button"
                        aria-pressed={on}
                        onClick={() => onChange(on ? undefined : o.day)}
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                            on ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card text-foreground hover:bg-accent'
                        )}
                    >
                        <Swatch day={o.day} shifts={shifts} />
                        {o.label}
                        {hours(o.day) && <span className="hidden text-[10px] font-normal text-muted-foreground sm:inline">{hours(o.day)}</span>}
                    </button>
                );
            })}
        </div>
    );
}

const itemClass = 'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none';

/** The choices for one day: a shift, a straight day, other hours, a day off, or back to what applies otherwise. */
export function DayPicker({ shifts, current, title, back, onPick, onClose }: { shifts: Shift[]; current: DayPlan; title: string; back?: { label: string; onClick: () => void }; onPick: (pick: DayPick) => void; onClose: () => void }) {
    // Anchored on the table cell this menu is rendered in; the shared popover draws it with fixed
    // positioning, so the scrolling table does not clip it.
    const anchorRef = useRef<HTMLElement | null>(null);
    const start = current && current !== 'off' ? current : (shifts[0] ?? { start: '08:00', end: '17:00' });
    const [own, setOwn] = useState<{ start: string; end: string } | null>(null);
    const straight = straightDay(shifts);

    return (
        <>
            <span
                aria-hidden
                className="hidden"
                ref={(el) => {
                    anchorRef.current = el?.parentElement ?? null;
                }}
            />
            <AnchoredPopover open onClose={onClose} anchorRef={anchorRef} width={256}>
                <div className="-m-1 text-popover-foreground">
                    <p className="px-2.5 py-1.5 text-xs font-semibold text-muted-foreground">{title}</p>
                    <div className="max-h-72 overflow-y-auto">
                        {dayOptions(shifts).map((o) => (
                            <button key={o.key} type="button" onClick={() => onPick({ day: o.day })} className={itemClass}>
                                {o.day === 'off' ? <CalendarOff className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /> : <Swatch day={o.day} shifts={shifts} />}
                                <span className="min-w-0 flex-1 truncate font-medium">{o.label}</span>
                                <span className="shrink-0 text-[10px] text-muted-foreground">{hours(o.day)}</span>
                            </button>
                        ))}
                        {straight && (
                            <button type="button" onClick={() => onPick({ day: straight, restAfter: true })} className={itemClass}>
                                <Swatch day={straight} shifts={shifts} />
                                <span className="min-w-0 flex-1 font-medium">Straight day, next day off</span>
                            </button>
                        )}
                        {own ? (
                            <form
                                className="flex items-end gap-1.5 px-2.5 py-2"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    if (own.start && own.end) onPick({ day: own });
                                }}
                            >
                                <Input type="time" aria-label="Start" required value={own.start} onChange={(e) => setOwn({ ...own, start: e.target.value })} className="px-2 py-1.5 text-xs" />
                                <Input type="time" aria-label="End" required value={own.end} onChange={(e) => setOwn({ ...own, end: e.target.value })} className="px-2 py-1.5 text-xs" />
                                <Button type="submit" size="sm">
                                    Set
                                </Button>
                            </form>
                        ) : (
                            <button type="button" onClick={() => setOwn({ start: start.start, end: start.end })} className={itemClass}>
                                <Clock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                                <span className="font-medium">Other hours</span>
                            </button>
                        )}
                    </div>
                    {back && (
                        <div className="mt-1 border-t border-border pt-1">
                            <button type="button" onClick={back.onClick} className={cn(itemClass, 'text-muted-foreground')}>
                                <Undo2 className="size-3.5 shrink-0" aria-hidden />
                                {back.label}
                            </button>
                        </div>
                    )}
                </div>
            </AnchoredPopover>
        </>
    );
}
