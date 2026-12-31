// Calendar days as YYYY-MM-DD text. Everything counts in UTC, so a day never moves with the time
// zone of the browser.

const DAY_MS = 86_400_000;

const toUtc = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);

/** The day `n` days after (or before) a day. */
export function addDays(iso: string, n: number): string {
    return new Date(toUtc(iso) + n * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to`; negative when `to` comes first. */
export function daysBetween(from: string, to: string): number {
    return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** 0 for Monday up to 6 for Sunday. */
export function weekdayOf(iso: string): number {
    return (new Date(toUtc(iso)).getUTCDay() + 6) % 7;
}

/** The Monday of the week a day is in. */
export function mondayOf(iso: string): string {
    return addDays(iso, -weekdayOf(iso));
}

/** The first day of the month a day is in. */
export function monthStartOf(iso: string): string {
    return `${iso.slice(0, 7)}-01`;
}

/** The last day of the month a day (or a YYYY-MM month) is in. */
export function monthEndOf(iso: string): string {
    const [year, month] = iso.split('-').map(Number);
    return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

/** A day written out, e.g. "Mon 28 Dec". */
export function dayLabel(iso: string, options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }): string {
    return new Date(toUtc(iso)).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
}
