import type { FilterOption } from './filters.ts';
import { formatMonth } from './format.ts';

/** Payroll months (YYYY-MM) to choose from, the newest first: `ahead` coming ones, this one and the eleven before it. */
export function payrollMonths(today: string, ahead = 0): FilterOption[] {
    const [year, month] = today.split('-').map(Number);
    return Array.from({ length: 12 + ahead }, (_, i) => {
        const value = new Date(Date.UTC(year, month - 1 + ahead - i, 1)).toISOString().slice(0, 7);
        return { value, label: formatMonth(value) };
    });
}
