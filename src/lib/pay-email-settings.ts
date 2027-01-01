/** How a company sends the emails about pay and what they say (an inherited setting, see lib/api/inherited). */

import type { PayEmailKind } from './api/pay-emails';

export const PAY_EMAILS_PATH = '/hrm/payroll-settings/pay-emails';

export interface EmailWording {
    subject: string;
    message: string;
}

export type WordingKey = 'regular' | 'casual' | 'intern' | 'final_pay' | 'consultant' | 'casual_work' | 'exit_papers';

export interface PayEmailSettings extends Record<WordingKey, EmailWording> {
    /** Sends them without anybody pressing send, `delay_minutes` after the approval. */
    automatic: boolean;
    delay_minutes: number;
    /** The papers that go out by themselves. */
    kinds: PayEmailKind[];
    /** Finance approves the payout: what waits goes at once. */
    on_finance_approval: boolean;
    show_amount: boolean;
    /** Empty signs as the HR team of the company. */
    sign_name: string;
    sign_role: string;
}

/** Every wording with the email it is for. `employment` picks one of the three payslip texts. */
export const WORDINGS: { key: WordingKey; label: string; kind: PayEmailKind; employment?: string }[] = [
    { key: 'regular', label: 'Payslip of permanent and contract staff', kind: 'payslip', employment: 'permanent' },
    { key: 'casual', label: 'Payslip of casual employees', kind: 'payslip', employment: 'casual' },
    { key: 'intern', label: 'Payslip of interns', kind: 'payslip', employment: 'intern' },
    { key: 'final_pay', label: 'Final payslip', kind: 'final_payslip' },
    { key: 'consultant', label: 'Consultant voucher', kind: 'consultant_voucher' },
    { key: 'casual_work', label: 'Casual payment', kind: 'casual_payment' },
    { key: 'exit_papers', label: 'Documents of somebody who left', kind: 'exit_documents' }
];

/** The wording an email starts from, the same way the API picks it. */
export function wordingFor(kind: PayEmailKind, employment = ''): WordingKey {
    if (kind !== 'payslip') return WORDINGS.find((w) => w.kind === kind)!.key;
    const type = employment.trim().toLowerCase();
    if (type === 'casual') return 'casual';
    return ['intern', 'internship', 'attachment'].includes(type) ? 'intern' : 'regular';
}

/** Words that are filled in for each person. */
export const PLACEHOLDERS = [
    { code: '{{first_name}}', label: 'First name' },
    { code: '{{month}}', label: 'Payroll month' },
    { code: '{{company}}', label: 'Company' },
    { code: '{{amount}}', label: 'Amount paid' },
    { code: '{{last_day}}', label: 'Last working day' },
    { code: '{{work}}', label: 'Casual work' }
];

export const MAX_SUBJECT = 200;
export const MAX_MESSAGE = 5000;
export const MAX_DELAY = 7 * 24 * 60;

/** Placeholders in a text that nobody fills in, such as a misspelt one. */
export const unknownPlaceholders = (text: string) => [...new Set(text.match(/\{\{[^{}]*\}\}/g) ?? [])].filter((code) => !PLACEHOLDERS.some((p) => p.code === code));

/** What is wrong with a text, or nothing. An empty text is only fine where the company's own wording takes its place. */
export function textProblem({ subject, message }: EmailWording, mayBeEmpty = false): string | null {
    if (!mayBeEmpty && (!subject.trim() || !message.trim())) return 'Every email needs a subject and a message.';
    if (subject.length > MAX_SUBJECT || /[\r\n]/.test(subject)) return `The subject is one line of at most ${MAX_SUBJECT} characters.`;
    if (message.length > MAX_MESSAGE) return `The message can have ${MAX_MESSAGE.toLocaleString('en-GB')} characters.`;
    const unknown = unknownPlaceholders(`${subject} ${message}`);
    return unknown.length ? `Nothing takes the place of ${unknown.join(' and ')}. Choose one from the list.` : null;
}

/** What keeps the setting from being saved, or nothing. */
export function settingsProblem(draft: PayEmailSettings): string | null {
    if (!(draft.delay_minutes >= 0 && draft.delay_minutes <= MAX_DELAY)) return 'The wait after the approval can be up to 7 days.';
    for (const { key, label } of WORDINGS) {
        const problem = textProblem(draft[key]);
        if (problem) return `${label}: ${problem}`;
    }
    return null;
}

export type DelayUnit = 'minutes' | 'hours' | 'days';

export const DELAY_UNITS: { value: DelayUnit; label: string; minutes: number }[] = [
    { value: 'minutes', label: 'minutes', minutes: 1 },
    { value: 'hours', label: 'hours', minutes: 60 },
    { value: 'days', label: 'days', minutes: 24 * 60 }
];

const unitOf = (unit: DelayUnit) => DELAY_UNITS.find((u) => u.value === unit)!.minutes;

/** A wait in the largest unit that needs no part of one: 120 minutes are 2 hours, 90 stay 90 minutes. */
export function splitDelay(minutes: number): { amount: number; unit: DelayUnit } {
    const unit = minutes > 0 ? DELAY_UNITS.findLast((u) => minutes % u.minutes === 0)! : DELAY_UNITS[0];
    return { amount: minutes / unit.minutes, unit: unit.value };
}

export const joinDelay = (amount: number, unit: DelayUnit) => Math.round((amount || 0) * unitOf(unit));

/** "at once", "45 minutes", "1 hour 30 minutes", "2 days". */
export function delayText(minutes: number): string {
    let left = Math.round(minutes);
    if (left <= 0) return 'at once';
    const parts: string[] = [];
    for (const unit of [...DELAY_UNITS].reverse()) {
        const n = Math.floor(left / unit.minutes);
        left -= n * unit.minutes;
        if (n) parts.push(`${n} ${n === 1 ? unit.label.slice(0, -1) : unit.label}`);
    }
    return parts.join(' ');
}
