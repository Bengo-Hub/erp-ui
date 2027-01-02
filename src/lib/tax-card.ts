/** The yearly tax deduction card (P9): what a month holds, how HR fills in the months before the payroll was here. */

import type { MonthSource, TaxCard, TaxCardEntry, TaxCardMonth } from './api/tax-cards';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** KRA takes returns here. */
export const ITAX_URL = 'https://itax.kra.go.ke';

type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'outline' | 'secondary';
export type CardState = 'ready' | 'missing' | 'waiting' | 'employer' | 'open';

/** What the list can be narrowed to, with the word on the badge. */
export const CARD_STATES: { value: CardState; label: string; variant: BadgeVariant }[] = [
    { value: 'ready', label: 'Complete', variant: 'success' },
    { value: 'missing', label: 'Months missing', variant: 'error' },
    { value: 'waiting', label: 'Waits for approval', variant: 'warning' },
    { value: 'employer', label: 'Company PIN missing', variant: 'error' },
    { value: 'open', label: 'Year not over', variant: 'outline' }
];

/** The same order as the API: a missing month comes before one that waits. */
export function stateOf({ ready, missing_months, waiting_months, no_employer_pin }: Pick<TaxCard, 'ready' | 'missing_months' | 'waiting_months' | 'no_employer_pin'>) {
    const value: CardState = ready ? 'ready' : missing_months.length ? 'missing' : waiting_months.length ? 'waiting' : no_employer_pin ? 'employer' : 'open';
    return CARD_STATES.find((s) => s.value === value)!;
}

export const SOURCE_TEXT: Record<MonthSource, string> = {
    payslip: 'from the payslip',
    entered: 'filled in by HR',
    not_paid: 'not paid',
    missing: 'missing',
    waiting: 'the payroll waits for approval',
    '': 'nothing paid'
};

/** Whether HR can fill in a month: a payslip always wins. */
export const canFillIn = (source: MonthSource) => source !== 'payslip' && source !== 'waiting';

/** The last 6 years, newest first. */
export const taxYears = (thisYear: number) => Array.from({ length: 6 }, (_, i) => String(thisYear - i));

// ---- Filling in months ----

export type EntryAmount = Exclude<keyof TaxCardEntry, 'not_paid'>;

/** A column of KRA's card that HR fills in. The others follow from these. */
export interface EntryColumn {
    key: EntryAmount;
    label: string;
    help?: string;
    /** Few people have it, so it shows on request. */
    rare?: true;
}

export const ENTRY_COLUMNS: EntryColumn[] = [
    { key: 'basic', label: 'Pay in cash', help: 'Basic pay with allowances and overtime, before anything comes off' },
    { key: 'benefits', label: 'Benefits', help: 'Taxed benefits that are not cash, such as a car', rare: true },
    { key: 'quarters', label: 'Housing', help: 'Value of a house the company gives', rare: true },
    { key: 'pension', label: 'NSSF and pension', help: 'What came off the pay of the person' },
    { key: 'shif', label: 'SHIF' },
    { key: 'housing_levy', label: 'Housing levy' },
    { key: 'medical', label: 'Medical fund', help: 'Post-retirement medical fund', rare: true },
    { key: 'interest', label: 'Mortgage interest', rare: true },
    { key: 'insurance_relief', label: 'Insurance relief', rare: true },
    { key: 'paye', label: 'PAYE', help: 'The tax that came off the pay' }
];

/** One line of the grid: a month of a person, or a person in a month. */
export interface EntryRow {
    key: string;
    label: string;
    /** Staff number, or where the figures come from. */
    note?: string;
    /** Why it cannot be filled in. */
    locked?: string;
    notPaid: boolean;
    values: Partial<Record<EntryAmount, string>>;
}

/** "50,000.00" as a number; nothing for something that is not an amount. A dash is zero, as in many sheets. */
export function amountOf(text: string): number | null {
    const plain = text.replace(/[\s,]/g, '').replace(/^(kes|ksh|kshs)\.?/i, '');
    if (plain === '' || plain === '-') return 0;
    return /^\d+(\.\d+)?$/.test(plain) ? Number(plain) : null;
}

const isFilled = (row: EntryRow) => row.notPaid || Object.values(row.values).some((v) => v?.trim());

/** The line of a month as it is stored now. */
export function entryRow(key: string, label: string, month: TaxCardMonth, note?: string): EntryRow {
    const values: EntryRow['values'] = {};
    if (month.source === 'entered') {
        for (const { key: column } of ENTRY_COLUMNS) {
            if (Number(month[column])) values[column] = String(Number(month[column]));
        }
    }
    return { key, label, note, locked: canFillIn(month.source) ? undefined : SOURCE_TEXT[month.source], notPaid: month.source === 'not_paid', values };
}

/** What the filled lines of a column add up to. */
export const columnTotal = (rows: EntryRow[], key: EntryAmount) => rows.reduce((sum, r) => sum + (r.locked || r.notPaid ? 0 : (amountOf(r.values[key] ?? '') ?? 0)), 0);

/** What is wrong with a line, or nothing. */
export function rowProblem(row: EntryRow): string | null {
    if (row.locked || row.notPaid || !isFilled(row)) return null;
    for (const { key, label } of ENTRY_COLUMNS) {
        if (amountOf(row.values[key] ?? '') === null) return `${row.label}: "${row.values[key]}" under ${label} is not an amount.`;
    }
    const sum = (...keys: EntryAmount[]) => keys.reduce((total, k) => total + (amountOf(row.values[k] ?? '') ?? 0), 0);
    const pay = sum('basic', 'benefits', 'quarters');
    if (!pay) return `${row.label}: write the pay, or mark it as not paid.`;
    if (sum('pension', 'shif', 'housing_levy', 'medical', 'interest', 'paye') > pay) return `${row.label}: more comes off than the pay.`;
    return null;
}

/** What the API gets for a line: the figures, "not paid", or null to empty it. */
export function entryOf(row: EntryRow): TaxCardEntry | null {
    if (row.notPaid) return { not_paid: true };
    if (!isFilled(row)) return null;
    return Object.fromEntries(ENTRY_COLUMNS.map(({ key }) => [key, amountOf(row.values[key] ?? '') ?? 0]).filter(([, v]) => v)) as TaxCardEntry;
}

/** The lines somebody changed since the grid opened. */
export const changedRows = (rows: EntryRow[], before: EntryRow[]) => rows.filter((row, i) => !row.locked && JSON.stringify(entryOf(row)) !== JSON.stringify(entryOf(before[i])));

const words = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).sort().join(' ');

/** The line a name or a staff number belongs to. The order of the names does not matter. */
const rowNamed = (rows: EntryRow[], text: string) => rows.findIndex((r) => words(r.label) === words(text) || (!!r.note && words(r.note) === words(text)));

/**
 * Puts cells copied from Excel into the grid, starting at one cell. When the lines start with names,
 * months or staff numbers, each goes to the line of that name, whatever its order, and the amounts
 * follow in the order of the columns on screen. `unknown` are the names that are not in the grid.
 */
export function pasteCells(rows: EntryRow[], columns: EntryColumn[], at: { row: number; column: number }, text: string): { rows: EntryRow[]; unknown: string[] } {
    const lines = text
        .replace(/\r/g, '')
        .split('\n')
        .filter((l) => l.trim())
        .map((l) => l.split('\t').map((c) => c.trim()));
    const isWord = (cell: string) => cell !== '' && amountOf(cell) === null;
    // A staff number in the first cell can be a plain number.
    const nameAt = (cells: string[]) => cells.findIndex((c, i) => (i === 0 || isWord(c)) && c !== '' && rowNamed(rows, c) >= 0);
    const named = lines.some((cells) => cells.length > 1 && nameAt(cells) >= 0);
    const next = [...rows];
    const unknown: string[] = [];
    lines.forEach((line, i) => {
        let target = at.row + i;
        let column = at.column;
        let cells = line;
        if (named) {
            const found = nameAt(line);
            // The amounts start after the last cell with words, such as a name next to the staff number.
            const first = line.findLastIndex(isWord) + 1 || 1;
            if (found < 0) {
                // A line of headings has no amounts.
                if (first < line.length) unknown.push(line.slice(0, first).filter(Boolean).join(' '));
                return;
            }
            target = rowNamed(rows, line[found]);
            column = 0;
            cells = line.slice(first);
        }
        const row = next[target];
        if (!row || row.locked || !cells.length) return;
        const values = { ...row.values };
        cells.forEach((cell, c) => {
            const to = columns[column + c];
            if (to) values[to.key] = cell;
        });
        next[target] = { ...row, notPaid: false, values };
    });
    return { rows: next, unknown };
}

/** Copies the first filled line to every empty one, for somebody who was paid the same each month. */
export function copyDown(rows: EntryRow[]): EntryRow[] {
    const first = rows.find((r) => !r.locked && !r.notPaid && isFilled(r));
    return first ? rows.map((r) => (r.locked || isFilled(r) ? r : { ...r, values: { ...first.values } })) : rows;
}

// ---- The setting ----

export const TAX_CARDS_PATH = '/hrm/payroll-settings/tax-cards';

export interface TaxCardSettings {
    /** Month and day, such as "01-15", of the year after the year of the card. */
    send_from: string;
    filing_deadline: string;
    /** Days before the deadline. */
    reminder_days: number[];
    whatsapp: boolean;
}

/** "30, 7, 1" as days, from the longest to the shortest, or nothing when one is not a number. */
export function daysOf(text: string): number[] | null {
    const parts = text.split(/[\s,;]+/).filter(Boolean);
    if (parts.some((p) => !/^\d{1,3}$/.test(p))) return null;
    return [...new Set(parts.map(Number))].sort((a, b) => b - a);
}

export function taxCardSettingsProblem({ send_from, filing_deadline, reminder_days }: TaxCardSettings): string | null {
    if (!send_from || !filing_deadline) return 'Choose both dates.';
    if (send_from >= filing_deadline) return 'The cards have to go out before the last day to file.';
    if (reminder_days.some(Number.isNaN)) return 'Write the reminders as days, such as 30, 7, 1.';
    if (reminder_days.length > 10) return 'At most 10 reminders.';
    if (reminder_days.some((d) => d > 120)) return 'A reminder is at most 120 days before the last day to file.';
    return null;
}
