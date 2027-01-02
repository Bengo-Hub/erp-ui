/**
 * Settings every organisation inherits from the platform (erp-api inherited settings). An
 * organisation stores only what it changes; a reset goes back to the platform's values.
 * `scope: "platform"` edits the platform's own values (platform owners only).
 */

import { apiClient } from '@/lib/api/client';
import { type InheritedRecord, type SettingScope } from '@/lib/api/doc-templates';

export type { InheritedRecord, SettingScope };

const at = (path: string, scope: SettingScope) => (scope === 'platform' ? `${path}?scope=platform` : path);

export const inheritedApi = {
    get: <T>(path: string, scope: SettingScope) => apiClient.get<InheritedRecord<T>>(at(path, scope)),
    save: <T>(path: string, scope: SettingScope, patch: Partial<T>) => apiClient.put<InheritedRecord<T>>(at(path, scope), patch),
    reset: <T>(path: string, scope: SettingScope) => apiClient.delete<InheritedRecord<T>>(at(path, scope))
};

/** One point of the joiners or leavers checklist. */
export interface ChecklistItem {
    area: string;
    title: string;
    /** Kinds of exit the point is for; none means every exit. */
    kinds?: string[];
}

export interface OnboardingChecklist {
    items: ChecklistItem[];
}

export interface ExitChecklist {
    items: ChecklistItem[];
    questions: string[];
}

export interface GrievanceSettings {
    categories: string[];
    answer_days: number;
}

/** Decimal rates come as text ("1.75"). */
export interface FinalPayRates {
    working_days_per_month: string;
    leave_days_per_month: string;
    notice_days: number;
    severance_days_per_year: string;
    service_days_per_year: string;
}

/** What somebody who joins during the year gets of annual leave. */
export interface LeaveDaysRules {
    first_year: 'by_month' | 'full';
}

export const INHERITED_PATHS = {
    onboarding: '/hrm/checklists/onboarding',
    exit: '/hrm/checklists/exit',
    grievances: '/hrm/grievances/settings',
    finalPay: '/hrm/payroll-settings/final-pay',
    attendance: '/hrm/attendance/settings/policy',
    leaveDays: '/hrm/leave/settings/days'
} as const;
