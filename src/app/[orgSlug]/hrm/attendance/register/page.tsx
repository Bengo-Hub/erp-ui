'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';

import { OutletFilter } from '@/components/outlet/outlet-filter';
import { Badge, Button, Card } from '@/components/ui/base';
import { Input } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { PrintMenu } from '@/components/ui/print-menu';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { IconButton } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useMonthRegister, useSaveRegister } from '@/hooks/use-attendance-register';
import { type RegisterChange, type RegisterDay, type RegisterMark, type RegisterRow } from '@/lib/api/attendance-register';
import { outletFact } from '@/lib/api/print';
import { formatMonth, formatTime, todayISO } from '@/lib/format';
import { printTable, type PrintColumn } from '@/lib/print-sheet';
import { cn } from '@/lib/utils';
import { useOutletFilterStore } from '@/store/outlet-filter';
import { useParams } from 'next/navigation';

/** What a tap turns a day into. Half days and leave are recorded elsewhere. */
const NEXT: Partial<Record<RegisterMark, RegisterMark>> = { '': 'P', P: 'A', A: 'O', O: '' };

const LABEL: Record<RegisterMark, string> = { P: 'Present', H: 'Half day', A: 'Absent', O: 'Day off', L: 'Leave', '': 'Nothing recorded' };

const STYLE: Record<RegisterMark, string> = {
    P: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100',
    H: 'bg-teal-100 text-teal-900 dark:bg-teal-900 dark:text-teal-100',
    A: 'bg-red-100 text-red-900 dark:bg-red-900 dark:text-red-100',
    O: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-100',
    L: 'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100',
    '': 'text-muted-foreground'
};

const TOTALS = ['P', 'A', 'O', 'L'] as const;

function addMonths(month: string, by: number): string {
    const [y, m] = month.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

function describe(day: RegisterDay | undefined, mark: RegisterMark): string {
    if (!day?.in) return LABEL[mark];
    return `${LABEL[mark]}, in ${formatTime(day.in)}${day.out ? `, out ${formatTime(day.out)}` : ''}`;
}

/** The month sheet: tap a day to mark it, like a paper register. Days people clocked themselves stay as they are. */
export default function AttendanceRegisterPage() {
    const orgSlug = useParams()?.orgSlug as string;
    const today = todayISO();
    const [month, setMonth] = useState(today.slice(0, 7));
    const outlet = useOutletFilterStore((s) => s.selectedOutlet);
    const { data, isLoading, error, refetch } = useMonthRegister(month, outlet?.id);
    const save = useSaveRegister();
    const { hasPermission } = useAppPermissions();
    const canEdit = hasPermission('hrm.attendance.manage');
    /** Changes not saved yet, by "employee|date". */
    const [changes, setChanges] = useState<Record<string, RegisterMark>>({});
    const count = Object.keys(changes).length;

    const days = Array.from({ length: data?.days ?? 0 }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
    const markOf = (row: RegisterRow, date: string): RegisterMark => changes[`${row.employee_id}|${date}`] ?? row.days[date]?.mark ?? '';
    const locked = (row: RegisterRow, date: string) => !canEdit || date > today || !!row.days[date]?.clocked || NEXT[markOf(row, date)] === undefined;

    const put = (row: RegisterRow, date: string, mark: RegisterMark) =>
        setChanges((c) => {
            const key = `${row.employee_id}|${date}`;
            const next = { ...c, [key]: mark };
            if ((row.days[date]?.mark ?? '') === mark) delete next[key];
            return next;
        });

    const submit = () => {
        const marks: RegisterChange[] = Object.entries(changes).map(([key, mark]) => {
            const [employee_id, date] = key.split('|');
            return { employee_id, date, mark };
        });
        save.mutate(marks, { onSuccess: () => setChanges({}) });
    };

    const printColumns: PrintColumn<RegisterRow>[] = [
        { header: 'Employee', text: (row) => row.name, width: 5 },
        ...days.map((d): PrintColumn<RegisterRow> => ({ header: `${'SMTWTFS'[new Date(`${d}T00:00:00Z`).getUTCDay()]} ${Number(d.slice(8))}`, text: (row) => markOf(row, d), center: true })),
        ...TOTALS.map((t): PrintColumn<RegisterRow> => ({ header: t, text: (row) => days.filter((d) => markOf(row, d) === t).length, number: true, width: 1.2 }))
    ];

    // Unsaved marks belong to the month on screen.
    const go = (next: string) => {
        if (!next) return;
        if (count && !window.confirm('Leave this month without saving the changes?')) return;
        setChanges({});
        setMonth(next);
    };

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Month sheet"
                subtitle="Tap a day to mark it: present, absent, day off, empty. Days people clocked in themselves are changed under Corrections."
                actions={
                    <>
                        <PrintMenu
                            disabled={!data?.rows.length || count > 0}
                            sheet={() => ({
                                title: 'Month sheet',
                                meta: [...outletFact(), ['Month', formatMonth(month)]],
                                tables: [printTable(printColumns, data?.rows ?? [])],
                                notes: [`${(['P', 'H', 'A', 'O', 'L'] as const).map((m) => `${m}: ${LABEL[m].toLowerCase()}`).join('. ')}.`]
                            })}
                        />
                        {canEdit && (
                            <>
                                {count > 0 && (
                                    <Button size="sm" variant="outline" onClick={() => setChanges({})} disabled={save.isPending}>
                                        Undo
                                    </Button>
                                )}
                                <Button size="sm" onClick={submit} disabled={!count || save.isPending}>
                                    {save.isPending ? 'Saving' : count ? `Save ${count} ${count === 1 ? 'day' : 'days'}` : 'Save'}
                                </Button>
                            </>
                        )}
                    </>
                }
            />
            <Card>
                <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
                    <IconButton label="Month before" onClick={() => go(addMonths(month, -1))}>
                        <ChevronLeft className="size-4" />
                    </IconButton>
                    <Input type="month" aria-label="Month" className="w-44" value={month} max={today.slice(0, 7)} onChange={(e) => go(e.target.value)} />
                    <IconButton label="Month after" disabled={month >= today.slice(0, 7)} onClick={() => go(addMonths(month, 1))}>
                        <ChevronRight className="size-4" />
                    </IconButton>
                    <OutletFilter tenantSlug={orgSlug} />
                    <div className="ml-auto flex flex-wrap gap-2 text-xs">
                        {(['P', 'H', 'A', 'O', 'L'] as const).map((m) => (
                            <span key={m} className={cn('rounded px-2 py-1 font-semibold', STYLE[m])}>
                                {m} {LABEL[m]}
                            </span>
                        ))}
                    </div>
                </div>
                {error ? (
                    <ErrorState error={error} onRetry={refetch} />
                ) : isLoading || !data ? (
                    <LoadingState />
                ) : data.rows.length === 0 ? (
                    <EmptyState title="No staff yet" description="Add employees or bring them in from their logins, then mark their days here." />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-sm" aria-label={`Attendance for ${month}`}>
                            <thead>
                                <tr className="border-b border-border">
                                    <th className="sticky left-0 z-10 bg-card px-3 py-2 text-left font-semibold">Employee</th>
                                    {days.map((d) => {
                                        const weekday = new Date(`${d}T00:00:00Z`).getUTCDay();
                                        return (
                                            <th key={d} className={cn('min-w-9 px-0.5 py-2 text-center text-xs font-semibold', d === today && 'text-primary', (weekday === 0 || weekday === 6) && 'text-muted-foreground')}>
                                                <span className="block font-normal">{'SMTWTFS'[weekday]}</span>
                                                {Number(d.slice(8))}
                                            </th>
                                        );
                                    })}
                                    {TOTALS.map((t) => (
                                        <th key={t} className="px-2 py-2 text-right text-xs font-semibold" title={LABEL[t]}>
                                            {t}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {data.rows.map((row) => (
                                    <tr key={row.employee_id} className="border-b border-border last:border-b-0">
                                        <th scope="row" className="sticky left-0 z-10 max-w-48 bg-card px-3 py-1.5 text-left font-medium">
                                            <span className="block truncate">{row.name}</span>
                                            {row.left && <Badge variant="secondary">Left</Badge>}
                                        </th>
                                        {days.map((d) => {
                                            const mark = markOf(row, d);
                                            const changed = `${row.employee_id}|${d}` in changes;
                                            return (
                                                <td key={d} className="p-0.5 text-center">
                                                    <button
                                                        type="button"
                                                        disabled={locked(row, d)}
                                                        title={describe(row.days[d], mark)}
                                                        aria-label={`${row.name}, ${d}: ${describe(row.days[d], mark)}`}
                                                        onClick={() => put(row, d, NEXT[mark] ?? '')}
                                                        className={cn(
                                                            'flex h-8 w-full min-w-8 items-center justify-center rounded text-xs font-bold',
                                                            STYLE[mark],
                                                            !locked(row, d) && 'cursor-pointer hover:ring-2 hover:ring-ring',
                                                            changed && 'ring-2 ring-primary',
                                                            row.days[d]?.clocked && 'underline decoration-dotted underline-offset-4'
                                                        )}
                                                    >
                                                        {mark || (d > today ? '' : '·')}
                                                    </button>
                                                </td>
                                            );
                                        })}
                                        {TOTALS.map((t) => (
                                            <td key={t} className="px-2 text-right tabular-nums">
                                                {days.filter((d) => markOf(row, d) === t).length}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </div>
    );
}
