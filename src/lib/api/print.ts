import { apiClient } from '@/lib/api/client';
import { normalizeList, type ListParams, type Paginated } from '@/lib/api/drf';
import { activeFilters, filterParams, type FilterField, type FilterValues } from '@/lib/filters';
import { todayISO } from '@/lib/format';
import { allRows, printFacts, printTable, type PrintColumn, type PrintFormat, type PrintSheet } from '@/lib/print-sheet';
import { useOutletFilterStore } from '@/store/outlet-filter';

/** The file of a print-out, with the company's letterhead. */
export function printSheet(sheet: PrintSheet, format: PrintFormat): Promise<{ blob: Blob; fileName: string }> {
    return apiClient.postBlob(`/documents/sheet?format=${format}`, `print-out.${format}`, sheet);
}

/** The outlet chosen in the top bar, as a fact for the head of a print-out; the API filters every list by it. */
export function outletFact(): [string, string][] {
    const outlet = useOutletFilterStore.getState().selectedOutlet;
    return outlet ? [['Outlet', outlet.name]] : [];
}

/** Prints a paged list as it is filtered on the page: every row, not only the page on screen. */
export function listSheet<T>({
    title,
    noun,
    fields,
    values,
    columns,
    load,
    notes
}: {
    title: string;
    /** What a row is, in the plural: "Employees". */
    noun: string;
    fields: FilterField[];
    values: FilterValues;
    columns: PrintColumn<T>[];
    load: (params: ListParams) => Promise<Paginated<T> | T[]>;
    notes?: string[];
}): () => Promise<PrintSheet> {
    return async () => {
        const rows = await allRows<T>(async (page) => normalizeList<T>(await load({ ...filterParams(values), ...page })));
        return { title, meta: [...outletFact(), ...printFacts(activeFilters(fields, values, todayISO()), rows.length, noun)], tables: [printTable(columns, rows)], notes };
    };
}
