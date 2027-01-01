import type { CoveragePerson, PayrollIssue, RunCoverage } from './api/payroll.ts';
import { formatCurrency, formatMonth } from './format.ts';

export interface CoverageGroup {
    key: 'missing' | 'changed' | 'extra' | 'left_out' | 'attendance';
    title: string;
    /** What to do about it. */
    hint: string;
    people: { id: string; name: string; number?: string; detail: string }[];
    /** Running the payroll again puts it right. */
    rerun: boolean;
}

const NAMED = 5;

const person = (p: CoveragePerson, detail: string) => ({ id: p.employee_id, name: p.employee_name || 'No name recorded', number: p.employee_number, detail });
const money = (value?: string) => formatCurrency(value ?? 0);

/** "Ann, Ben and 3 more" */
export function namesText(names: string[]): string {
    if (names.length > NAMED) return `${names.slice(0, NAMED).join(', ')} and ${names.length - NAMED} more`;
    return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : (names[0] ?? '');
}

/** Paid days that are empty, flagged or without a clock-out. Somebody can have more than one kind. */
function attendanceGroup(issues: PayrollIssue[]): CoverageGroup {
    const people = new Map<string, CoverageGroup['people'][number]>();
    for (const i of issues) {
        const known = people.get(i.employee_id);
        people.set(i.employee_id, known ? { ...known, detail: `${known.detail} ${i.message}` } : person(i, i.message));
    }
    return {
        key: 'attendance',
        title: people.size === 1 ? '1 person is paid for days nobody has checked' : `${people.size} people are paid for days nobody has checked`,
        hint: 'Fill in the month sheet or check the attendance records. Run the payroll again if a day changes.',
        people: [...people.values()],
        rerun: false
    };
}

/** What does not agree between the payslips of a month and the pay as it is now, the worst first. */
export function coverageGroups(c: RunCoverage): CoverageGroup[] {
    const month = formatMonth(c.payment_period);
    const groups: CoverageGroup[] = [
        {
            key: 'missing',
            title: `${c.missing.length} of ${c.expected} people ${c.missing.length === 1 ? 'has' : 'have'} no payslip for ${month}`,
            hint: 'Run the payroll for everyone to include them.',
            people: c.missing.map((p) => person(p, `Net pay ${money(p.net_pay)}`)),
            rerun: true
        },
        {
            key: 'left_out',
            title: c.left_out.length === 1 ? '1 person cannot be paid yet' : `${c.left_out.length} people cannot be paid yet`,
            hint: 'Fill in what is missing, then run the payroll again.',
            people: c.left_out.map((i) => person(i, i.message)),
            rerun: false
        },
        {
            key: 'changed',
            title: c.changed.length === 1 ? '1 payslip has an old amount' : `${c.changed.length} payslips have old amounts`,
            hint: 'The pay changed after the run. Run the payroll again to update them.',
            people: c.changed.map((p) => person(p, `Payslip ${money(p.payslip_net)}, now ${money(p.net_pay)}`)),
            rerun: true
        },
        {
            key: 'extra',
            title: c.extra.length === 1 ? '1 payslip is for somebody who is not on the payroll any more' : `${c.extra.length} payslips are for people who are not on the payroll any more`,
            hint: 'Check whether they should be paid.',
            people: c.extra.map((p) => person(p, `Payslip ${money(p.payslip_net)}`)),
            rerun: false
        },
        attendanceGroup(c.attendance ?? [])
    ];
    return groups.filter((g) => g.people.length > 0);
}

/** One sentence for a confirmation, or nothing when everybody is on it. */
export function missingText(c?: RunCoverage): string {
    if (!c?.missing.length) return '';
    return `${c.missing.length === 1 ? '1 person has' : `${c.missing.length} people have`} no payslip and will not be paid: ${namesText(c.missing.map((p) => p.employee_name))}.`;
}
