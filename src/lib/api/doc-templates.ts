/**
 * Inherited document settings (erp-api /business/officer-pay, /business/document-sharing,
 * /business/document-templates) and document share links (/hrm/shares).
 *
 * Every setting is a platform default inherited by each organisation; an organisation stores
 * only what it customises and Reset drops its change. `scope: "platform"` edits the platform
 * default itself (platform owners only).
 */

import { apiClient, resolveApiBaseUrl } from '@/lib/api/client';

export type SettingScope = 'tenant' | 'platform';
export type FieldSource = 'platform' | 'tenant';

/** A single-record inherited setting with the source of each field. */
export interface InheritedRecord<T> {
    value: T;
    sources: Record<string, FieldSource>;
    customised: boolean;
}

export interface OfficerPay {
    salary_enabled: boolean;
    dividends_enabled: boolean;
    bonuses_enabled: boolean;
    dividend_timing: 'financial_year_end' | 'interim_and_final';
    reserve_months: number;
    bonus_rule: 'board_discretion';
    salary_note?: string;
}

export interface SharingSettings {
    default_expiry_days: number;
}

export type TemplateSource = 'tenant' | 'platform' | 'built_in';

export interface DocumentTemplate {
    key: string;
    title: string;
    body_html: string;
    source: TemplateSource;
    customised: boolean;
    updated_by?: string;
    updated_at?: string;
    employment_type?: string;
}

export interface TemplateList {
    templates: DocumentTemplate[];
    placeholders: string[];
}

export type ShareTargetType = 'contract' | 'employee_document' | 'document_template';
export type ShareFormat = 'html' | 'pdf' | 'docx';

export interface DocumentShare {
    id: string;
    target_type: ShareTargetType;
    target_id: string;
    employee_id?: string;
    params?: Record<string, string>;
    allowed_formats?: string[];
    expires_at?: string | null;
    revoked_at?: string | null;
    access_count: number;
    last_accessed_at?: string | null;
    created_at: string;
    active: boolean;
    /** Only on the create response: the raw token and its public path. */
    token?: string;
    path?: string;
}

export interface CreateShareInput {
    target_type: ShareTargetType;
    target_id: string;
    employee_id?: string;
    params?: Record<string, string>;
    formats?: ShareFormat[];
    expires_in_days?: number;
    no_expiry?: boolean;
}

const BIZ = '/business';
const q = (scope: SettingScope) => (scope === 'platform' ? '?scope=platform' : '');
const enc = (key: string) => encodeURIComponent(key);

/** The full public URL of a share path such as /api/v1/public/docs/{token}. */
export function publicShareUrl(path: string): string {
    return `${resolveApiBaseUrl().replace(/\/$/, '')}${path}`;
}

export const docTemplatesApi = {
    getOfficerPay: (scope: SettingScope) => apiClient.get<InheritedRecord<OfficerPay>>(`${BIZ}/officer-pay${q(scope)}`),
    saveOfficerPay: (scope: SettingScope, patch: Partial<OfficerPay>) => apiClient.put<InheritedRecord<OfficerPay>>(`${BIZ}/officer-pay${q(scope)}`, patch),
    resetOfficerPay: (scope: SettingScope) => apiClient.delete<InheritedRecord<OfficerPay>>(`${BIZ}/officer-pay${q(scope)}`),

    getSharing: (scope: SettingScope) => apiClient.get<InheritedRecord<SharingSettings>>(`${BIZ}/document-sharing${q(scope)}`),
    saveSharing: (scope: SettingScope, patch: Partial<SharingSettings>) => apiClient.put<InheritedRecord<SharingSettings>>(`${BIZ}/document-sharing${q(scope)}`, patch),
    resetSharing: (scope: SettingScope) => apiClient.delete<InheritedRecord<SharingSettings>>(`${BIZ}/document-sharing${q(scope)}`),

    listTemplates: (scope: SettingScope) => apiClient.get<TemplateList>(`${BIZ}/document-templates${q(scope)}`),
    saveTemplate: (scope: SettingScope, key: string, data: { title: string; body_html: string }) => apiClient.put<DocumentTemplate>(`${BIZ}/document-templates/${enc(key)}${q(scope)}`, data),
    resetTemplate: (scope: SettingScope, key: string) => apiClient.delete<DocumentTemplate>(`${BIZ}/document-templates/${enc(key)}${q(scope)}`),
    previewTemplate: (key: string, employeeId?: string) => apiClient.get<{ key: string; title: string; html: string }>(`${BIZ}/document-templates/${enc(key)}/preview`, employeeId ? { employee_id: employeeId } : undefined),
    downloadTemplate: (key: string, format: 'pdf' | 'docx', employeeId?: string) =>
        apiClient.getBlob(`${BIZ}/document-templates/${enc(key)}/preview`, `${key.replace(/[^a-z0-9]+/gi, '-')}.${format}`, {
            format,
            ...(employeeId ? { employee_id: employeeId } : {})
        }),

    listShares: (targetType: ShareTargetType, targetId: string) => apiClient.get<{ shares: DocumentShare[] }>(`/hrm/shares`, { target_type: targetType, target_id: targetId }),
    createShare: (input: CreateShareInput) => apiClient.post<DocumentShare>(`/hrm/shares`, input),
    revokeShare: (id: string) => apiClient.delete<DocumentShare>(`/hrm/shares/${id}`)
};
