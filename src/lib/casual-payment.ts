/** Who a casual payment goes to and what its form needs. */

import type { CasualPayment } from './api/payroll';
import { formatDate } from './format.ts';

export type CasualPayee = 'employee' | 'named' | 'refund';

export const CASUAL_PAYEES: { value: CasualPayee; label: string; help: string }[] = [
    { value: 'employee', label: 'A casual employee', help: 'Somebody with a staff record.' },
    { value: 'named', label: 'A person without a staff record', help: 'For one piece of work, such as rubbish collection, a repair or marketing.' },
    { value: 'refund', label: 'A refund to the employee who paid the worker', help: 'The worker already has the money. The employee gets it back.' }
];

export interface CasualForm {
    payee: CasualPayee;
    employee_id: string;
    worker_name: string;
    worker_phone: string;
    worker_id_number: string;
    engaged_by_employee_id: string;
    task_description: string;
    wage_type: string;
    quantity: string;
    rate: string;
    payment_option: string;
    payroll_month: string; // YYYY-MM
    payment_date: string;
    project_id: string;
    /** The same payment every month, for a person without a staff record. */
    repeats: boolean;
    /** The last month it repeats (YYYY-MM); empty = until it is stopped. */
    repeat_until: string;
}

export const CASUAL_STATUSES = [
    { value: 'pending', label: 'Waiting' },
    { value: 'approved', label: 'Approved' },
    { value: 'paid', label: 'Paid' }
];

const LUMP_SUM = 'lump_sum';

/** Somebody without a staff record has no bank account on file, so a bank cannot be chosen. */
const WITHOUT_RECORD = ['mobile_money', 'cash', 'cheque'];

export const canPayBy = (payee: CasualPayee, option: string) => payee !== 'named' || WITHOUT_RECORD.includes(option);

/** The month and the settings of a new payment. */
export const newCasualForm = (month = ''): CasualForm => ({
    payee: 'employee',
    employee_id: '',
    worker_name: '',
    worker_phone: '',
    worker_id_number: '',
    engaged_by_employee_id: '',
    task_description: '',
    wage_type: 'daily_wages',
    quantity: '1',
    rate: '',
    payment_option: '',
    payroll_month: month.slice(0, 7),
    payment_date: '',
    project_id: '',
    repeats: false,
    repeat_until: ''
});

/** A saved payment as the form shows it. */
export function casualFormOf(row: CasualPayment): CasualForm {
    const fixed = row.wage_type === LUMP_SUM;
    const payee: CasualPayee = row.settlement_mode === 'reimburse_engager' ? 'refund' : row.employee_id ? 'employee' : 'named';
    const option = row.payment_option ?? '';
    return {
        payee,
        employee_id: row.employee_id ?? '',
        worker_name: row.worker_name ?? '',
        worker_phone: row.worker_phone ?? '',
        worker_id_number: row.worker_id_number ?? '',
        engaged_by_employee_id: row.engaged_by_employee_id ?? '',
        task_description: row.task_description ?? '',
        wage_type: row.wage_type ?? 'daily_wages',
        quantity: fixed ? '1' : String(Number(row.quantity ?? 1)),
        rate: String(Number((fixed ? row.amount : row.rate) ?? 0)),
        payment_option: canPayBy(payee, option) ? option : 'mobile_money',
        payroll_month: (row.payroll_month ?? '').slice(0, 7),
        payment_date: (row.payment_date ?? '').slice(0, 10),
        project_id: row.project_id ?? '',
        repeats: isRepeating(row),
        repeat_until: (row.repeat_until ?? '').slice(0, 7)
    };
}

export const isRepeating = (row: Pick<CasualPayment, 'repeat'>) => row.repeat === 'monthly';

/** The form with somebody else to pay. A piece of work by a person without a record has one price. */
export function withPayee(form: CasualForm, payee: CasualPayee): CasualForm {
    if (payee !== 'named') return { ...form, payee };
    return { ...form, payee, wage_type: LUMP_SUM, quantity: '1', payment_option: canPayBy(payee, form.payment_option) ? form.payment_option : 'mobile_money' };
}

/** The form with another kind of wage. A fixed amount has no days or hours. */
export const withWageType = (form: CasualForm, wage_type: string): CasualForm => ({ ...form, wage_type, quantity: wage_type === LUMP_SUM ? '1' : form.quantity });

export const isFixedAmount = (form: Pick<CasualForm, 'wage_type'>) => form.wage_type === LUMP_SUM;

export const casualAmount = (form: Pick<CasualForm, 'quantity' | 'rate'>) => (parseFloat(form.quantity) || 0) * (parseFloat(form.rate) || 0);

/** A Kenyan mobile number, with or without the country code. */
export const isKenyanMobile = (phone: string) => /^(2540?|0)?[17]\d{8}$/.test(phone.replace(/\D/g, ''));

/** A missing or foreign phone number where M-Pesa needs one. After the approval this is all that can be wrong. */
export const phoneProblem = (form: Pick<CasualForm, 'payee' | 'payment_option' | 'worker_phone'>) =>
    form.payee === 'named' && form.payment_option === 'mobile_money' && !isKenyanMobile(form.worker_phone) ? 'Write the Kenyan mobile number the M-Pesa payment goes to.' : null;

/** What still has to be filled in, or nothing when the payment can be saved. */
export function casualProblem(form: CasualForm): string | null {
    const named = form.worker_name.trim() !== '';
    switch (form.payee) {
        case 'employee':
            if (!form.employee_id) return 'Choose the casual employee.';
            break;
        case 'named':
            if (!named) return 'Write the name of the person paid.';
            if (!form.task_description.trim()) return 'Write what the work was.';
            if (phoneProblem(form)) return phoneProblem(form);
            if (form.repeats && !form.payroll_month) return 'Choose the payroll month the payment starts in.';
            if (form.repeats && form.repeat_until && form.repeat_until <= form.payroll_month) return 'The last month has to come after the payroll month.';
            break;
        case 'refund':
            if (!named) return 'Write the name of the worker.';
            if (!form.engaged_by_employee_id) return 'Choose the employee who paid the worker.';
    }
    return casualAmount(form) > 0 ? null : 'The amount must be more than zero.';
}

/** What is saved. Only what belongs to the chosen payee is sent, so nobody else stays on the payment. */
export function casualBody({ payee, repeats, ...form }: CasualForm): Partial<CasualPayment> {
    const employee = payee === 'employee';
    const again = repeats && payee === 'named';
    return {
        ...form,
        repeat: again ? 'monthly' : '',
        repeat_until: again ? form.repeat_until : '',
        settlement_mode: payee === 'refund' ? 'reimburse_engager' : 'direct_payout',
        employee_id: employee ? form.employee_id : '',
        worker_name: employee ? '' : form.worker_name.trim(),
        worker_phone: employee ? '' : form.worker_phone.trim(),
        worker_id_number: employee ? '' : form.worker_id_number.trim(),
        engaged_by_employee_id: payee === 'refund' ? form.engaged_by_employee_id : '',
        task_description: form.task_description.trim()
    };
}

/** An approved payment is in the books, so who is paid, for what and how much stays as it is. */
export const canChangeCasual = (row: Pick<CasualPayment, 'status'>) => row.status !== 'approved' && row.status !== 'paid';

/** Approved, and the money has not left: the day of payment, the phone number and the way of paying can still be put right. */
export const isUnpaidCasual = (row: Pick<CasualPayment, 'status'>) => row.status === 'approved';

/** "Not paid yet" takes the place of the date on an approved payment without one. */
export const paymentDateText = (row: Pick<CasualPayment, 'status' | 'payment_date'>) => (row.payment_date ? formatDate(row.payment_date) : isUnpaidCasual(row) ? 'Not paid yet' : '');

/** The same payment without the monthly repeat. Copies already made stay. */
export const withoutRepeat = (row: CasualPayment) => casualBody({ ...casualFormOf(row), repeats: false });
