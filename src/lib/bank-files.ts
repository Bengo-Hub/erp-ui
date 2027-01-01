/** The parts of the bank payment files page that need no screen. */

import type { BankFileColumn, BankFileLeftOut, BankFilePayer, BankFileSource, BankFileTemplate, PayingAccount } from './api/bank-files';

export const BANK_FILE_SOURCES: { value: BankFileSource; label: string; page: string }[] = [
    { value: 'payroll', label: 'Salaries', page: '/payroll/process' },
    { value: 'casual', label: 'Casual work', page: '/payroll/casual-labor?tab=payments' },
    { value: 'vouchers', label: 'Consultants', page: '/payroll/consultants?tab=vouchers' },
    { value: 'advances', label: 'Advances', page: '/payroll/advances' }
];

export const isBankFileSource = (value: string | null): value is BankFileSource => BANK_FILE_SOURCES.some((s) => s.value === value);

/** The address of the page with a choice filled in, from a payroll run or a list of payments. */
export const bankFilePath = (orgSlug: string, source: BankFileSource, month?: string) => `/${orgSlug}/payroll/bank-files?source=${source}${month ? `&month=${month.slice(0, 7)}` : ''}`;

/** Where to fix what keeps somebody out of the file. Nothing for those who are left out on purpose. */
export function fixFor(orgSlug: string, source: BankFileSource, month: string, left: Pick<BankFileLeftOut, 'code' | 'employee_id'>): { label: string; href: string } | null {
    const staff = left.employee_id ? `/${orgSlug}/hrm/employees/${left.employee_id}` : '';
    switch (left.code) {
        case 'no_account':
        case 'no_branch_code':
            return staff ? { label: 'Bank account', href: `${staff}?tab=bank` } : null;
        case 'no_phone':
        case 'other_way':
            return staff ? { label: 'Pay details', href: `${staff}?tab=salary` } : null;
        case 'not_approved':
        case 'no_payee': {
            const page = BANK_FILE_SOURCES.find((s) => s.value === source)!.page;
            return { label: left.code === 'no_payee' ? 'Open' : 'Approve', href: `/${orgSlug}${page}${source === 'payroll' ? `?month=${month}` : ''}` };
        }
        default:
            return null;
    }
}

/** The account to start with: the one used last time, or the only one there is. */
export function startPayer(accounts: PayingAccount[], saved: BankFilePayer | undefined): BankFilePayer {
    if (saved && (!saved.account_id || accounts.some((a) => a.id === saved.account_id))) return saved;
    return accounts.length === 1 ? { account_id: accounts[0].id } : {};
}

/** What was typed about the paying account and Treasury does not have yet, once it is complete. */
export function unsavedPayer(accounts: PayingAccount[], payer: BankFilePayer): BankFilePayer | null {
    if (!/^\d{5}$/.test(payer.sort_code ?? '')) return null;
    const chosen = accounts.find((a) => a.id === payer.account_id);
    if (chosen) return chosen.sort_code ? null : { account_id: chosen.id, sort_code: payer.sort_code };
    return payer.name && payer.bank && payer.account ? payer : null;
}

/** The settings that go with a kind of file. */
export const withFormat = (format: BankFileTemplate['format']): Partial<BankFileTemplate> => ({ format, extension: { text: 'txt', csv: 'csv', excel: 'xlsx' }[format] });

/** The columns with one of them a place up (-1) or down (1). */
export function moveColumn(columns: BankFileColumn[], from: number, by: 1 | -1): BankFileColumn[] {
    const to = from + by;
    if (to < 0 || to >= columns.length) return columns;
    const out = [...columns];
    [out[from], out[to]] = [out[to], out[from]];
    return out;
}

/** Where a shorter value would pay somebody else, so the API refuses a length. */
const WHOLE = ['account', 'from_account', 'sort_code', 'from_sort_code', 'bank_code', 'branch_code', 'amount'];

/** Which formats make sense for what a column shows. */
export const columnOptions = (field: string) => ({
    letters: !['amount', 'payment_date', 'account', 'from_account', 'line_number', 'empty'].includes(field),
    digits: ['account', 'from_account', 'id_number', 'staff_number', 'reference'].includes(field),
    amount: field === 'amount',
    date: field === 'payment_date',
    phone: field === 'account',
    length: !WHOLE.includes(field) && !['payment_date', 'line_number', 'empty'].includes(field)
});

/** A column that shows something else: the heading stays, a format that no longer fits goes. */
export function withField(column: BankFileColumn, field: string): BankFileColumn {
    const can = columnOptions(field);
    return {
        header: column.header,
        field,
        text: field === 'text' ? column.text : undefined,
        required: field === 'empty' ? undefined : column.required,
        upper: can.letters ? column.upper : undefined,
        digits_only: can.digits ? column.digits_only : undefined,
        whole_amount: can.amount ? column.whole_amount : undefined,
        date: can.date ? column.date : undefined,
        phone: can.phone ? column.phone : undefined,
        max_length: can.length ? column.max_length : undefined
    };
}

/** How many lines at the top of the file are not payments. */
export const headLines = (t: Pick<BankFileTemplate, 'title_row' | 'header_row'>) => Number(t.title_row) + Number(t.header_row);

export const showsField = (t: BankFileTemplate, field: string) => t.columns.some((c) => c.field === field);

/** The file as a person calls it. */
export const formatName = (t: Pick<BankFileTemplate, 'format' | 'extension'>) => `${{ text: 'Text', csv: 'CSV', excel: 'Excel' }[t.format]} file (.${t.extension})`;
