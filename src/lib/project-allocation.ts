/** Project allocations: the part of an employee's gross pay that a project is charged with. */

import type { ProjectAllocation } from './api/payroll';
import type { FilterValues } from './filters.ts';

/** Payroll takes a fixed amount first, then the percentages of gross pay. */
export type ShareWay = 'percent' | 'fixed';

export const shareWay = (a: Pick<ProjectAllocation, 'fixed_amount'>): ShareWay => (Number(a.fixed_amount) > 0 ? 'fixed' : 'percent');

/** An allocation with the names of the person and the project. */
export interface AllocationRow extends ProjectAllocation {
    employee_name: string;
    project: string;
    cost_centre: string;
}

export function allocationRows(rows: ProjectAllocation[], people: Map<string, string>, projects: Map<string, string>, costCentres: Map<string, string>): AllocationRow[] {
    return rows
        .map((a) => ({
            ...a,
            employee_name: people.get(a.employee_id) ?? '',
            project: projects.get(a.project_id) || a.project_name || '',
            cost_centre: a.cost_center_id ? (costCentres.get(a.cost_center_id) ?? 'Not found') : ''
        }))
        .sort((a, b) => a.employee_name.localeCompare(b.employee_name) || a.project.localeCompare(b.project));
}

/** The rows the filters leave: a name typed in the search box, and a project. */
export function matchingAllocations(rows: AllocationRow[], { search = '', project_id = '' }: FilterValues): AllocationRow[] {
    const wanted = search.trim().toLowerCase();
    return rows.filter((a) => (!wanted || a.employee_name.toLowerCase().includes(wanted)) && (!project_id || a.project_id === project_id));
}

export interface AllocationForm {
    employee_id: string;
    project_id: string;
    way: ShareWay;
    percent: string;
    amount: string;
    cost_center_id: string;
}

const typed = (value?: string | number) => (Number(value) ? String(Number(value)) : '');

export const allocationFormOf = (a?: ProjectAllocation): AllocationForm => ({
    employee_id: a?.employee_id ?? '',
    project_id: a?.project_id ?? '',
    way: a ? shareWay(a) : 'percent',
    percent: a ? typed(a.allocation_percent) : '100',
    amount: typed(a?.fixed_amount),
    cost_center_id: a?.cost_center_id ?? ''
});

/** What still has to be filled in, or nothing. `rows` are all allocations, `id` is the one being edited. */
export function allocationProblem(form: AllocationForm, rows: ProjectAllocation[], id?: string): string | null {
    if (!form.employee_id) return 'Choose the employee.';
    if (!form.project_id) return 'Choose the project.';
    const others = rows.filter((a) => a.employee_id === form.employee_id && a.id !== id && a.is_active !== false);
    if (others.some((a) => a.project_id === form.project_id)) return 'This employee already has a share for this project. Change that one.';
    if (form.way === 'fixed') return Number(form.amount) > 0 ? null : 'Enter the amount.';
    const percent = Number(form.percent);
    if (!(percent > 0 && percent <= 100)) return 'Enter a percentage from 0 to 100.';
    const taken = others.filter((a) => shareWay(a) === 'percent').reduce((sum, a) => sum + Number(a.allocation_percent ?? 0), 0);
    if (taken + percent > 100) return `Other projects already take ${taken}% of this employee's pay, so ${Math.max(0, 100 - taken)}% is left.`;
    return null;
}

/**
 * The employee and the project of a saved allocation stay. The API takes the percentage as text. An
 * empty cost centre clears it, and a percentage clears the fixed amount, which would win over it.
 */
export function allocationBody(form: AllocationForm, projectName: string, isNew: boolean): Partial<ProjectAllocation> {
    return {
        ...(isNew && { employee_id: form.employee_id, project_id: form.project_id }),
        project_name: projectName || undefined,
        cost_center_id: form.cost_center_id,
        ...(form.way === 'fixed' ? { fixed_amount: Number(form.amount) } : { allocation_percent: form.percent, fixed_amount: 0 })
    };
}
