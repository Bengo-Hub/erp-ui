/** erp-api leave endpoints: requests, balances, entitlements, categories (types), logs. */

import { apiClient } from '@/lib/api/client';
import { type ListParams, type Paginated } from '@/lib/api/drf';

const LEAVE = '/hrm/leave';

export interface LeaveRequest {
    id: number | string;
    employee?: number | string;
    employee_name?: string;
    leave_category?: number | string;
    leave_category_name?: string;
    category_name?: string;
    start_date?: string;
    end_date?: string;
    days?: string | number;
    number_of_days?: string | number;
    reason?: string;
    status?: string;
    rejection_reason?: string;
    /** erp-api ids, used when a pending request is edited. */
    employee_id?: string;
    category_id?: string;
    /** The leave starts at midday on the start date (the afternoon off). Always sent. */
    start_half_day?: boolean;
    /** The leave ends at midday on the end date (the morning off). Always sent. */
    end_half_day?: boolean;
    approved_by?: number | string;
    created_at?: string;
    [key: string]: unknown;
}

export interface LeaveCategory {
    id: number | string;
    name?: string;
    description?: string;
    max_days?: string | number;
    days_allowed?: string | number;
    // erp-api field names (the canonical source).
    default_annual_days?: string | number;
    allow_carryover?: boolean;
    /** 0 is no limit. */
    max_carryover_days?: string | number;
    is_paid?: boolean;
    /** Always sent by erp-api; a switched-off type takes no new requests. */
    is_active?: boolean;
    carry_forward?: boolean;
    count_mode?: LeaveCountMode;
    balance_rule?: LeaveBalanceRule;
    /** A platform type every organisation inherits. Its values can be changed for this
     *  organisation (a customisation, which revert drops); its name stays the platform's. */
    inherited?: boolean;
    /** An inherited type this organisation changed. */
    customised?: boolean;
    [key: string]: unknown;
}

export interface LeaveBalance {
    id: number | string;
    employee?: number;
    employee_name?: string;
    leave_category?: number;
    leave_category_name?: string;
    leave_type_name?: string;
    category_name?: string;
    year?: number | string;
    entitled?: string | number;
    total_days?: string | number;
    used?: string | number;
    used_days?: string | number;
    remaining?: string | number;
    balance?: string | number;
    [key: string]: unknown;
}

export interface LeaveEntitlement {
    id: number | string;
    employee?: number | string;
    employee_name?: string;
    leave_category?: number | string;
    leave_category_name?: string;
    days?: string | number;
    year?: number | string;
    [key: string]: unknown;
}

/** How a leave type's days are counted. */
export type LeaveCountMode = 'working_days' | 'calendar_days';

/** Whether a leave type refuses requests beyond the remaining balance. */
export type LeaveBalanceRule = 'refuse' | 'allow';

/** What filing these dates would count (GET /requests/preview). */
export interface LeavePreview {
    days: string;
    count_mode: LeaveCountMode;
    /** Dates that do not count as a full day. */
    skipped: { date: string; reason: 'public_holiday' | 'day_off' | 'half_day'; name?: string; counted: string }[];
    balance_year: number;
    /** Null when the person has no balance for this type in that year. */
    remaining_balance: string | null;
    /** Days already in the person's pending requests of this type and year. */
    pending_days: string;
    /** Remaining less pending; null without a balance. */
    available_balance: string | null;
    /** True when filing would be refused for the balance. */
    refused: boolean;
    /** Why it would be refused, or the warning when the type allows it. */
    balance_message?: string;
}

export interface LeavePreviewParams {
    /** Empty for the signed-in person. */
    employee_id?: string;
    category_id: string;
    start_date: string;
    end_date: string;
    start_half_day?: boolean;
    end_half_day?: boolean;
    /** The pending request being edited: its own days are not counted as pending. */
    request_id?: string;
}

/** Maps the UI request form fields onto erp-api's CreateRequest (and edit) body. The server counts
 *  the days; no employee means the signed-in person. */
function toRequestPayload(data: Partial<LeaveRequest>): Record<string, unknown> {
    return {
        employee_id: data.employee,
        category_id: data.leave_category,
        start_date: data.start_date,
        end_date: data.end_date,
        start_half_day: Boolean(data.start_half_day),
        end_half_day: Boolean(data.end_half_day),
        reason: data.reason
    };
}

/** Maps the UI entitlement form fields onto erp-api's UpsertEntitlement body. */
function toEntitlementPayload(data: Partial<LeaveEntitlement>): Record<string, unknown> {
    return {
        employee_id: data.employee,
        category_id: data.leave_category,
        year: data.year != null ? Number(data.year) : undefined,
        days_entitled: data.days
    };
}

export interface LeaveLog {
    id: number | string;
    employee?: number;
    employee_name?: string;
    action?: string;
    description?: string;
    created_at?: string;
    [key: string]: unknown;
}

/** A public holiday on the tenant's calendar (erp-api PublicHoliday). Attendance skips it for
 *  automatic absence and pays holiday rates on it, and project capacity takes it off. A national
 *  holiday applies to everyone; a county holiday only to staff whose HR region is that county. */
export interface PublicHoliday {
    id: string;
    name: string;
    /** RFC 3339; the date part is the holiday. */
    date: string;
    is_national?: boolean;
    county?: string | null;
    /** A national holiday of the platform calendar every organisation inherits; it can be
     *  switched off for this organisation, not edited or deleted. */
    inherited?: boolean;
    /** Whether the holiday applies to this organisation (false: switched off). */
    active?: boolean;
    /** The calendar rule of a platform holiday (labour_day, ...); empty for one added by hand. */
    key?: string;
    /** Switched off for every year by its rule, not only for this date. */
    off_every_year?: boolean;
    [key: string]: unknown;
}

export const leaveApi = {
    // Public holidays: the organisation's own plus the platform's national calendar it inherits.
    holidays: {
        list: (params?: ListParams, signal?: AbortSignal) => apiClient.get<Paginated<PublicHoliday> | PublicHoliday[]>(`${LEAVE}/holidays/`, params, { signal }),
        create: (data: Partial<PublicHoliday>) => apiClient.post<PublicHoliday>(`${LEAVE}/holidays/`, data),
        update: (id: number | string, data: Partial<PublicHoliday>) => apiClient.put<PublicHoliday>(`${LEAVE}/holidays/${id}/`, data),
        remove: (id: number | string) => apiClient.delete<void>(`${LEAVE}/holidays/${id}/`),
        setActive: (id: number | string, active: boolean, everyYear = false) =>
            apiClient.put<PublicHoliday>(`${LEAVE}/holidays/${id}/active`, { active, every_year: everyYear })
    },
    // The platform's national calendar itself (platform owner only; the API answers anyone else
    // with their own organisation's list).
    platformHolidays: {
        list: (params?: ListParams, signal?: AbortSignal) => apiClient.get<Paginated<PublicHoliday> | PublicHoliday[]>(`${LEAVE}/holidays/`, { ...params, scope: 'platform' }, { signal }),
        create: (data: Partial<PublicHoliday>) => apiClient.post<PublicHoliday>(`${LEAVE}/holidays/?scope=platform`, data),
        update: (id: number | string, data: Partial<PublicHoliday>) => apiClient.put<PublicHoliday>(`${LEAVE}/holidays/${id}/?scope=platform`, data),
        remove: (id: number | string) => apiClient.delete<void>(`${LEAVE}/holidays/${id}/?scope=platform`)
    },

    // Requests
    listRequests: (params?: ListParams, signal?: AbortSignal) => apiClient.get<Paginated<LeaveRequest> | LeaveRequest[]>(`${LEAVE}/requests/`, params, { signal }),
    previewRequest: (params: LeavePreviewParams, signal?: AbortSignal) => apiClient.get<LeavePreview>(`${LEAVE}/requests/preview`, { ...params }, { signal }),
    getRequest: (id: number | string) => apiClient.get<LeaveRequest>(`${LEAVE}/requests/${id}/`),
    createRequest: (data: Partial<LeaveRequest>) => apiClient.post<LeaveRequest>(`${LEAVE}/requests/`, toRequestPayload(data)),
    // erp-api has no PUT/DELETE on a leave request; use cancel for withdrawal.
    updateRequest: (id: number | string, data: Partial<LeaveRequest>) => apiClient.put<LeaveRequest>(`${LEAVE}/requests/${id}/`, toRequestPayload(data)),
    deleteRequest: (id: number | string) => apiClient.post<void>(`${LEAVE}/requests/${id}/cancel/`, {}),
    cancelRequest: (id: number | string) => apiClient.post<LeaveRequest>(`${LEAVE}/requests/${id}/cancel/`, {}),
    approveRequest: (id: number | string) => apiClient.post<LeaveRequest>(`${LEAVE}/requests/${id}/approve/`, {}),
    // erp-api reject handler reads {reason}.
    rejectRequest: (id: number | string, reason: string) => apiClient.post<LeaveRequest>(`${LEAVE}/requests/${id}/reject/`, { reason }),

    // Categories (leave types)
    listCategories: (params?: ListParams) => apiClient.get<Paginated<LeaveCategory> | LeaveCategory[]>(`${LEAVE}/categories/`, params),
    createCategory: (data: Partial<LeaveCategory>) => apiClient.post<LeaveCategory>(`${LEAVE}/categories/`, data),
    updateCategory: (id: number | string, data: Partial<LeaveCategory>) => apiClient.put<LeaveCategory>(`${LEAVE}/categories/${id}/`, data),
    // Separate from the edit: it also works on a platform leave type the tenant inherits.
    setCountMode: (id: number | string, count_mode: LeaveCountMode) => apiClient.put<LeaveCategory>(`${LEAVE}/categories/${id}/count-mode`, { count_mode }),
    setBalanceRule: (id: number | string, balance_rule: LeaveBalanceRule) => apiClient.put<LeaveCategory>(`${LEAVE}/categories/${id}/balance-rule`, { balance_rule }),
    deleteCategory: (id: number | string) => apiClient.delete<void>(`${LEAVE}/categories/${id}/`),
    // Drops this organisation's changes to an inherited leave type.
    revertCategory: (id: number | string) => apiClient.delete<LeaveCategory>(`${LEAVE}/categories/${id}/customisation`),

    // Balances
    listBalances: (params?: ListParams, signal?: AbortSignal) => apiClient.get<Paginated<LeaveBalance> | LeaveBalance[]>(`${LEAVE}/balances/`, params, { signal }),
    createBalance: (data: Partial<LeaveBalance>) => apiClient.post<LeaveBalance>(`${LEAVE}/balances/`, data),
    updateBalance: (id: number | string, data: Partial<LeaveBalance>) => apiClient.put<LeaveBalance>(`${LEAVE}/balances/${id}/`, data),
    deleteBalance: (id: number | string) => apiClient.delete<void>(`${LEAVE}/balances/${id}/`),

    // Entitlements
    listEntitlements: (params?: ListParams) => apiClient.get<Paginated<LeaveEntitlement> | LeaveEntitlement[]>(`${LEAVE}/entitlements/`, params),
    // erp-api exposes a single upsert (POST) keyed on employee+category+year;
    // both create and "update" route through it.
    createEntitlement: (data: Partial<LeaveEntitlement>) => apiClient.post<LeaveEntitlement>(`${LEAVE}/entitlements/`, toEntitlementPayload(data)),
    updateEntitlement: (_id: number | string, data: Partial<LeaveEntitlement>) => apiClient.post<LeaveEntitlement>(`${LEAVE}/entitlements/`, toEntitlementPayload(data)),
    deleteEntitlement: (id: number | string) => apiClient.delete<void>(`${LEAVE}/entitlements/${id}/`),

    // Accrual: erp-api recomputes balances from entitlements + approved leave.
    accrue: (data?: { year?: number }) => apiClient.post<void>(`${LEAVE}/accrue/`, data ?? {}),

    // Logs: no erp-api endpoint yet (gap) — returns empty until one lands.
    listLogs: (params?: ListParams, signal?: AbortSignal) => apiClient.get<Paginated<LeaveLog> | LeaveLog[]>(`${LEAVE}/logs/`, params, { signal })
};
