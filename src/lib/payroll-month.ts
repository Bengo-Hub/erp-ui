import type { FilterOption } from './filters.ts';
import { formatMonth } from './format.ts';

/** The month people were last paid for: until the 10th that is the month before. */
export function lastPayrollMonth(today: string): string {
    const [year, month, day] = today.split('-').map(Number);
    return new Date(Date.UTC(year, month - (day > 10 ? 1 : 2), 1)).toISOString().slice(0, 7);
}

/** Whether somebody typed this month (YYYY-MM), in words or in numbers. */
export function isSameMonth(typed: string, month: string): boolean {
    const text = typed.trim().replace(/\s+/g, ' ').toLowerCase();
    return text === month.slice(0, 7) || text === formatMonth(month).toLowerCase();
}

/** Payroll months (YYYY-MM) to choose from, the newest first: `ahead` coming ones, this one and the eleven before it. */
export function payrollMonths(today: string, ahead = 0): FilterOption[] {
    const [year, month] = today.split('-').map(Number);
    return Array.from({ length: 12 + ahead }, (_, i) => {
        const value = new Date(Date.UTC(year, month - 1 + ahead - i, 1)).toISOString().slice(0, 7);
        return { value, label: formatMonth(value) };
    });
}
