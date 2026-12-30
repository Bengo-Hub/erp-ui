import { type ActiveFilter } from './filters.ts';

/** What the API prints (POST /documents/sheet): a title, facts beside the letterhead, tables and notes. */
export interface PrintSheet {
    title: string;
    subtitle?: string;
    meta?: [string, string][];
    notes?: string[];
    tables: PrintTable[];
}

export interface PrintTable {
    title?: string;
    columns: { header: string; width?: number; center?: boolean; number?: boolean }[];
    rows: string[][];
    total?: string[];
}

export type PrintFormat = 'pdf' | 'xlsx' | 'csv';

/** The API prints at most this many rows. */
export const PRINT_ROW_LIMIT = 5000;

/** A column of a print-out: like a table column, but its cell is plain text. */
export interface PrintColumn<T> {
    header: string;
    text: (row: T) => string | number | null | undefined;
    /** Relative to the other columns; 1 when left out. */
    width?: number;
    center?: boolean;
    /** Right aligned, and a real number in Excel. */
    number?: boolean;
}

/** A table of rows. */
export function printTable<T>(columns: PrintColumn<T>[], rows: T[], title?: string): PrintTable {
    return {
        title,
        columns: columns.map(({ header, width, center, number }) => ({ header, width, center, number })),
        rows: rows.map((row) => columns.map((c) => String(c.text(row) ?? '')))
    };
}

/** The filters in use as facts for the head of a print-out, with the number of rows. */
export function printFacts(filters: ActiveFilter[], count: number, noun = 'Records'): [string, string][] {
    return [...filters.map((f): [string, string] => [f.label, f.value]), [noun, String(count)]];
}

/**
 * Every row of a paged list, up to the print limit. A longer list is refused with a hint instead of
 * being cut without a word.
 */
export async function allRows<T>(load: (page: { page: number; page_size: number }) => Promise<{ results: T[]; count: number }>, pageSize = 500): Promise<T[]> {
    const rows: T[] = [];
    for (let page = 1; ; page++) {
        const { results, count } = await load({ page, page_size: pageSize });
        if (count > PRINT_ROW_LIMIT) throw new Error(`${count.toLocaleString('en-KE')} rows are too many for one print-out. Choose a shorter period or a filter.`);
        rows.push(...results);
        if (!results.length || rows.length >= count) return rows;
    }
}
