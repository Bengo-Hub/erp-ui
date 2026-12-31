/** Earnings, deductions and benefits of the payroll settings: what the form shows, checks and sends. */

import type { ComponentCategory, PayrollComponent } from './api/payroll-settings';
import type { FilterValues } from './filters.ts';
import { formatMonth } from './format.ts';

export type Calculation = 'amount' | 'percentage' | 'units';
export type EmployerPart = 'none' | 'amount' | 'percentage';

export const CALCULATIONS: { value: Calculation; label: string }[] = [
    { value: 'amount', label: 'Fixed amount every month' },
    { value: 'percentage', label: 'Percentage of the pay' },
    { value: 'units', label: 'Rate for each day, hour or piece' }
];

/** A benefit is a fixed monthly value, and only an earning is paid by the day, hour or piece. */
export const calculationsFor = (category: ComponentCategory) => CALCULATIONS.filter((c) => c.value === 'amount' || (c.value === 'percentage' ? category !== 'Benefits' : category === 'Earnings'));

export const EMPLOYER_PARTS: { value: EmployerPart; label: string }[] = [
    { value: 'none', label: 'The employer adds nothing' },
    { value: 'amount', label: 'Fixed amount every month' },
    { value: 'percentage', label: 'Percentage of the pay' }
];

export const PERCENT_BASES = [
    { value: 'basic', label: 'Basic pay' },
    { value: 'gross', label: 'Gross pay' }
];

export const UNIT_TYPES = [
    { value: 'days', label: 'Day', one: 'a day' },
    { value: 'hours', label: 'Hour', one: 'an hour' },
    { value: 'pieces', label: 'Piece', one: 'a piece' }
];

// The two gratuity rules follow the Income Tax Act: on a contract of at least three years, gratuity up
// to 31% of the contract's pay is tax free (from July 2026); paid into a registered pension scheme, up
// to 360,000 for each year of service is tax free.
const TAX_TREATMENTS = [
    { value: 'taxable', label: 'Taxable' },
    { value: 'nontaxable', label: 'Tax free' },
    { value: 'gratuity', label: 'Gratuity on a contract of 3 years or more' },
    { value: 'gratuity_pension', label: 'Gratuity paid into a registered pension scheme' }
];

/** A deduction has no tax treatment of its own. */
export const taxTreatmentsFor = (category: ComponentCategory) => (category === 'Earnings' ? TAX_TREATMENTS : category === 'Benefits' ? TAX_TREATMENTS.slice(0, 2) : []);

const taxOf = (c: PayrollComponent) => c.taxable_status || (c.is_taxable ? 'taxable' : 'nontaxable');
export const taxLabel = (c: PayrollComponent) => TAX_TREATMENTS.find((t) => t.value === taxOf(c))?.label ?? '';

/** Modules that produce the amounts of a component. */
const MANAGED_BY: Record<string, string> = {
    salary: 'the salary details',
    attendance: 'attendance and overtime',
    piece_rates: 'piece rates',
    expense_claims: 'expense claims',
    loans: 'staff loans',
    advances: 'salary advances',
    loss_damages: 'losses and damages',
    staff_purchases: 'staff purchases',
    exits: 'the final pay of people who leave'
};

/** Where the amounts come from when payroll works them out itself, else nothing. */
export function workedOutBy(c: Pick<PayrollComponent, 'statutory' | 'managed_by'>): string {
    if (c.statutory) return 'Worked out by law';
    return c.managed_by ? `Comes from ${MANAGED_BY[c.managed_by] ?? 'another part of payroll'}` : '';
}

/** Payroll fills these in for whoever they concern, so only their name can change. */
export const isManaged = (c?: Pick<PayrollComponent, 'statutory' | 'managed_by'>) => !!c?.managed_by && !c.statutory;

/** Who gets it: "Everyone, 2 left out" or "3 people". */
export function givenTo(c: Pick<PayrollComponent, 'statutory' | 'managed_by' | 'applies_to' | 'people' | 'people_left_out'>): string {
    if (c.statutory || c.managed_by) return 'Everyone it concerns';
    if (c.applies_to === 'everyone') return c.people_left_out ? `Everyone, ${c.people_left_out} left out` : 'Everyone';
    if (!c.people) return 'Nobody yet';
    return c.people === 1 ? '1 person' : `${c.people} people`;
}

/** The months it applies in, or nothing when it always does. */
export function monthsOf(c: Pick<PayrollComponent, 'effective_from' | 'effective_to'>): string {
    const { effective_from: from, effective_to: to } = c;
    if (from && to) return from.slice(0, 7) === to.slice(0, 7) ? `Only ${formatMonth(from)}` : `${formatMonth(from)} to ${formatMonth(to)}`;
    return from ? `From ${formatMonth(from)}` : to ? `Until ${formatMonth(to)}` : '';
}

/** The whole catalogue of a category comes in one answer, so its filters work on the page. */
export function matchingComponents(rows: PayrollComponent[], { search = '', on = '', given = '' }: FilterValues): PayrollComponent[] {
    const wanted = search.trim().toLowerCase();
    return rows.filter(
        (c) =>
            (!wanted || `${c.name} ${c.description ?? ''} ${c.registration_no ?? ''}`.toLowerCase().includes(wanted)) &&
            (!on || (on === 'yes') === (c.is_active !== false)) &&
            (!given || (given === 'everyone') === (c.applies_to === 'everyone' || !!c.statutory))
    );
}

export interface ComponentForm {
    name: string;
    description: string;
    calculation: Calculation;
    amount: string;
    percentage: string;
    percent_of: string;
    unit_type: string;
    unit_rate: string;
    quantity: string;
    employer: EmployerPart;
    employer_amount: string;
    employer_percentage: string;
    registration_no: string;
    taxable_status: string;
    non_cash: boolean;
    applies_to: string;
    /** YYYY-MM */
    effective_from: string;
    effective_to: string;
    is_active: boolean;
}

const positive = (v: unknown) => Number(v) > 0;
/** 5000.00 is shown as 5000, and nothing set as an empty field. */
const filled = (v?: string | number) => (positive(v) ? String(Number(v)) : '');

/** The form of a component, or an empty one for a new component of the category. */
export function componentFormOf(c: PayrollComponent | undefined, category: ComponentCategory): ComponentForm {
    return {
        name: c?.name ?? '',
        description: c?.description ?? '',
        calculation: c?.calculation ?? 'amount',
        amount: filled(c?.amount),
        percentage: filled(c?.percentage),
        percent_of: c?.percent_of === 'gross' ? 'gross' : 'basic',
        unit_type: c?.unit_type || 'days',
        unit_rate: filled(c?.unit_rate),
        quantity: filled(c?.quantity),
        employer: positive(c?.employer_percentage) ? 'percentage' : positive(c?.employer_amount) ? 'amount' : 'none',
        employer_amount: filled(c?.employer_amount),
        employer_percentage: filled(c?.employer_percentage),
        registration_no: c?.registration_no ?? '',
        taxable_status: c ? taxOf(c) : category === 'Deductions' ? 'nontaxable' : 'taxable',
        non_cash: c?.non_cash ?? category === 'Benefits',
        applies_to: c?.applies_to === 'everyone' ? 'everyone' : 'chosen',
        effective_from: (c?.effective_from ?? '').slice(0, 7),
        effective_to: (c?.effective_to ?? '').slice(0, 7),
        is_active: c?.is_active ?? true
    };
}

/** Whether a percentage is used at all; both sides are taken of the same pay. */
export const usesPercentage = (f: ComponentForm) => f.calculation === 'percentage' || f.employer === 'percentage';

const tooMuch = (v: string) => Number(v) > 100;

/** What still has to be filled in, or nothing when it can be saved. */
export function componentProblem(f: ComponentForm): string | null {
    if (!f.name.trim()) return 'Enter the name.';
    if ([f.amount, f.percentage, f.unit_rate, f.quantity, f.employer_amount, f.employer_percentage].some((v) => Number(v) < 0)) return 'Amounts cannot be below zero.';
    if (f.calculation === 'percentage' && !positive(f.percentage)) return 'Enter the percentage.';
    if (f.calculation === 'units' && !positive(f.unit_rate)) return 'Enter the rate.';
    if (f.employer === 'amount' && !positive(f.employer_amount)) return "Enter the employer's amount.";
    if (f.employer === 'percentage' && !positive(f.employer_percentage)) return "Enter the employer's percentage.";
    if ((f.calculation === 'percentage' && tooMuch(f.percentage)) || (f.employer === 'percentage' && tooMuch(f.employer_percentage))) return 'A percentage cannot be more than 100.';
    if (f.effective_from && f.effective_to && f.effective_to < f.effective_from) return 'The last month is before the first month.';
    if (f.applies_to === 'everyone') {
        if (f.calculation === 'amount' && !positive(f.amount)) return 'Enter the amount, so everyone can get it.';
        if (f.calculation === 'units' && !positive(f.quantity)) return 'Enter how many a month, so everyone can get it.';
    }
    return null;
}

/** The fields as the API takes them. Values of a way of calculating that is not used are left empty. */
function fieldsOf(f: ComponentForm) {
    const only = (used: boolean, value: string) => (used ? value : '');
    return {
        name: f.name.trim(),
        description: f.description.trim(),
        calculation: f.calculation,
        amount: only(f.calculation === 'amount', f.amount),
        percentage: only(f.calculation === 'percentage', f.percentage),
        percent_of: usesPercentage(f) ? f.percent_of : 'basic',
        unit_type: only(f.calculation === 'units', f.unit_type),
        unit_rate: only(f.calculation === 'units', f.unit_rate),
        quantity: only(f.calculation === 'units', f.quantity),
        employer_amount: only(f.employer === 'amount', f.employer_amount),
        employer_percentage: only(f.employer === 'percentage', f.employer_percentage),
        registration_no: f.registration_no.trim(),
        taxable_status: f.taxable_status,
        non_cash: f.non_cash,
        applies_to: f.applies_to,
        effective_from: f.effective_from,
        effective_to: f.effective_to,
        is_active: f.is_active
    };
}

/** These belong together: when one changes, all of them are sent. */
const VALUE_FIELDS = ['calculation', 'amount', 'percentage', 'unit_type', 'unit_rate', 'quantity'] as const;

/**
 * What to send. A new component is sent whole. Of an existing one only the changes are sent, so what
 * the company did not touch goes on following the platform default.
 */
export function componentBody(form: ComponentForm, saved: ComponentForm | null, category: ComponentCategory): Partial<PayrollComponent> {
    const now = fieldsOf(form);
    if (!saved) return { ...now, category };
    const before = fieldsOf(saved);
    const changed = (Object.keys(now) as (keyof typeof now)[]).filter((k) => now[k] !== before[k]);
    if (changed.some((k) => (VALUE_FIELDS as readonly string[]).includes(k))) changed.push(...VALUE_FIELDS);
    return Object.fromEntries(changed.map((k) => [k, now[k]]));
}
