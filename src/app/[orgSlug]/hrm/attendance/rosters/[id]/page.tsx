'use client';

import { AlertTriangle, ArrowLeft, ChevronDown, PaintBucket, Trash2, Undo2, UserPlus } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { Fragment, useEffect, useMemo, useState } from 'react';

import { DayBrush, DayButton, DayPicker, type DayPick } from '@/components/attendance/day-picker';
import { Button, Card } from '@/components/ui/base';
import { Combobox } from '@/components/ui/combobox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field, Input, Select } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { PrintMenu } from '@/components/ui/print-menu';
import { DetailSkeleton, EmptyState, ErrorState } from '@/components/ui/states';
import { IconButton, Tooltip } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useAttendanceStaff, useRoster, useSaveRoster, useWorkShifts } from '@/hooks/use-attendance';
import { type RosterDay, type RosterPlan, type WorkShift } from '@/lib/api/attendance';
import { normalizeList } from '@/lib/api/drf';
import { outletFact } from '@/lib/api/print';
import { todayISO } from '@/lib/format';
import { addDays, dayLabel, daysBetween, mondayOf } from '@/lib/iso-date';
import { covers, cycleDayOn, describeRow, longestRun, MAX_CYCLE_DAYS, repeatText, resizeRows, usableShifts, weeklyHours, type DayPlan, type RosterRow, type Shift } from '@/lib/roster';
import { planTables, shiftNotes } from '@/lib/roster-print';
import { dayColor } from '@/lib/shift-colors';
import { cn } from '@/lib/utils';
import { useOutletFilterStore } from '@/store/outlet-filter';

import { PatternBuilder } from './_pattern-builder';

const MANAGE = 'hrm.attendance.manage';
const LONG_DATE: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };

interface Draft {
    name: string;
    start: string;
    cycle: number;
    rows: RosterRow[];
}

function toDraft(plan: RosterPlan): Draft {
    return {
        name: plan.name,
        start: plan.start_date.slice(0, 10),
        cycle: plan.cycle_days,
        rows: plan.people.map((p) => {
            const days: DayPlan[] = Array(plan.cycle_days).fill(null);
            for (const d of p.days) {
                if (d.is_off_day) days[d.cycle_day - 1] = 'off';
                else if (d.start_time && d.end_time) days[d.cycle_day - 1] = { start: d.start_time.slice(0, 5), end: d.end_time.slice(0, 5) };
            }
            return { employee_id: p.employee_id, name: p.name ?? 'Unnamed', days };
        })
    };
}

function toPlan(draft: Draft, id?: string): RosterPlan {
    return {
        id,
        name: draft.name.trim(),
        cycle_days: draft.cycle,
        start_date: draft.start,
        people: draft.rows.map((r) => ({
            employee_id: r.employee_id,
            days: r.days.flatMap((d, i): RosterDay[] => {
                if (d === null) return [];
                return [d === 'off' ? { cycle_day: i + 1, is_off_day: true } : { cycle_day: i + 1, start_time: d.start, end_time: d.end, is_off_day: false }];
            })
        }))
    };
}

/** A roster on one page: how it repeats, the pattern that fills it, and everybody's days. */
export default function RosterPage() {
    const params = useParams();
    const id = String(params?.id ?? 'new');
    const isNew = id === 'new';
    const roster = useRoster(isNew ? null : id);
    const { data: shiftsData, isLoading: shiftsLoading } = useWorkShifts({ page_size: 200 });
    const shifts = useMemo(() => usableShifts(normalizeList<WorkShift>(shiftsData).results), [shiftsData]);

    if (roster.error) return <ErrorState error={roster.error} onRetry={roster.refetch} />;
    if (shiftsLoading || (!isNew && !roster.data)) {
        return (
            <div className="p-4 sm:p-6">
                <DetailSkeleton />
            </div>
        );
    }
    const initial = roster.data ? toDraft(roster.data) : { name: '', start: mondayOf(todayISO()), cycle: 7, rows: [] };
    return <RosterEditor key={id} id={isNew ? undefined : id} initial={initial} shifts={shifts} base={`/${params?.orgSlug}/hrm/attendance`} />;
}

function RosterEditor({ id, initial, shifts, base }: { id?: string; initial: Draft; shifts: Shift[]; base: string }) {
    const router = useRouter();
    const { hasPermission } = useAppPermissions();
    const canEdit = hasPermission(MANAGE);
    const outletId = useOutletFilterStore((s) => s.selectedOutlet?.id);
    const { data: staff = [] } = useAttendanceStaff(outletId);
    const save = useSaveRoster();

    const [saved, setSaved] = useState(initial);
    const [draft, setDraft] = useState(initial);
    const [past, setPast] = useState<Draft[]>([]);
    const [brush, setBrush] = useState<DayPlan | undefined>(undefined);
    const [openCell, setOpenCell] = useState<string | null>(null);
    const [patternOpen, setPatternOpen] = useState(!id);
    const [otherCycle, setOtherCycle] = useState(false);
    const [leaving, setLeaving] = useState(false);

    const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
    useEffect(() => {
        if (!dirty) return;
        const warn = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);

    /** Changes the plan and remembers how it was, for Undo. */
    const change = (patch: Partial<Draft>) => {
        setPast((p) => [...p.slice(-19), draft]);
        setDraft({ ...draft, ...patch });
    };
    const setDays = (rowId: string, set: (days: DayPlan[]) => DayPlan[]) => change({ rows: draft.rows.map((r) => (r.employee_id === rowId ? { ...r, days: set(r.days) } : r)) });
    const setCycle = (cycle: number) => change({ cycle, rows: resizeRows(draft.rows, cycle) });

    const pick = (rowId: string, day: number, p: DayPick) => {
        setOpenCell(null);
        setDays(rowId, (days) => days.map((d, i) => (i === day ? p.day : p.restAfter && i === (day + 1) % days.length ? 'off' : d)));
    };

    const today = todayISO();
    const wholeWeeks = draft.cycle % 7 === 0;
    // The dates above the columns are those of the round that is running now, or of the first one.
    const round = Math.max(0, Math.floor(daysBetween(draft.start, today) / draft.cycle));
    const firstDate = addDays(draft.start, round * draft.cycle);
    const todayColumn = today >= draft.start ? cycleDayOn(draft.start, draft.cycle, today) : -1;
    const columns = Array.from({ length: draft.cycle }, (_, i) => ({ i, date: addDays(firstDate, i), weekStart: wholeWeeks && i > 0 && i % 7 === 0 }));

    const onRoster = new Set(draft.rows.map((r) => r.employee_id));
    const others = staff.filter((s) => !onRoster.has(s.id));
    const add = (ids: string[]) => change({ rows: [...draft.rows, ...others.filter((s) => ids.includes(s.id)).map((s) => ({ employee_id: s.id, name: s.name, days: Array(draft.cycle).fill(null) as DayPlan[] }))] });

    const problem = !draft.name.trim() ? 'Give the roster a name first' : !draft.start ? 'Choose the first day' : '';
    const submit = () =>
        save.mutate(toPlan(draft, id), {
            onSuccess: (plan) => {
                if (!id && plan.id) {
                    router.replace(`${base}/rosters/${plan.id}`);
                    return;
                }
                const now = toDraft(plan);
                setSaved(now);
                setDraft(now);
                setPast([]);
            }
        });

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <button
                type="button"
                onClick={() => (dirty ? setLeaving(true) : router.push(`${base}/rosters`))}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
                <ArrowLeft className="size-4" aria-hidden /> Rosters
            </button>
            <PageHeader
                title={draft.name.trim() || 'New roster'}
                subtitle="A plan that repeats by itself. To change a single date only, use the shift planner."
                actions={
                    <>
                        {dirty && <span className="text-xs text-muted-foreground">Not saved yet</span>}
                        <PrintMenu
                            disabled={!draft.rows.length}
                            sheet={() => ({
                                title: 'Staff roster',
                                subtitle: draft.name.trim() || undefined,
                                meta: [...outletFact(), ['Repeats', repeatText(draft.cycle)], ['From', dayLabel(draft.start, LONG_DATE)], ['People', String(draft.rows.length)]],
                                tables: planTables(draft.rows, firstDate, shifts),
                                notes: [...shiftNotes(shifts), ...(dirty ? ['Draft: this roster has changes that are not saved yet.'] : [])]
                            })}
                        />
                        {canEdit && (
                            <>
                                <Button variant="outline" size="sm" disabled={!past.length} onClick={() => { setDraft(past[past.length - 1]); setPast((p) => p.slice(0, -1)); }}>
                                    <Undo2 className="mr-1.5 size-4" /> Undo
                                </Button>
                                <Button size="sm" disabled={!!problem || !dirty || save.isPending} title={problem || undefined} onClick={submit}>
                                    {save.isPending ? 'Saving…' : 'Save roster'}
                                </Button>
                            </>
                        )}
                    </>
                }
            />

            <Card className="p-4 sm:p-5">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.4fr)]">
                    <Field label="Name" htmlFor="roster-name" required>
                        <Input id="roster-name" value={draft.name} disabled={!canEdit} placeholder="For example: Kitchen and service" maxLength={120} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                    </Field>
                    <Field label="First day" htmlFor="roster-start" required>
                        <Input id="roster-start" type="date" value={draft.start} disabled={!canEdit} onChange={(e) => e.target.value && change({ start: e.target.value })} />
                    </Field>
                    <Field label="Repeats" htmlFor="roster-cycle" className="sm:col-span-2 lg:col-span-1">
                        <div className="flex gap-2">
                            <Select
                                id="roster-cycle"
                                disabled={!canEdit}
                                value={otherCycle || !wholeWeeks || draft.cycle > 28 ? 'other' : draft.cycle}
                                onChange={(e) => {
                                    setOtherCycle(e.target.value === 'other');
                                    if (e.target.value !== 'other') setCycle(Number(e.target.value));
                                }}
                            >
                                {[7, 14, 21, 28].map((n) => (
                                    <option key={n} value={n}>
                                        {n === 7 ? 'Every week' : `Every ${n / 7} weeks`}
                                    </option>
                                ))}
                                <option value="other">Every number of days</option>
                            </Select>
                            {(otherCycle || !wholeWeeks || draft.cycle > 28) && (
                                <Input
                                    type="number"
                                    min={1}
                                    max={MAX_CYCLE_DAYS}
                                    aria-label="Number of days"
                                    disabled={!canEdit}
                                    value={draft.cycle}
                                    onChange={(e) => setCycle(Math.min(MAX_CYCLE_DAYS, Math.max(1, Math.round(Number(e.target.value)) || 1)))}
                                    className="w-20 text-center"
                                />
                            )}
                        </div>
                    </Field>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">
                    Starts on {dayLabel(draft.start, LONG_DATE)} and repeats <strong className="font-semibold text-foreground">{repeatText(draft.cycle)}</strong>, until you change it.
                    {todayColumn >= 0 && ` Today is day ${todayColumn + 1} of ${draft.cycle}.`}
                </p>
            </Card>

            {canEdit && (
                <Card>
                    <button type="button" aria-expanded={patternOpen} onClick={() => setPatternOpen((v) => !v)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-accent/40 sm:px-5">
                        <span>
                            <span className="block text-sm font-semibold text-foreground">Fill with a rotation</span>
                            <span className="block text-xs text-muted-foreground">For example: 5 days early, 1 straight day, 1 day off, and again. You can change any day afterwards.</span>
                        </span>
                        <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', patternOpen && 'rotate-180')} aria-hidden />
                    </button>
                    {patternOpen && (
                        <div className="border-t border-border">
                            <PatternBuilder shifts={shifts} rows={draft.rows} cycle={draft.cycle} onFill={(cycle, rows) => { setOtherCycle(false); change({ cycle, rows }); }} />
                        </div>
                    )}
                </Card>
            )}

            <Card>
                {canEdit && (
                    <div className="space-y-3 border-b border-border p-4">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="w-full sm:w-72">
                                <Combobox value="" onChange={(v) => v && add([v])} options={others.map((s) => ({ value: s.id, label: s.name }))} placeholder="Add somebody…" searchPlaceholder="Search staff…" emptyText="Everybody is on the roster" />
                            </div>
                            {others.length > 0 && (
                                <Button variant="outline" size="sm" className="h-[38px]" onClick={() => add(others.map((s) => s.id))}>
                                    <UserPlus className="mr-1.5 size-4" /> Add {draft.rows.length ? `the other ${others.length}` : `all ${others.length}`}
                                </Button>
                            )}
                            <p className="text-xs text-muted-foreground">Somebody you add leaves the roster they were on.</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                            <DayBrush shifts={shifts} value={brush} onChange={setBrush} usual />
                            <p className="text-xs text-muted-foreground">{brush === undefined ? 'Click a day to change it, or choose a colour here and click the days to paint.' : 'Now click the days to paint. Click the colour again to stop.'}</p>
                        </div>
                    </div>
                )}

                {draft.rows.length === 0 ? (
                    <EmptyState title="Nobody is on this roster yet" description="Add the people above. Then fill their days with a rotation, or click the days one by one." />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full border-separate border-spacing-0 text-sm">
                            <thead>
                                {draft.cycle > 7 && wholeWeeks && (
                                    <tr className="text-xs text-muted-foreground">
                                        <th className="sticky left-0 z-20 bg-card" />
                                        {Array.from({ length: draft.cycle / 7 }, (_, w) => (
                                            <th key={w} colSpan={7} scope="colgroup" className={cn('pt-3 text-left font-semibold', w > 0 && 'border-l border-border pl-3')}>
                                                Week {w + 1}
                                            </th>
                                        ))}
                                        <th />
                                    </tr>
                                )}
                                <tr>
                                    <th scope="col" className="sticky left-0 z-20 min-w-[10rem] border-b border-border bg-card px-3 py-2 text-left text-xs font-semibold text-muted-foreground sm:min-w-[15rem] sm:px-4">
                                        {draft.rows.length === 1 ? '1 person' : `${draft.rows.length} people`}
                                    </th>
                                    {columns.map((c) => (
                                        <th key={c.i} scope="col" className={cn('border-b border-border px-1 py-2 text-center text-xs font-semibold', c.weekStart && 'border-l', c.i === todayColumn ? 'bg-primary/10 text-primary' : 'text-muted-foreground')}>
                                            <span className="block">{wholeWeeks ? dayLabel(c.date, { weekday: 'short' }) : `Day ${c.i + 1}`}</span>
                                            <span className="block font-normal">{dayLabel(c.date, wholeWeeks ? { day: 'numeric', month: 'short' } : undefined)}</span>
                                            {brush !== undefined && (
                                                <button type="button" onClick={() => change({ rows: draft.rows.map((r) => ({ ...r, days: r.days.map((d, i) => (i === c.i ? brush : d)) })) })} className="mt-0.5 font-medium text-primary hover:underline">
                                                    Fill all
                                                </button>
                                            )}
                                        </th>
                                    ))}
                                    <th scope="col" className="border-b border-border px-3 py-2 text-right text-xs font-semibold text-muted-foreground">
                                        Hours a week
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {draft.rows.map((r) => (
                                    <tr key={r.employee_id} className="group">
                                        <th scope="row" className="sticky left-0 z-10 border-b border-border/60 bg-card px-3 py-2 text-left sm:px-4">
                                            <span className="flex items-center gap-1.5 font-medium text-foreground">
                                                {r.name}
                                                {longestRun(r.days) > 6 && (
                                                    <Tooltip side="right" content="More than 6 days in a row without a day off">
                                                        <span tabIndex={0} className="text-amber-600">
                                                            <AlertTriangle className="size-3.5" aria-label="More than 6 days in a row without a day off" />
                                                        </span>
                                                    </Tooltip>
                                                )}
                                            </span>
                                            <span className="hidden text-xs font-normal text-muted-foreground sm:block">{describeRow(r.days, shifts)}</span>
                                        </th>
                                        {columns.map((c) => {
                                            const key = `${r.employee_id}|${c.i}`;
                                            const day = r.days[c.i] ?? null;
                                            const label = `${r.name}, ${wholeWeeks ? dayLabel(c.date, { weekday: 'long' }) : `day ${c.i + 1}`}`;
                                            return (
                                                <td key={c.i} className={cn('border-b border-border/60 p-1', c.weekStart && 'border-l', c.i === todayColumn && 'bg-primary/5')}>
                                                    <DayButton
                                                        day={day}
                                                        shifts={shifts}
                                                        label={label}
                                                        disabled={!canEdit}
                                                        onClick={() => (brush !== undefined ? pick(r.employee_id, c.i, { day: brush }) : setOpenCell(openCell === key ? null : key))}
                                                    />
                                                    {openCell === key && (
                                                        <DayPicker
                                                            shifts={shifts}
                                                            current={day}
                                                            title={`${label}, ${repeatText(draft.cycle)}`}
                                                            back={{ label: 'Usual shift of this person', onClick: () => pick(r.employee_id, c.i, { day: null }) }}
                                                            onPick={(p) => pick(r.employee_id, c.i, p)}
                                                            onClose={() => setOpenCell(null)}
                                                        />
                                                    )}
                                                </td>
                                            );
                                        })}
                                        <td className="border-b border-border/60 px-3 py-2">
                                            <div className="flex items-center justify-end gap-1">
                                                <span className="font-medium tabular-nums text-foreground">{weeklyHours(r.days)}</span>
                                                {canEdit && brush !== undefined && (
                                                    <IconButton label="Fill the whole row" side="left" onClick={() => setDays(r.employee_id, (days) => days.map(() => brush))}>
                                                        <PaintBucket className="size-4 text-primary" />
                                                    </IconButton>
                                                )}
                                                {canEdit && (
                                                    <IconButton label="Take off this roster" side="left" onClick={() => change({ rows: draft.rows.filter((x) => x.employee_id !== r.employee_id) })}>
                                                        <Trash2 className="size-4 text-muted-foreground" />
                                                    </IconButton>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                {shifts.map((s, n) => (
                                    <Fragment key={s.id}>
                                        <tr>
                                            <th scope="row" className="sticky left-0 z-10 bg-card px-3 py-1.5 text-left text-xs font-medium text-muted-foreground sm:px-4">
                                                <span className="flex items-center gap-1.5">
                                                    <span className={cn('size-2.5 rounded-full', dayColor({ kind: 'shift', label: s.name, index: n }).dot)} aria-hidden />
                                                    On {s.name}
                                                </span>
                                            </th>
                                            {columns.map((c) => {
                                                const people = draft.rows.filter((r) => covers(r.days[c.i] ?? null, s)).length;
                                                return (
                                                    <td key={c.i} className={cn('py-1.5 text-center text-xs tabular-nums', c.weekStart && 'border-l border-border', people ? 'text-foreground' : 'font-semibold text-amber-700 dark:text-amber-400', c.i === todayColumn && 'bg-primary/5')}>
                                                        {people}
                                                    </td>
                                                );
                                            })}
                                            <td />
                                        </tr>
                                    </Fragment>
                                ))}
                            </tfoot>
                        </table>
                    </div>
                )}
            </Card>

            <ConfirmDialog open={leaving} title="Leave without saving?" description="The changes to this roster are not saved yet." confirmLabel="Leave" destructive onCancel={() => setLeaving(false)} onConfirm={() => router.push(`${base}/rosters`)} />
        </div>
    );
}
