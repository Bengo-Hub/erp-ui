/** Times on the clock of a company, whatever time zone the browser is in. */

import { TIME_ZONE } from './format.ts';

/** The time zone of a company, or the usual one when it has none or one the browser does not know. */
export function zoneOf(name?: string | null): string {
    try {
        return new Intl.DateTimeFormat('en-GB', { timeZone: name || TIME_ZONE }).resolvedOptions().timeZone;
    } catch {
        return TIME_ZONE;
    }
}

/** What the clock shows at a moment: YYYY-MM-DDTHH:MM, the value of a date and time field. */
export function clockAt(moment: string | number | Date, zone: string): string {
    // The Swedish locale writes "2026-12-31 18:40".
    return new Date(moment).toLocaleString('sv-SE', { timeZone: zone, dateStyle: 'short', timeStyle: 'short' }).replace(' ', 'T');
}

/** The moment the clock shows a time (YYYY-MM-DDTHH:MM), the way the API takes it. */
export function momentOf(clock: string, zone: string): string {
    const wanted = Date.parse(`${clock}:00Z`);
    const ahead = (at: number) => Date.parse(`${clockAt(at, zone)}:00Z`) - at;
    // Where the clocks change in summer the difference is looked up again close to the moment itself.
    return new Date(wanted - ahead(wanted - ahead(wanted))).toISOString();
}
