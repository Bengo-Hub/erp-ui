'use client';

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

import { InheritedSettingCard } from '@/components/settings/inherited-setting-card';
import { Button } from '@/components/ui/base';
import { Field, Input } from '@/components/ui/form';
import { IconButton } from '@/components/ui/tooltip';
import { EXIT_KINDS } from '@/lib/api/exits';
import { INHERITED_PATHS, type ChecklistItem, type ExitChecklist, type FinalPayRates, type GrievanceSettings, type OnboardingChecklist, type SettingScope } from '@/lib/api/inherited';
import { cn } from '@/lib/utils';

interface Props {
    scope: SettingScope;
    canEdit: boolean;
}

function moved<T>(list: T[], from: number, by: number): T[] {
    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(from + by, 0, item);
    return next;
}

/** Rows that can be edited, moved, removed and added. */
function RowsEditor<T>({
    rows,
    onChange,
    canEdit,
    addLabel,
    empty,
    limit,
    children
}: {
    rows: T[];
    onChange: (rows: T[]) => void;
    canEdit: boolean;
    addLabel: string;
    empty: T;
    limit: number;
    children: (row: T, change: (row: T) => void, index: number) => React.ReactNode;
}) {
    const replace = (i: number, row: T) => onChange(rows.map((r, j) => (j === i ? row : r)));
    return (
        <div className="space-y-2">
            {rows.map((row, i) => (
                <div key={i} className="flex items-start gap-1 rounded-lg border border-border p-2">
                    <div className="min-w-0 flex-1">{children(row, (r) => replace(i, r), i)}</div>
                    {canEdit && (
                        <div className="flex shrink-0">
                            <IconButton label="Move up" className="size-8" disabled={i === 0} onClick={() => onChange(moved(rows, i, -1))}>
                                <ArrowUp className="size-4" />
                            </IconButton>
                            <IconButton label="Move down" className="size-8" disabled={i === rows.length - 1} onClick={() => onChange(moved(rows, i, 1))}>
                                <ArrowDown className="size-4" />
                            </IconButton>
                            <IconButton label="Remove" className="size-8" onClick={() => onChange(rows.filter((_, j) => j !== i))}>
                                <Trash2 className="size-4 text-destructive" />
                            </IconButton>
                        </div>
                    )}
                </div>
            ))}
            {rows.length === 0 && <p className="text-sm text-muted-foreground">The list is empty.</p>}
            {canEdit && rows.length < limit && (
                <Button size="sm" variant="outline" onClick={() => onChange([...rows, empty])}>
                    <Plus className="mr-1.5 size-4" /> {addLabel}
                </Button>
            )}
        </div>
    );
}

/** Points of a checklist: who is responsible and what has to be done. */
function PointsEditor({ items, onChange, canEdit, withKinds }: { items: ChecklistItem[]; onChange: (items: ChecklistItem[]) => void; canEdit: boolean; withKinds?: boolean }) {
    const areas = [...new Set(items.map((i) => i.area).filter(Boolean))];
    return (
        <>
            <datalist id="checklist-areas">
                {areas.map((a) => (
                    <option key={a} value={a} />
                ))}
            </datalist>
            <RowsEditor rows={items} onChange={onChange} canEdit={canEdit} addLabel="Add a point" empty={{ area: '', title: '' }} limit={60}>
                {(item, change, i) => (
                    <div className="space-y-2">
                        <div className="grid gap-2 sm:grid-cols-[10rem_1fr]">
                            <Input aria-label={`Department of point ${i + 1}`} placeholder="Department" list="checklist-areas" maxLength={60} value={item.area} disabled={!canEdit} onChange={(e) => change({ ...item, area: e.target.value })} />
                            <Input aria-label={`Point ${i + 1}`} placeholder="What has to be done" maxLength={200} value={item.title} disabled={!canEdit} onChange={(e) => change({ ...item, title: e.target.value })} />
                        </div>
                        {withKinds && <KindsPicker kinds={item.kinds ?? []} canEdit={canEdit} onChange={(kinds) => change({ area: item.area, title: item.title, ...(kinds.length ? { kinds } : {}) })} />}
                    </div>
                )}
            </RowsEditor>
        </>
    );
}

/** The kinds of exit a point is for. None chosen means every exit. */
function KindsPicker({ kinds, onChange, canEdit }: { kinds: string[]; onChange: (kinds: string[]) => void; canEdit: boolean }) {
    return (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span>{kinds.length ? 'Only for' : 'For every exit'}</span>
            {EXIT_KINDS.filter((k) => canEdit || kinds.includes(k.value)).map((k) => {
                const on = kinds.includes(k.value);
                return (
                    <button
                        key={k.value}
                        type="button"
                        aria-pressed={on}
                        disabled={!canEdit}
                        onClick={() => onChange(on ? kinds.filter((x) => x !== k.value) : [...kinds, k.value])}
                        className={cn('rounded-full border px-2 py-0.5 transition-colors', on ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:bg-accent')}
                    >
                        {k.label}
                    </button>
                );
            })}
        </div>
    );
}

export function OnboardingChecklistCard({ scope, canEdit }: Props) {
    return (
        <InheritedSettingCard<OnboardingChecklist>
            path={INHERITED_PATHS.onboarding}
            scope={scope}
            canEdit={canEdit}
            title="Joiners checklist"
            description="What is done for every new member of staff. A new onboarding starts with these points; onboardings that already run keep theirs."
        >
            {({ draft, set }) => <PointsEditor items={draft.items ?? []} canEdit={canEdit} onChange={(items) => set({ items })} />}
        </InheritedSettingCard>
    );
}

export function ExitChecklistCard({ scope, canEdit }: Props) {
    return (
        <InheritedSettingCard<ExitChecklist>
            path={INHERITED_PATHS.exit}
            scope={scope}
            canEdit={canEdit}
            title="Leavers checklist and exit interview"
            description="What is handed back and signed off when somebody leaves, and the questions of the exit interview. A new exit starts with these points."
        >
            {({ draft, set, source }) => (
                <>
                    <Field label={<>Clearance points{source('items')}</>}>
                        <PointsEditor withKinds items={draft.items ?? []} canEdit={canEdit} onChange={(items) => set({ items })} />
                    </Field>
                    <Field label={<>Interview questions{source('questions')}</>}>
                        <RowsEditor rows={draft.questions ?? []} onChange={(questions) => set({ questions })} canEdit={canEdit} addLabel="Add a question" empty="" limit={40}>
                            {(q, change, i) => <Input aria-label={`Question ${i + 1}`} value={q} maxLength={300} disabled={!canEdit} onChange={(e) => change(e.target.value)} />}
                        </RowsEditor>
                    </Field>
                </>
            )}
        </InheritedSettingCard>
    );
}

export function GrievanceSettingsCard({ scope, canEdit }: Props) {
    return (
        <InheritedSettingCard<GrievanceSettings>
            path={INHERITED_PATHS.grievances}
            scope={scope}
            canEdit={canEdit}
            title="Grievances"
            description="The kinds of grievance staff choose from, and how fast they get an answer."
        >
            {({ draft, set, source }) => (
                <>
                    <Field label={<>Days to answer{source('answer_days')}</>} htmlFor="answer-days" help="A grievance that waits longer is shown as overdue.">
                        <Input id="answer-days" type="number" min={1} max={180} className="w-32" value={draft.answer_days} disabled={!canEdit} onChange={(e) => set({ answer_days: Number(e.target.value) || 0 })} />
                    </Field>
                    <Field label={<>Kinds of grievance{source('categories')}</>}>
                        <RowsEditor rows={draft.categories ?? []} onChange={(categories) => set({ categories })} canEdit={canEdit} addLabel="Add a kind" empty="" limit={40}>
                            {(c, change, i) => <Input aria-label={`Kind ${i + 1}`} value={c} maxLength={80} disabled={!canEdit} onChange={(e) => change(e.target.value)} />}
                        </RowsEditor>
                    </Field>
                </>
            )}
        </InheritedSettingCard>
    );
}

const RATES: { field: keyof FinalPayRates; label: string; help: string; max: number; step?: string }[] = [
    { field: 'working_days_per_month', label: 'Working days in a month', help: 'A day of pay is the monthly salary divided by this: 26 for a six day week, 22 for five days.', max: 31 },
    { field: 'notice_days', label: 'Notice (days)', help: 'Notice either side gives. 30 days are one month of pay.', max: 180 },
    { field: 'leave_days_per_month', label: 'Leave earned per month (days)', help: 'Used when the person has no entitlement of their own. The law gives 1.75 (s.28).', max: 10, step: '0.01' },
    { field: 'severance_days_per_year', label: 'Severance (days per year)', help: 'For each completed year on redundancy. The law asks for at least 15 (s.40).', max: 90, step: '0.5' },
    { field: 'service_days_per_year', label: 'Service pay (days per year)', help: 'For each completed year of staff outside NSSF and any pension scheme (s.35).', max: 90, step: '0.5' }
];

export function FinalPayRatesCard({ scope, canEdit }: Props) {
    return (
        <InheritedSettingCard<FinalPayRates>
            path={INHERITED_PATHS.finalPay}
            scope={scope}
            canEdit={canEdit}
            title="Final pay rates"
            description="How the final pay of a leaver is worked out (Employment Act, Cap. 226). HR checks every amount before it goes to payroll."
        >
            {({ draft, set, source }) => (
                <div className="grid gap-4 sm:grid-cols-2">
                    {RATES.map((r) => (
                        <Field
                            key={r.field}
                            htmlFor={r.field}
                            label={
                                <>
                                    {r.label}
                                    {source(r.field)}
                                </>
                            }
                            help={r.help}
                        >
                            <Input
                                id={r.field}
                                type="number"
                                min={0}
                                max={r.max}
                                step={r.step ?? '1'}
                                value={draft[r.field]}
                                disabled={!canEdit}
                                onChange={(e) => set({ [r.field]: r.field === 'notice_days' ? Number(e.target.value) || 0 : e.target.value } as Partial<FinalPayRates>)}
                            />
                        </Field>
                    ))}
                </div>
            )}
        </InheritedSettingCard>
    );
}
