// Attendance days somebody should look at before they are paid, in words (erp-api attendance/review.go).
// Plain functions without React, tested in node-tests/attendance-review.test.ts.

/** The values of the "To check" filter on the attendance records. */
export const REVIEW_CHOICES = [
    { value: 'any', label: 'Anything to check' },
    { value: 'flagged', label: 'Flagged clock-ins' },
    { value: 'no_clock_out', label: 'No clock-out' }
];

/** Where a phone clock-in was made, as the record keeps it. */
interface Place {
    /** False when there was no work site to compare it with. */
    checked?: boolean;
    inside?: boolean;
    distance_m?: number;
    site_name?: string;
}

export interface ReviewNote {
    key: string;
    label: string;
    /** What is known about it. */
    detail: string;
}

interface ReviewedRecord {
    review?: string[];
    metadata?: Record<string, unknown> | null;
}

type Distance = (metres: number) => string;

const placeText = (verb: string, value: unknown, distance: Distance): string => {
    const place = value as Place | undefined;
    if (!place || place.inside) return '';
    if (!place.checked) return `${verb} on a phone or browser, and no work site is set up to compare the place with.`;
    return `${verb} ${distance(place.distance_m ?? 0)} from ${place.site_name || 'the work site'}.`;
};

/** Why a day needs a look, the most important first. Empty when nothing is open. */
export function reviewNotes(record: ReviewedRecord, distance: Distance): ReviewNote[] {
    const open = record.review ?? [];
    const meta = record.metadata ?? {};
    const notes: ReviewNote[] = [];
    if (open.includes('flagged')) {
        const why = [meta.photo_missing === true ? 'Clocked in without the photo the station asks for.' : '', placeText('Clocked in', meta.geo_in, distance), placeText('Clocked out', meta.geo_out, distance)].filter(Boolean);
        notes.push({ key: 'flagged', label: 'Flagged', detail: why.join(' ') || 'The clock-in was flagged.' });
    }
    if (open.includes('no_clock_out')) notes.push({ key: 'no_clock_out', label: 'No clock-out', detail: 'The day is paid in full until somebody enters when the person left.' });
    return notes;
}

/** What a clock-in card says about the place after the tap, or nothing when it was not looked at. */
export function clockOutcome(result: { fence?: Place | null; flagged?: boolean }, distance: Distance): { tone: 'ok' | 'warn'; text: string } | null {
    const fence = result.fence;
    const check = result.flagged ? ' Your manager will check this day.' : '';
    const tone = result.flagged ? 'warn' : 'ok';
    if (!fence?.checked) return check ? { tone, text: `No work site is set up yet.${check}` } : null;
    if (fence.inside) return { tone, text: `Inside ${fence.site_name || 'your work site'}.${check}` };
    return { tone, text: `${distance(fence.distance_m ?? 0)} from ${fence.site_name || 'your work site'}.${check}` };
}
