/** Payment files a company uploads to its bank (erp-api `/hrm/bank-files`). */

import { apiClient } from '@/lib/api/client';
import { type InheritedRecord, type SettingScope } from '@/lib/api/doc-templates';

export type BankFileSource = 'payroll' | 'casual' | 'vouchers' | 'advances';
export type BankFileKind = 'both' | 'bank' | 'mobile';

export interface BankFileColumn {
    header: string;
    /** A data field, "text" for a fixed text or "empty". */
    field: string;
    text?: string;
    required?: boolean;
    upper?: boolean;
    digits_only?: boolean;
    whole_amount?: boolean;
    date?: string;
    phone?: string;
    max_length?: number;
}

export interface BankFileTemplate {
    name: string;
    bank: string;
    format: 'text' | 'csv' | 'excel';
    separator: 'comma' | 'semicolon' | 'pipe';
    line_ending: 'crlf' | 'lf';
    extension: string;
    title_row: boolean;
    title: string;
    header_row: boolean;
    pays: BankFileKind;
    mobile_name: string;
    mobile_branch: string;
    mobile_code: string;
    columns: BankFileColumn[];
    note: string;
}

export interface BankFileTemplateItem extends InheritedRecord<BankFileTemplate> {
    key: string;
    /** False for a template the company added: a reset deletes it. */
    inherited: boolean;
}

export interface BankFileField {
    key: string;
    label: string;
    group: string;
}

export interface BankFileTemplates {
    templates: BankFileTemplateItem[];
    fields: BankFileField[];
    date_formats: string[];
    phone_formats: string[];
}

export interface BankFilePayer {
    account_id?: string;
    /** Name, bank and number of an account that is not in Treasury. */
    name?: string;
    bank?: string;
    account?: string;
    sort_code?: string;
}

export interface PayingAccount {
    id: string;
    name: string;
    bank: string;
    account: string;
    sort_code: string;
}

export interface PayingAccounts {
    accounts: PayingAccount[];
    /** The account last used with each template. */
    saved: Record<string, BankFilePayer> | null;
}

export interface BankFileRequest {
    source: BankFileSource;
    month: string;
    template: string;
    kind: '' | 'bank' | 'mobile';
    payer: BankFilePayer;
    date?: string;
    merge: boolean;
    again: boolean;
}

/** Who to pay, as in every payroll list. */
export interface BankFilePeople {
    outlet_id?: string;
    department_id?: string;
    employment_type?: string;
}

export interface BankFileLeftOut {
    code: string;
    text: string;
    employee_id?: string;
    name: string;
    staff_number: string;
    amount: string;
    currency: string;
    /** When an earlier file with this payment was downloaded. */
    at?: string;
}

export interface BankFilePreview {
    rows: string[][];
    payments: number;
    total: string;
    file_total: string;
    currency: string;
    left_out: BankFileLeftOut[];
    left_total: string;
    due_total: string;
    warnings: string[];
    payer_blanks: string[];
}

const BASE = '/hrm/bank-files';

const withPeople = (path: string, people: BankFilePeople) => {
    const query = new URLSearchParams(Object.entries(people).filter(([, v]) => v) as [string, string][]).toString();
    return query ? `${path}?${query}` : path;
};

/** One template is an inherited setting: read, save and reset it with `useInheritedSetting`. */
export const templatePath = (key: string) => `${BASE}/templates/${key}`;

const inScope = (path: string, scope: SettingScope) => (scope === 'platform' ? `${path}?scope=platform` : path);

export const bankFilesApi = {
    templates: (scope: SettingScope) => apiClient.get<BankFileTemplates>(inScope(`${BASE}/templates`, scope)),
    /** `from` is the template to copy; without it the new one starts blank. */
    addTemplate: (scope: SettingScope, data: { name: string; from: string }) => apiClient.post<BankFileTemplateItem>(inScope(`${BASE}/templates`, scope), data),
    deleteTemplate: (scope: SettingScope, key: string) => apiClient.delete<unknown>(inScope(templatePath(key), scope)),
    /** Two made-up people in a template that is being edited. */
    sample: (template: BankFileTemplate) => apiClient.post<{ rows: string[][] }>(`${BASE}/sample`, template),
    accounts: () => apiClient.get<PayingAccounts>(`${BASE}/accounts`),
    /** Saves what was typed about the paying account in Treasury. */
    saveAccount: (payer: BankFilePayer) => apiClient.put<PayingAccount>(`${BASE}/accounts`, payer),
    preview: (request: BankFileRequest, people: BankFilePeople) => apiClient.post<BankFilePreview>(withPeople(`${BASE}/preview`, people), request),
    /** `total` is the one of the preview: the API refuses when the payments changed since. */
    download: (request: BankFileRequest, people: BankFilePeople, total: string) =>
        apiClient.postBlob(withPeople(`${BASE}/download`, people), 'bank-file.txt', { ...request, total })
};
