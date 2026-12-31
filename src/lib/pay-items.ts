import type { PayItem, PayItemSection } from '@/lib/api/payroll';

/** The parts of a payroll table, each with the payslip sections it holds, in payslip order. */
const GROUPS = {
    earnings: ['earning_cash'],
    deductions: ['deduction_before_tax', 'tax', 'deduction_after_tax'],
    /** Expense claims paid back with the salary: added to the net pay, never part of the gross pay. */
    claims: ['reimbursement'],
    /** What neither adds to nor comes off the pay: benefits in kind, tax relief and the employer's own part. */
    others: ['benefit_noncash', 'relief', 'employer_contribution']
} satisfies Record<string, PayItemSection[]>;

export type PayGroup = keyof typeof GROUPS;

type WithItems = { items?: PayItem[] };

const inGroup = (item: PayItem, group: PayGroup) => (GROUPS[group] as PayItemSection[]).includes(item.section);

/** The column names a group needs for these people: by section, then in the order they first appear. */
export function payColumns(rows: WithItems[], group: PayGroup): string[] {
    const names = new Set<string>();
    for (const section of GROUPS[group]) {
        for (const row of rows) {
            for (const item of row.items ?? []) if (item.section === section) names.add(item.column);
        }
    }
    return [...names];
}

/** One person's items in a column. */
export function itemsIn(row: WithItems, group: PayGroup, column: string): PayItem[] {
    return (row.items ?? []).filter((item) => item.column === column && inGroup(item, group));
}

/** What a column comes to for one person or for everybody. Counted in cents, so nothing is lost on the way. */
export function columnTotal(rows: WithItems[], group: PayGroup, column: string): number {
    const cents = rows.flatMap((row) => itemsIn(row, group, column)).reduce((sum, item) => sum + Math.round(Number(item.amount) * 100), 0);
    return cents / 100;
}
