'use client';

import { CalendarRange, ChevronLeft, ChevronRight, Eraser, PaintBucket } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';

import { DayBrush, DayButton, DayPicker, type DayPick } from '@/components/attendance/day-picker';
import { Button, Card } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { PageHeader } from '@/components/ui/page-header';
import { PrintMenu } from '@/components/ui/print-menu';
import { SearchInput } from '@/components/ui/search-input';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/states';
import { IconButton } from '@/components/ui/tooltip';
import { useChangePlanner, usePlannerResolve, useWorkShifts } from '@/hooks/use-attendance';
import { type PlannerCell, type PlannerCellInput, type StaffMember, type WorkShift } from '@/lib/api/attendance';
import { normalizeList } from '@/lib/api/drf';
import { outletFact } from '@/lib/api/print';
import { todayISO } from '@/lib/format';
import { addDays, dayLabel, mondayOf } from '@/lib/iso-date';
import { covers, usableShifts, type DayPlan } from '@/lib/roster';
import { planTables, shiftNotes } from '@/lib/roster-print';
import { dayColor } from '@/lib/shift-colors';
import { cn } from '@/lib/utils';
import { useOutletFilterStore } from '@/store/outlet-filter';

function cellDay(cell: PlannerCell | undefined): DayPlan {
    if (!cell) return null;
    if (cell.is_off) return 'off';
    return cell.start_time && cell.end_time ? { start: cell.start_time.slice(0, 5), end: cell.end_time.slice(0, 5) } : null;
}

const SOURCE: Record<PlannerCell['source'], string> = { override: 'changed for this date', roster: 'from the roster', employee: 'their usual shift', default: 'the shift of the company' };

/**
 * One week, date by date. It shows what the rosters and usual shifts give, and a click changes a
 * single date. The changes of a date never touch the roster itself.
 */
export default function ShiftPlannerPage() {
    const base = `/${useParams()?.orgSlug}/hrm/attendance`;
    const { data: shiftsData } = useWorkShifts({ page_size: 200 });
    const shifts = useMemo(() => usableShifts(normalizeList<WorkShift>(shiftsData).results), [shiftsData]);
    const outletId = useOutletFilterStore((s) => s.selectedOutlet?.id);

    const today = todayISO();
    const [monday, setMonday] = useState(() => mondayOf(today));
    const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(monday, i)), [monday]);
    const { data, isLoading, error, refetch } = usePlannerResolve({ from: days[0], to: days[6], outlet_id: outletId });
    const change = useChangePlanner();

    const [search, setSearch] = useState('');
    const [brush, setBrush] = useState<DayPlan | undefined>(undefined);
    const [openCell, setOpenCell] = useState<string | null>(null);
    const [clearing, setClearing] = useState<StaffMember | 'week' | null>(null);

    const cells = useMemo(() => new Map((data?.data ?? []).map((c) => [`${c.employee}|${c.date.slice(0, 10)}`, c])), [data]);
    const staff = useMemo(() => {
        const term = search.trim().toLowerCase();
        return (data?.staff ?? []).filter((p) => !term || p.name.toLowerCase().includes(term) || p.employee_number?.toLowerCase().includes(term));
    }, [data, search]);
    const changedDates = (people: StaffMember[]) => people.flatMap((p) => days.filter((d) => cells.get(`${p.id}|${d}`)?.source === 'override').map((date) => ({ employee_id: p.id, date })));

    const planned = (employeeId: string, date: string, day: DayPlan): PlannerCellInput => {
        if (!day || day === 'off') return { employee_id: employeeId, date };
        const shift = shifts.find((s) => s.start === day.start && s.end === day.end);
        return { employee_id: employeeId, date, work_shift_id: shift?.id, start_time: day.start, end_time: day.end };
    };
    const pick = (employeeId: string, date: string, p: DayPick) => {
        setOpenCell(null);
        const set = [planned(employeeId, date, p.day)];
        if (p.restAfter) set.push(planned(employeeId, addDays(date, 1), 'off'));
        change.mutate({ set });
    };

    const toClear = clearing === null ? [] : changedDates(clearing === 'week' ? staff : [clearing]);
    const anyChanged = changedDates(staff).length > 0;

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Shift Planner"
                subtitle="Who works when, date by date. Click a day to change that date only."
                actions={
                    <>
                        <Link href={`${base}/rosters`} className="inline-flex items-center rounded-lg border border-input px-3 py-1.5 text-xs font-medium hover:bg-accent">
                            <CalendarRange className="mr-1.5 size-4" aria-hidden /> Repeating rosters
                        </Link>
                        <div className="flex items-center gap-1">
                            <Button variant="outline" size="sm" onClick={() => setMonday(addDays(monday, -7))} aria-label="Previous week">
                                <ChevronLeft className="size-4" />
                            </Button>
                            <span className="min-w-[8.5rem] text-center text-sm font-medium text-foreground">
                                {dayLabel(days[0], { day: 'numeric', month: 'short' })} to {dayLabel(days[6], { day: 'numeric', month: 'short' })}
                            </span>
                            <Button variant="outline" size="sm" onClick={() => setMonday(addDays(monday, 7))} aria-label="Next week">
                                <ChevronRight className="size-4" />
                            </Button>
                            <Button variant="ghost" size="sm" disabled={monday === mondayOf(today)} onClick={() => setMonday(mondayOf(today))}>
                                This week
                            </Button>
                        </div>
                        <PrintMenu
                            disabled={!staff.length}
                            sheet={() => ({
                                title: 'Shift plan',
                                meta: [...outletFact(), ['Week', `${dayLabel(days[0])} to ${dayLabel(days[6])}`], ['People', String(staff.length)]],
                                tables: planTables(
                                    staff.map((p) => ({ name: p.name, days: days.map((d) => cellDay(cells.get(`${p.id}|${d}`))) })),
                                    days[0],
                                    shifts
                                ),
                                notes: shiftNotes(shifts)
                            })}
                        />
                    </>
                }
            />

            <Card>
                <div className="space-y-3 border-b border-border p-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <SearchInput value={search} onChange={setSearch} placeholder="Search by name or staff number" className="w-full sm:w-72" />
                        <Button variant="outline" size="sm" className="ml-auto h-[38px]" disabled={!anyChanged || change.isPending} onClick={() => setClearing('week')}>
                            <Eraser className="mr-1.5 size-4" /> Take back all changes
                        </Button>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <DayBrush shifts={shifts} value={brush} onChange={setBrush} />
                        <p className="text-xs text-muted-foreground">
                            {brush === undefined ? (
                                <>
                                    Choose a colour to paint several days. A dot <span className="mx-0.5 inline-block size-1.5 rounded-full bg-primary align-middle" aria-hidden /> marks a day that was changed by hand.
                                </>
                            ) : (
                                'Now click the days to paint. Click the colour again to stop.'
                            )}
                        </p>
                    </div>
                </div>

                {error ? (
                    <ErrorState error={error} onRetry={refetch} />
                ) : isLoading ? (
                    <TableSkeleton cols={8} />
                ) : staff.length === 0 ? (
                    <EmptyState title={search ? 'Nobody matches the search' : 'No staff here yet'} description={search ? undefined : 'Active staff of the chosen outlet show here. Directors and shareholders are left out unless they also work as staff.'} />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full border-separate border-spacing-0 text-sm">
                            <thead>
                                <tr>
                                    <th scope="col" className="sticky left-0 z-20 min-w-[9rem] border-b border-border bg-card px-3 py-2 text-left text-xs font-semibold text-muted-foreground sm:min-w-[13rem] sm:px-4">
                                        {staff.length === 1 ? '1 person' : `${staff.length} people`}
                                    </th>
                                    {days.map((d) => (
                                        <th key={d} scope="col" className={cn('border-b border-border px-1 py-2 text-center text-xs font-semibold', d === today ? 'bg-primary/10 text-primary' : 'text-muted-foreground')}>
                                            <span className="block">{dayLabel(d, { weekday: 'short' })}</span>
                                            <span className="block font-normal">{dayLabel(d, { day: 'numeric', month: 'short' })}</span>
                                        </th>
                                    ))}
                                    <th className="border-b border-border" aria-label="Actions" />
                                </tr>
                            </thead>
                            <tbody>
                                {staff.map((p) => (
                                    <tr key={p.id}>
                                        <th scope="row" className="sticky left-0 z-10 border-b border-border/60 bg-card px-3 py-2 text-left font-medium text-foreground sm:px-4">
                                            {p.name}
                                            {p.employee_number && <span className="block text-xs font-normal text-muted-foreground">{p.employee_number}</span>}
                                        </th>
                                        {days.map((date) => {
                                            const key = `${p.id}|${date}`;
                                            const cell = cells.get(key);
                                            const day = cellDay(cell);
                                            const changed = cell?.source === 'override';
                                            const label = `${p.name}, ${dayLabel(date)}`;
                                            return (
                                                <td key={date} className={cn('border-b border-border/60 p-1', date === today && 'bg-primary/5')}>
                                                    {cell ? (
                                                        <DayButton
                                                            day={day}
                                                            shifts={shifts}
                                                            label={label}
                                                            marked={changed}
                                                            title={SOURCE[cell.source]}
                                                            onClick={() => (brush !== undefined ? pick(p.id, date, { day: brush }) : setOpenCell(openCell === key ? null : key))}
                                                        />
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            aria-label={`${label}: nothing planned`}
                                                            onClick={() => (brush !== undefined ? pick(p.id, date, { day: brush }) : setOpenCell(openCell === key ? null : key))}
                                                            className="flex h-11 w-full min-w-[4.5rem] items-center justify-center rounded-lg border border-dashed border-border text-muted-foreground/60 hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                                        >
                                                            +
                                                        </button>
                                                    )}
                                                    {openCell === key && (
                                                        <DayPicker
                                                            shifts={shifts}
                                                            current={day}
                                                            title={`${label} only`}
                                                            back={changed ? { label: 'Take back this change', onClick: () => { setOpenCell(null); change.mutate({ clear: [{ employee_id: p.id, date }] }); } } : undefined}
                                                            onPick={(picked) => pick(p.id, date, picked)}
                                                            onClose={() => setOpenCell(null)}
                                                        />
                                                    )}
                                                </td>
                                            );
                                        })}
                                        <td className="border-b border-border/60 px-1">
                                            <div className="flex justify-end">
                                                {brush !== undefined && (
                                                    <IconButton label="Fill the whole week" side="left" disabled={change.isPending} onClick={() => change.mutate({ set: days.map((d) => planned(p.id, d, brush)) })}>
                                                        <PaintBucket className="size-4 text-primary" />
                                                    </IconButton>
                                                )}
                                                {changedDates([p]).length > 0 && (
                                                    <IconButton label="Take back the changes of this person" side="left" disabled={change.isPending} onClick={() => setClearing(p)}>
                                                        <Eraser className="size-4 text-muted-foreground" />
                                                    </IconButton>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                {shifts.map((s, n) => (
                                    <tr key={s.id}>
                                        <th scope="row" className="sticky left-0 z-10 bg-card px-3 py-1.5 text-left text-xs font-medium text-muted-foreground sm:px-4">
                                            <span className="flex items-center gap-1.5">
                                                <span className={cn('size-2.5 rounded-full', dayColor({ kind: 'shift', label: s.name, index: n }).dot)} aria-hidden />
                                                On {s.name}
                                            </span>
                                        </th>
                                        {days.map((d) => {
                                            const people = staff.filter((p) => covers(cellDay(cells.get(`${p.id}|${d}`)), s)).length;
                                            return (
                                                <td key={d} className={cn('py-1.5 text-center text-xs tabular-nums', people ? 'text-foreground' : 'font-semibold text-amber-700 dark:text-amber-400', d === today && 'bg-primary/5')}>
                                                    {people}
                                                </td>
                                            );
                                        })}
                                        <td />
                                    </tr>
                                ))}
                            </tfoot>
                        </table>
                    </div>
                )}
            </Card>

            <ConfirmDialog
                open={clearing !== null}
                title={clearing === 'week' ? 'Take back all changes of this week?' : `Take back the changes of ${clearing?.name ?? ''}?`}
                description={`${toClear.length === 1 ? 'One day goes' : `${toClear.length} days go`} back to the roster or the usual shift.`}
                confirmLabel="Take back"
                destructive
                loading={change.isPending}
                onCancel={() => setClearing(null)}
                onConfirm={() => change.mutate({ clear: toClear }, { onSettled: () => setClearing(null) })}
            />
        </div>
    );
}
