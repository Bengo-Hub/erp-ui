/** What the central payroll run pays the casual employees or the consultants for a month. */

import type { PayrollEmployee, Payslip } from './api/payroll';

export interface PersonPay {
    id: string;
    name: string;
    number: string;
    /** Missing for somebody the run leaves out. */
    gross?: number;
    net?: number;
    /** A payslip is there, the run would pay this now, or the run leaves the person out. */
    state: 'payslip' | 'expected' | 'left_out';
    /** Where the payslip stands, or why the person is left out. */
    note: string;
}

const PAYSLIP_STATUS: Record<string, string> = { draft: 'Payslip made', pending: 'Waiting for approval', approved: 'Approved', rejected: 'Sent back' };

const standing = (slip: Payslip) => (slip.payment_status === 'paid' ? 'Paid' : (PAYSLIP_STATUS[slip.status ?? 'draft'] ?? 'Payslip made'));

const employeeIdOf = (row: PayrollEmployee | Payslip) => String(row.employee_id ?? row.employee ?? row.id);

/** The payslip counts once there is one. Before that the amounts are what the run works out today. */
export function peoplePay(people: PayrollEmployee[], slips: Payslip[]): PersonPay[] {
    const made = new Map(slips.map((s) => [employeeIdOf(s), s]));
    return people.map((p) => {
        const id = employeeIdOf(p);
        const who = { id, name: p.employee_name ?? '', number: p.employee_number ?? '' };
        const slip = made.get(id);
        if (slip) return { ...who, gross: Number(slip.gross_pay), net: Number(slip.net_pay), state: 'payslip' as const, note: standing(slip) };
        if (p.left_out) return { ...who, state: 'left_out' as const, note: String(p.left_out) };
        return { ...who, gross: Number(p.gross_pay), net: Number(p.net_pay), state: 'expected' as const, note: 'Not run yet' };
    });
}

/** What is taken off the pay. */
export const deducted = (p: Pick<PersonPay, 'gross' | 'net'>) => (p.gross === undefined || p.net === undefined ? undefined : p.gross - p.net);
