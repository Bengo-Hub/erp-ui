/**
 * The kinds of email about pay, with the texts each one starts from: the one place that names them. A
 * kind or a text the API knows and this list does not still gets a readable name, and works like the others.
 */

import type { PayEmailKind, PayEmailRef } from './api/pay-emails';

export interface EmailWording {
    subject: string;
    message: string;
}

interface KindText {
    /** The name of the text in the setting. */
    key: string;
    label: string;
    /** The employment types it is for; the first text of a kind is for everybody else. */
    employment?: string[];
}

interface KindInfo {
    label: string;
    /** In a sentence: "1 payslip, 2 vouchers". */
    one: string;
    many: string;
    texts: KindText[];
    /** Belongs to a year, so it is never among the papers of a month. */
    yearly?: true;
}

const KINDS: Record<string, KindInfo> = {
    payslip: {
        label: 'Payslip',
        one: 'payslip',
        many: 'payslips',
        texts: [
            { key: 'regular', label: 'Payslip of permanent and contract staff' },
            { key: 'casual', label: 'Payslip of casual employees', employment: ['casual'] },
            { key: 'intern', label: 'Payslip of interns', employment: ['intern', 'internship', 'attachment'] }
        ]
    },
    final_payslip: { label: 'Final payslip', one: 'final payslip', many: 'final payslips', texts: [{ key: 'final_pay', label: 'Final payslip' }] },
    consultant_voucher: { label: 'Consultant voucher', one: 'consultant voucher', many: 'consultant vouchers', texts: [{ key: 'consultant', label: 'Consultant voucher' }] },
    casual_payment: { label: 'Casual payment', one: 'payment advice', many: 'payment advices', texts: [{ key: 'casual_work', label: 'Casual payment' }] },
    exit_documents: { label: 'Exit documents', one: 'set of exit documents', many: 'sets of exit documents', texts: [{ key: 'exit_papers', label: 'Documents of somebody who left' }] },
    tax_card: { label: 'Tax card (P9)', one: 'P9', many: 'P9s', texts: [{ key: 'tax_card', label: 'Tax card (P9)' }], yearly: true },
    tax_reminder: { label: 'Tax return reminder', one: 'tax return reminder', many: 'tax return reminders', texts: [{ key: 'tax_reminder', label: 'Reminder to file the tax return' }], yearly: true }
};

/** "bonus_letter" reads "Bonus letter". */
export const readable = (code: string) => {
    const words = code.replaceAll('_', ' ').trim();
    return words.charAt(0).toUpperCase() + words.slice(1);
};

const infoOf = (kind: PayEmailKind): KindInfo => {
    const name = readable(kind);
    return KINDS[kind] ?? { label: name, one: name.toLowerCase(), many: name.toLowerCase(), texts: [{ key: kind, label: name }] };
};

export const kindLabel = (kind: PayEmailKind) => infoOf(kind).label;

/** The kinds as a list to choose from. */
export const kindOptions = (kinds: PayEmailKind[]) => kinds.map((value) => ({ value, label: kindLabel(value) }));

/** In the order of the list above, the ones it does not know last. */
export function sortedKinds(kinds: Iterable<PayEmailKind>): PayEmailKind[] {
    const found = new Set(kinds);
    return [...Object.keys(KINDS).filter((k) => found.has(k)), ...[...found].filter((k) => !KINDS[k])];
}

/** Whether a paper belongs to a year, and is never among those of a month. */
export const isYearly = (kind: PayEmailKind) => !!KINDS[kind]?.yearly;

/** What somebody can get for a month. */
export const MONTHLY_KINDS = Object.keys(KINDS).filter((kind) => !isYearly(kind));

/** "9 payslips, 1 consultant voucher" */
export const papersText = (papers: Pick<PayEmailRef, 'kind'>[]) =>
    sortedKinds(papers.map((p) => p.kind))
        .map((kind) => {
            const n = papers.filter((p) => p.kind === kind).length;
            return `${n} ${n === 1 ? infoOf(kind).one : infoOf(kind).many}`;
        })
        .join(', ');

/** The text an email starts from, the same way the API picks it. */
export function textKeyOf(kind: PayEmailKind, employment = ''): string {
    const { texts } = infoOf(kind);
    const type = employment.trim().toLowerCase();
    return (texts.find((t) => t.employment?.includes(type)) ?? texts[0]).key;
}

/** One text of the setting, with an email it is used for. */
export interface EmailTextInfo {
    key: string;
    label: string;
    kind: PayEmailKind;
    employment?: string;
}

const isText = (value: unknown): value is EmailWording => typeof value === 'object' && value !== null && 'subject' in value && 'message' in value;

/** The texts a saved setting holds. An API that knows more or fewer of them than this page decides which are shown. */
export function textsIn(setting: object): EmailTextInfo[] {
    const held = Object.entries(setting)
        .filter(([, value]) => isText(value))
        .map(([key]) => key);
    const known = Object.keys(KINDS).flatMap((kind) => KINDS[kind].texts.map((t): EmailTextInfo => ({ key: t.key, label: t.label, kind, employment: t.employment?.[0] })));
    return [...known.filter((t) => held.includes(t.key)), ...held.filter((key) => !known.some((t) => t.key === key)).map((key) => ({ key, label: readable(key), kind: key }))];
}

/** The kinds a saved setting knows: those with a text in it, and those already chosen. */
export const kindsIn = (setting: { kinds: PayEmailKind[] }) => sortedKinds([...textsIn(setting).map((t) => t.kind), ...setting.kinds]);

/** Words that are filled in for each person. `kinds` are the emails they say something in; left out, all of them. */
const PLACEHOLDERS: { code: string; label: string; kinds?: string[]; notIn?: string[] }[] = [
    { code: '{{first_name}}', label: 'First name' },
    { code: '{{month}}', label: 'Payroll month', notIn: ['tax_card', 'tax_reminder'] },
    { code: '{{company}}', label: 'Company' },
    { code: '{{amount}}', label: 'Amount paid', notIn: ['exit_documents', 'tax_card', 'tax_reminder'] },
    { code: '{{last_day}}', label: 'Last working day', kinds: ['final_payslip', 'exit_documents'] },
    { code: '{{work}}', label: 'Casual work', kinds: ['casual_payment'] },
    { code: '{{year}}', label: 'Tax year', kinds: ['tax_card', 'tax_reminder'] },
    { code: '{{deadline}}', label: 'Last day to file', kinds: ['tax_card', 'tax_reminder'] }
];

export const placeholdersOf = (kind: PayEmailKind) => PLACEHOLDERS.filter((p) => (!p.kinds || p.kinds.includes(kind)) && !p.notIn?.includes(kind));

/** A word about placeholders nobody fills in, such as a misspelt one, or nothing. They would stay in the email as they are. */
export function placeholderHint({ subject, message }: EmailWording): string | null {
    const unknown = [...new Set(`${subject} ${message}`.match(/\{\{[^{}]*\}\}/g) ?? [])].filter((code) => !PLACEHOLDERS.some((p) => p.code === code));
    return unknown.length ? `${unknown.join(' and ')} may stay in the email as it is written here. Check it in the preview, or choose one from the list.` : null;
}
