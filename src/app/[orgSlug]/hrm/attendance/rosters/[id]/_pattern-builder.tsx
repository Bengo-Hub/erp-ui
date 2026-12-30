'use client';

import { AlertTriangle, Plus, Trash2, Wand2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/base';
import { Field, Input, Select } from '@/components/ui/form';
import { IconButton } from '@/components/ui/tooltip';
import { useSaveShiftPatterns, useShiftPatterns } from '@/hooks/use-attendance';
import { describeDay, describeRow, fillWithPattern, longestRun, MAX_CYCLE_DAYS, patternDays, repeatText, straightDay, weeklyHours, type DayPlan, type PatternStep, type RosterRow, type Shift } from '@/lib/roster';
import { dayColor } from '@/lib/shift-colors';
import { cn } from '@/lib/utils';

const SPREAD = [
    { value: 0, label: 'Everybody starts on the first step' },
    { value: 1, label: 'Each next person is 1 day further on' },
    { value: 2, label: 'Each next person is 2 days further on' },
    { value: 3, label: 'Each next person is 3 days further on' },
    { value: 7, label: 'Each next person is 1 week further on' }
];

/** Days as small coloured blocks. */
function Strip({ days, shifts, max = 14 }: { days: DayPlan[]; shifts: Shift[]; max?: number }) {
    return (
        <span className="flex flex-wrap gap-0.5" aria-hidden>
            {days.slice(0, max).map((day, i) => {
                const d = describeDay(day, shifts);
                const c = dayColor(d);
                return (
                    <span key={i} className={cn('flex size-5 items-center justify-center rounded border text-[10px] font-bold', c.bg, c.text, c.border)}>
                        {d.kind === 'off' ? '-' : d.kind === 'straight' ? 'S' : d.label.slice(0, 1)}
                    </span>
                );
            })}
            {days.length > max && <span className="self-end text-xs text-muted-foreground">…</span>}
        </span>
    );
}

/** What the shift of a step is called in the select: its id, or the kind of day. */
const stepValue = (step: PatternStep, shifts: Shift[]) => (step.kind === 'shift' ? (step.work_shift_id ?? shifts[(step.shift_no ?? 1) - 1]?.id ?? '') : step.kind);

/**
 * The rotation of a roster: steps that follow each other and then start again. It fills the days of
 * the people who are ticked; every single day can still be changed afterwards.
 */
export function PatternBuilder({ shifts, rows, cycle, onFill }: { shifts: Shift[]; rows: RosterRow[]; cycle: number; onFill: (cycle: number, rows: RosterRow[]) => void }) {
    const { data } = useShiftPatterns();
    const savePatterns = useSaveShiftPatterns();
    const patterns = useMemo(() => data?.value.patterns ?? [], [data]);

    const [picked, setPicked] = useState('');
    const [steps, setSteps] = useState<PatternStep[]>(() => [
        { kind: 'shift', shift_no: 1, days: 6 },
        { kind: 'off', days: 1 }
    ]);
    const [left, setLeft] = useState<Set<string>>(new Set());
    const [later, setLater] = useState(0);
    const [name, setName] = useState('');

    const chosen = useMemo(() => new Set(rows.map((r) => r.employee_id).filter((id) => !left.has(id))), [rows, left]);
    const days = useMemo(() => patternDays(steps, shifts), [steps, shifts]);
    const filled = days ? fillWithPattern(rows, cycle, chosen, days, later) : null;
    const straight = straightDay(shifts);
    const own = !!data?.customised;

    const setStep = (i: number, patch: Partial<PatternStep>) => {
        setPicked('');
        setSteps((all) => all.map((s, n) => (n === i ? { ...s, ...patch } : s)));
    };
    const setKind = (i: number, value: string) =>
        setStep(i, value === 'off' || value === 'straight' ? { kind: value, work_shift_id: undefined, shift_no: undefined } : { kind: 'shift', work_shift_id: value, shift_no: undefined });
    const toggle = (id: string) =>
        setLeft((was) => {
            const next = new Set(was);
            if (!next.delete(id)) next.add(id);
            return next;
        });

    const fill = () => {
        if (!filled) return;
        onFill(filled.cycle, filled.rows);
        const people = chosen.size === 1 ? '1 person' : `${chosen.size} people`;
        toast.success(filled.cycle === cycle ? `Filled ${people}` : `Filled ${people}. The roster now repeats ${repeatText(filled.cycle)}.`);
    };

    const savePattern = () => {
        const title = name.trim();
        const others = patterns.filter((p) => p.name.trim().toLowerCase() !== title.toLowerCase());
        savePatterns.mutate([...others, { name: title, steps }], {
            onSuccess: () => {
                setPicked(title);
                setName('');
            }
        });
    };

    return (
        <div className="grid gap-6 p-4 sm:p-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1fr)]">
            <section className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">1. Choose a pattern</h3>
                    {own && (
                        <button type="button" onClick={() => savePatterns.mutate(null)} disabled={savePatterns.isPending} className="text-xs font-medium text-primary hover:underline">
                            Back to the standard list
                        </button>
                    )}
                </div>
                <div className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-1">
                    {patterns.map((p) => {
                        const preview = patternDays(p.steps, shifts);
                        return (
                            <div key={p.name} className={cn('flex items-center rounded-lg border transition-colors', picked === p.name ? 'border-primary bg-primary/5' : 'border-border hover:bg-accent/40')}>
                                <button
                                    type="button"
                                    aria-pressed={picked === p.name}
                                    disabled={!preview}
                                    onClick={() => {
                                        setPicked(p.name);
                                        setSteps(p.steps.map((s) => ({ ...s })));
                                    }}
                                    className="min-w-0 flex-1 space-y-1.5 rounded-lg px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-60"
                                >
                                    <span className="block text-sm font-medium text-foreground">{p.name}</span>
                                    {preview ? <Strip days={preview} shifts={shifts} /> : <span className="block text-xs text-muted-foreground">Needs more work shifts than you have</span>}
                                </button>
                                {own && (
                                    <IconButton label={`Delete the pattern ${p.name}`} side="left" disabled={savePatterns.isPending} onClick={() => savePatterns.mutate(patterns.filter((x) => x.name !== p.name))}>
                                        <Trash2 className="size-4 text-muted-foreground" />
                                    </IconButton>
                                )}
                            </div>
                        );
                    })}
                </div>
            </section>

            <section className="space-y-3">
                <h3 className="text-sm font-semibold text-foreground">2. Set the steps</h3>
                <ol className="space-y-2">
                    {steps.map((step, i) => (
                        <li key={i} className="flex items-center gap-2">
                            <Select aria-label={`Step ${i + 1}: what they do`} value={stepValue(step, shifts)} onChange={(e) => setKind(i, e.target.value)} className="min-w-0 flex-1">
                                {!stepValue(step, shifts) && <option value="">Choose a shift</option>}
                                {shifts.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.name} ({s.start} to {s.end})
                                    </option>
                                ))}
                                {(straight || step.kind === 'straight') && <option value="straight">Straight day{straight ? ` (${straight.start} to ${straight.end})` : ''}</option>}
                                <option value="off">Day off</option>
                            </Select>
                            <span className="text-xs text-muted-foreground">for</span>
                            <Input
                                type="number"
                                min={1}
                                max={MAX_CYCLE_DAYS}
                                aria-label={`Step ${i + 1}: number of days`}
                                value={step.days}
                                onChange={(e) => setStep(i, { days: Math.min(MAX_CYCLE_DAYS, Math.max(1, Math.round(Number(e.target.value)) || 1)) })}
                                className="w-16 text-center"
                            />
                            <span className="w-8 text-xs text-muted-foreground">{step.days === 1 ? 'day' : 'days'}</span>
                            <IconButton
                                label="Remove this step"
                                side="left"
                                disabled={steps.length === 1}
                                onClick={() => {
                                    setPicked('');
                                    setSteps((all) => all.filter((_, n) => n !== i));
                                }}
                            >
                                <Trash2 className="size-4 text-muted-foreground" />
                            </IconButton>
                        </li>
                    ))}
                </ol>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                        setPicked('');
                        setSteps((all) => [...all, { kind: 'off', days: 1 }]);
                    }}
                >
                    <Plus className="mr-1.5 size-3.5" /> Add a step
                </Button>

                {days ? (
                    <div className="space-y-2 rounded-lg bg-muted/50 p-3">
                        <Strip days={days} shifts={shifts} max={28} />
                        <p className="text-xs text-foreground">
                            {describeRow(days, shifts)}. Then it starts again. About {weeklyHours(days)} hours a week.
                        </p>
                        {longestRun(days) > 6 && (
                            <p className="flex gap-1.5 text-xs text-amber-700 dark:text-amber-400">
                                <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
                                More than 6 days in a row without a day off. The Employment Act asks for one rest day in every seven.
                            </p>
                        )}
                    </div>
                ) : (
                    <p className="text-xs text-destructive">A step names a shift that does not exist. Choose another one, or add it under Work Shifts.</p>
                )}

                <form
                    className="flex items-end gap-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (name.trim() && days) savePattern();
                    }}
                >
                    <Field label="Keep this pattern for next time" htmlFor="pattern-name" className="flex-1">
                        <Input id="pattern-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name of the pattern" maxLength={80} />
                    </Field>
                    <Button type="submit" variant="outline" size="sm" className="h-[38px]" disabled={!name.trim() || !days || savePatterns.isPending}>
                        Save pattern
                    </Button>
                </form>
            </section>

            <section className="space-y-3">
                <h3 className="text-sm font-semibold text-foreground">3. Choose who follows it</h3>
                {rows.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Add people to the roster first.</p>
                ) : (
                    <>
                        <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto">
                            {rows.map((r) => {
                                const on = chosen.has(r.employee_id);
                                return (
                                    <button
                                        key={r.employee_id}
                                        type="button"
                                        aria-pressed={on}
                                        onClick={() => toggle(r.employee_id)}
                                        className={cn(
                                            'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                                            on ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:bg-accent'
                                        )}
                                    >
                                        {r.name}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="flex gap-3 text-xs font-medium text-primary">
                            <button type="button" className="hover:underline" onClick={() => setLeft(new Set())}>
                                Everybody
                            </button>
                            <button type="button" className="hover:underline" onClick={() => setLeft(new Set(rows.map((r) => r.employee_id)))}>
                                Nobody
                            </button>
                        </div>
                        <Field label="Spread the days off" htmlFor="pattern-spread" help="People further on in the pattern get their day off on another day, so somebody is always there.">
                            <Select id="pattern-spread" value={later} onChange={(e) => setLater(Number(e.target.value))}>
                                {SPREAD.map((o) => (
                                    <option key={o.value} value={o.value}>
                                        {o.label}
                                    </option>
                                ))}
                            </Select>
                        </Field>
                        {days && !filled && <p className="text-xs text-destructive">This pattern does not fit the cycle of the other people. Fill everybody with it, or make a roster of its own for these people.</p>}
                        {filled && filled.cycle !== cycle && <p className="text-xs text-muted-foreground">The roster will repeat {repeatText(filled.cycle)}, so that the pattern fits.</p>}
                        <Button type="button" onClick={fill} disabled={!filled || chosen.size === 0} className="w-full">
                            <Wand2 className="mr-2 size-4" /> Fill {chosen.size === rows.length ? 'everybody' : chosen.size === 1 ? '1 person' : `${chosen.size} people`}
                        </Button>
                    </>
                )}
            </section>
        </div>
    );
}
