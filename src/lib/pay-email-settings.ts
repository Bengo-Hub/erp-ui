/** How a company sends the emails about pay and what they say (an inherited setting, see lib/api/inherited). */

import type { PayEmailKind } from './api/pay-emails';
import { type EmailWording, textsIn } from './pay-email-kinds.ts';

export const PAY_EMAILS_PATH = '/hrm/payroll-settings/pay-emails';

export interface PayEmailSettings {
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
    /** The texts, by name. `textsIn` lists them, `textOf` reads one. */
    [text: string]: unknown;
}

export const textOf = (setting: PayEmailSettings, key: string) => setting[key] as EmailWording;

export const MAX_SUBJECT = 200;
export const MAX_MESSAGE = 5000;
export const MAX_DELAY = 7 * 24 * 60;

/** What is wrong with a text, or nothing. An empty text is only fine where the company's own wording takes its place. */
export function textProblem({ subject, message }: EmailWording, mayBeEmpty = false): string | null {
    if (!mayBeEmpty && (!subject.trim() || !message.trim())) return 'Every email needs a subject and a message.';
    if (subject.length > MAX_SUBJECT || /[\r\n]/.test(subject)) return `The subject is one line of at most ${MAX_SUBJECT} characters.`;
    return message.length > MAX_MESSAGE ? `The message can have ${MAX_MESSAGE.toLocaleString('en-GB')} characters.` : null;
}

/** What keeps the setting from being saved, or nothing. */
export function settingsProblem(draft: PayEmailSettings): string | null {
    if (!(draft.delay_minutes >= 0 && draft.delay_minutes <= MAX_DELAY)) return 'The wait after the approval can be up to 7 days.';
    for (const { key, label } of textsIn(draft)) {
        const problem = textProblem(textOf(draft, key));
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

/** A wait in the unit somebody chose, or in the largest one that needs no part of it: 120 minutes are 2 hours, 90 stay 90 minutes. */
export function splitDelay(minutes: number, chosen?: DelayUnit | null): { amount: number; unit: DelayUnit } {
    const unit = chosen ?? (minutes > 0 ? DELAY_UNITS.findLast((u) => minutes % u.minutes === 0)! : DELAY_UNITS[0]).value;
    return { amount: Number((minutes / unitOf(unit)).toFixed(2)), unit };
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
