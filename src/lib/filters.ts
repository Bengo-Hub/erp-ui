import { addDays, dayLabel, mondayOf, monthStartOf } from './iso-date.ts';

/** The values of a filter bar. An empty text means "not filtered". */
export type FilterValues = Record<string, string>;

export interface FilterOption {
    value: string;
    label: string;
}

/** One field of a filter bar. */
export type FilterField =
    /** Search box; applied while typing. */
    | { kind: 'search'; key: string; label: string }
    /** Pick one of a list; long lists get a search box. */
    | { kind: 'choice'; key: string; label: string; options: FilterOption[]; anyLabel?: string }
    /** A period, kept as two dates under the keys `from` and `to`. `ahead` offers coming weeks and months too. */
    | { kind: 'period'; label: string; ahead?: boolean; anyLabel?: string };

export interface Period {
    id: string;
    label: string;
    from: string;
    to: string;
}

const monthEndOf = (iso: string) => addDays(monthStartOf(addDays(monthStartOf(iso), 32)), -1);

/** The ready-made periods for a day given as YYYY-MM-DD. Weeks start on Monday. */
export function periodsOf(today: string, ahead = false): Period[] {
    const week = mondayOf(today);
    const month = monthStartOf(today);
    const lastMonth = monthStartOf(addDays(month, -1));
    const past: Period[] = [
        { id: 'today', label: 'Today', from: today, to: today },
        { id: 'yesterday', label: 'Yesterday', from: addDays(today, -1), to: addDays(today, -1) },
        { id: 'this-week', label: 'This week', from: week, to: addDays(week, 6) },
        { id: 'last-week', label: 'Last week', from: addDays(week, -7), to: addDays(week, -1) },
        { id: 'this-month', label: 'This month', from: month, to: monthEndOf(month) },
        { id: 'last-month', label: 'Last month', from: lastMonth, to: addDays(month, -1) },
        { id: 'this-year', label: 'This year', from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` }
    ];
    if (!ahead) return past;
    const nextMonth = addDays(monthEndOf(month), 1);
    return [...past, { id: 'next-week', label: 'Next week', from: addDays(week, 7), to: addDays(week, 13) }, { id: 'next-month', label: 'Next month', from: nextMonth, to: monthEndOf(nextMonth) }];
}

/** Next year, this year and the four before it, to choose one. */
export function recentYears(today: string): FilterOption[] {
    const next = Number(today.slice(0, 4)) + 1;
    return Array.from({ length: 6 }, (_, i) => String(next - i)).map((year) => ({ value: year, label: year }));
}

/** The keys a field keeps its value under. */
const keysOf = (field: FilterField): string[] => (field.kind === 'period' ? ['from', 'to'] : [field.key]);

/** Values from the page address over the defaults. Keys the page does not know are left alone. */
export function readFilters<V extends FilterValues>(defaults: V, address: { get(key: string): string | null }): V {
    return Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, address.get(key) ?? value])) as V;
}

/** The address query for new values: only what differs from the defaults, and back to page one. */
export function writeFilters(defaults: FilterValues, query: string, patch: Partial<FilterValues>): string {
    const next = new URLSearchParams(query);
    for (const [key, value] of Object.entries(patch)) {
        if (value === undefined) continue;
        if (value === (defaults[key] ?? '')) next.delete(key);
        else next.set(key, value);
    }
    if (!('page' in patch)) next.delete('page');
    return next.toString();
}

/** What the API gets: the filled values only. */
export function filterParams(values: FilterValues): FilterValues {
    return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ''));
}

export interface ActiveFilter {
    label: string;
    value: string;
    keys: string[];
}

/** "1 Dec 2026 to 30 Dec 2026", or a name such as "This month". */
export function periodText(from: string, to: string, today: string, ahead = true): string {
    const known = periodsOf(today, ahead).find((p) => p.from === from && p.to === to);
    if (known) return known.label;
    const day = (iso: string) => dayLabel(iso, { day: 'numeric', month: 'short', year: 'numeric' });
    if (from && to) return from === to ? day(from) : `${day(from)} to ${day(to)}`;
    return from ? `From ${day(from)}` : to ? `Until ${day(to)}` : '';
}

/** The filters in use, in words: for the chips under the bar and the head of a print-out. */
export function activeFilters(fields: FilterField[], values: FilterValues, today: string): ActiveFilter[] {
    return fields.flatMap((field) => {
        if (field.kind === 'period') {
            const text = periodText(values.from ?? '', values.to ?? '', today);
            return text ? [{ label: field.label, value: text, keys: keysOf(field) }] : [];
        }
        const raw = values[field.key] ?? '';
        if (!raw) return [];
        const value = field.kind === 'choice' ? (field.options.find((o) => o.value === raw)?.label ?? raw) : raw;
        return [{ label: field.label, value, keys: keysOf(field) }];
    });
}

/** Whether a field still has its starting value. */
export function isDefault(field: FilterField, values: FilterValues, defaults: FilterValues): boolean {
    return keysOf(field).every((key) => (values[key] ?? '') === (defaults[key] ?? ''));
}
