'use client';

import { SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { normalizeSearchTerm } from '@bengo-hub/shared-ui-lib/search';

import { Button } from '@/components/ui/base';
import { Combobox } from '@/components/ui/combobox';
import { Field, Input, Select } from '@/components/ui/form';
import { SearchInput } from '@/components/ui/search-input';
import { type Filters } from '@/hooks/use-filters';
import { activeFilters, isDefault, periodsOf, type FilterField, type FilterValues } from '@/lib/filters';
import { todayISO } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Longer lists than this get a search box. */
const SHORT_LIST = 7;
const TYPING_PAUSE_MS = 300;
const OWN_DATES = 'own';

/** Search box that applies shortly after the last key, or at once on Enter. */
function SearchField({ value, label, onChange }: { value: string; label: string; onChange: (value: string) => void }) {
    const [text, setText] = useState(value);
    const [seen, setSeen] = useState(value);
    const [sent, setSent] = useState(value);
    const term = normalizeSearchTerm(text);
    // A value this box did not send came from outside, such as "Clear filters". Keys typed while the
    // box waits for its own value to come back are kept.
    if (seen !== value) {
        setSeen(value);
        if (value !== sent) {
            setSent(value);
            setText(value);
        }
    }
    const apply = () => {
        if (term === sent) return;
        setSent(term);
        onChange(term);
    };
    useEffect(() => {
        if (term === sent) return;
        const timer = setTimeout(apply, TYPING_PAUSE_MS);
        return () => clearTimeout(timer);
    });
    return (
        <form
            role="search"
            onSubmit={(e) => {
                e.preventDefault();
                apply();
            }}
        >
            <SearchInput value={text} onChange={setText} placeholder={label} />
        </form>
    );
}

function PeriodField({ field, values, set }: { field: Extract<FilterField, { kind: 'period' }>; values: FilterValues; set: (patch: Partial<FilterValues>) => void }) {
    const id = useId();
    const { from = '', to = '' } = values;
    const periods = periodsOf(todayISO(), field.ahead);
    const known = periods.find((p) => p.from === from && p.to === to);
    const [own, setOwn] = useState(false);
    const chosen = own ? OWN_DATES : known ? known.id : from || to ? OWN_DATES : '';
    return (
        <>
            <Field label={field.label} htmlFor={id} className="sm:w-40">
                <Select
                    id={id}
                    value={chosen}
                    onChange={(e) => {
                        const period = periods.find((p) => p.id === e.target.value);
                        setOwn(e.target.value === OWN_DATES);
                        if (period) set({ from: period.from, to: period.to });
                        else if (!e.target.value) set({ from: '', to: '' });
                    }}
                >
                    <option value="">{field.anyLabel ?? 'Any time'}</option>
                    {periods.map((p) => (
                        <option key={p.id} value={p.id}>
                            {p.label}
                        </option>
                    ))}
                    <option value={OWN_DATES}>Choose dates</option>
                </Select>
            </Field>
            {chosen === OWN_DATES && (
                <>
                    <Field label="From" htmlFor={`${id}-from`} className="sm:w-40">
                        <Input id={`${id}-from`} type="date" value={from} max={to || undefined} onChange={(e) => set({ from: e.target.value })} />
                    </Field>
                    <Field label="To" htmlFor={`${id}-to`} className="sm:w-40">
                        <Input id={`${id}-to`} type="date" value={to} min={from || undefined} onChange={(e) => set({ to: e.target.value })} />
                    </Field>
                </>
            )}
        </>
    );
}

function ChoiceField({ field, value, onChange }: { field: Extract<FilterField, { kind: 'choice' }>; value: string; onChange: (value: string) => void }) {
    const id = useId();
    const any = field.anyLabel ?? 'All';
    return (
        <Field label={field.label} htmlFor={id} className="sm:w-48">
            {field.options.length > SHORT_LIST ? (
                <Combobox id={id} value={value} onChange={onChange} options={field.options} placeholder={any} searchPlaceholder={`Search ${field.label.toLowerCase()}`} clearable />
            ) : (
                <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
                    <option value="">{any}</option>
                    {field.options.map((o) => (
                        <option key={o.value} value={o.value}>
                            {o.label}
                        </option>
                    ))}
                </Select>
            )}
        </Field>
    );
}

interface FilterBarProps {
    filters: Filters;
    fields: FilterField[];
    /** How many rows are left, with what a row is called. */
    total?: number;
    noun?: string;
    plural?: string;
    /** Shown at the end of the line with the count, such as the print button. */
    actions?: ReactNode;
    /** More fields. */
    children?: ReactNode;
    className?: string;
}

/**
 * The filters of a list. Every change applies at once; the line below says how many rows are left and
 * which filters are on, each with its own button to take it off. On a phone the fields fold away
 * behind a "Filters" button and the search box stays.
 */
export function FilterBar({ filters, fields, total, noun = 'record', plural = `${noun}s`, actions, children, className }: FilterBarProps) {
    const [open, setOpen] = useState(false);
    const panel = useId();
    const { values, defaults, set, clear } = filters;
    const search = fields.find((f) => f.kind === 'search');
    const rest = fields.filter((f) => f.kind !== 'search');
    const active = activeFilters(fields, values, todayISO());
    const changed = fields.filter((f) => !isDefault(f, values, defaults));
    const foldable = rest.filter((f) => !isDefault(f, values, defaults)).length;

    return (
        <div className={cn('space-y-3 border-b border-border p-4', className)}>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
                <div className="flex items-center gap-2 sm:min-w-56 sm:flex-1">
                    {search && (
                        <div className="min-w-0 flex-1">
                            <SearchField value={values[search.key] ?? ''} label={search.label} onChange={(v) => set({ [search.key]: v })} />
                        </div>
                    )}
                    {rest.length > 0 && (
                        <Button type="button" variant="outline" size="sm" className="min-h-10 sm:hidden" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)}>
                            <SlidersHorizontal className="mr-1.5 size-4" aria-hidden /> Filters{foldable > 0 && ` (${foldable})`}
                        </Button>
                    )}
                </div>
                {rest.length > 0 && (
                    <div id={panel} className={cn('grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-end', open ? 'grid' : 'hidden')}>
                        {rest.map((field) =>
                            field.kind === 'period' ? (
                                <PeriodField key="period" field={field} values={values} set={set} />
                            ) : (
                                field.kind === 'choice' && <ChoiceField key={field.key} field={field} value={values[field.key] ?? ''} onChange={(v) => set({ [field.key]: v })} />
                            )
                        )}
                        {children}
                    </div>
                )}
            </div>
            {(total !== undefined || active.length > 0 || actions) && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {total !== undefined && (
                        <span aria-live="polite" className="font-medium text-foreground">
                            {total.toLocaleString('en-KE')} {total === 1 ? noun : plural}
                        </span>
                    )}
                    {active.map((f) => (
                        <button
                            key={f.keys.join()}
                            type="button"
                            onClick={() => set(Object.fromEntries(f.keys.map((k) => [k, ''])))}
                            className="inline-flex min-h-7 items-center gap-1 rounded-full border border-border bg-accent/10 px-2.5 text-foreground hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                            aria-label={`Take off the filter ${f.label}: ${f.value}`}
                        >
                            {f.label}: {f.value} <X className="size-3" aria-hidden />
                        </button>
                    ))}
                    {changed.length > 0 && (
                        <button type="button" onClick={clear} className="min-h-7 px-1 font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
                            Clear filters
                        </button>
                    )}
                    {actions && <span className="ml-auto flex items-center gap-2">{actions}</span>}
                </div>
            )}
        </div>
    );
}
