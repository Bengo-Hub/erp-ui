/** The parts of the bank payment files page that need no screen. */

import type { BankFileLeftOut, BankFilePayer, BankFileSource, BankFileTemplate, PayingAccount } from './api/bank-files';

export const BANK_FILE_SOURCES: { value: BankFileSource; label: string; page: string }[] = [
    { value: 'payroll', label: 'Salaries', page: '/payroll/process' },
    { value: 'casual', label: 'Casual work', page: '/payroll/casual-labor' },
    { value: 'vouchers', label: 'Consultants', page: '/payroll/consultants' },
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

/** How many lines at the top of the file are not payments. */
export const headLines = (t: Pick<BankFileTemplate, 'title_row' | 'header_row'>) => Number(t.title_row) + Number(t.header_row);

export const showsField = (t: BankFileTemplate, field: string) => t.columns.some((c) => c.field === field);

/** The file as a person calls it. */
export const formatName = (t: Pick<BankFileTemplate, 'format' | 'extension'>) => `${{ text: 'Text', csv: 'CSV', excel: 'Excel' }[t.format]} file (.${t.extension})`;
