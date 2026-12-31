/** erp-api payroll settings: components, deductions/earnings/benefits, loans, formulas, relief/tax. */

import { apiClient } from '@/lib/api/client';
import { type ListParams, type Paginated } from '@/lib/api/drf';

const PS = '/hrm/payroll-settings';

export type ComponentCategory = 'Earnings' | 'Deductions' | 'Benefits';

/**
 * Where a payroll setting comes from. "platform" rows are defined once for every organisation
 * and inherited; "tenant" rows are this organisation's own (or its customised copy).
 */
export type SettingSource = 'platform' | 'tenant';

export interface PayrollComponent {
    id: number | string;
    /** Stable catalogue code (platform components), e.g. "house_allowance". */
    code?: string;
    name: string;
    source?: SettingSource;
    /** True when the component comes from the platform catalogue (customised or not). */
    is_platform?: boolean;
    /** The organisation changed the platform values (title, amount, rates). */
    customised?: boolean;
    /** Module that produces the amounts (loans, attendance, statutory_formula, ...). */
    managed_by?: string;
    /** Off until the organisation switches it on. */
    opt_in?: boolean;
    /** Switched on and given to employees one by one (Employee, Earnings and deductions). */
    assignable?: boolean;
    /** The scheme or registration number an employee assignment must carry (HELB, SACCO...). */
    reference_label?: string;
    default_active?: boolean;
    statutory?: boolean;
    category?: ComponentCategory | string;
    /** Employee-side default amount + percentage (percent_of = base the % applies to). */
    amount?: string | number;
    percentage?: string | number;
    percent_of?: string;
    /** Employer contribution side (split deductions: NSSF, pension, etc.). */
    employer_amount?: string | number;
    employer_percentage?: string | number;
    /** Per-unit earnings (Daily Wages, Overtime): unit_type=days|hours|pieces. */
    unit_type?: string;
    unit_rate?: string | number;
    quantity?: string | number;
    registration_no?: string;
    checkoff?: boolean;
    /** Which of amount, percentage and unit rate counts. */
    calculation?: 'amount' | 'percentage' | 'units';
    /** everyone = everybody on the payroll has it; chosen = only the people it is given to. */
    applies_to?: 'everyone' | 'chosen' | string;
    /** How many people have it this month. */
    people?: number;
    /** With applies_to everyone: how many people HR left out. */
    people_left_out?: number;
    /** Non-cash benefit (taxed but not paid in cash; e.g. company car/housing). */
    non_cash?: boolean;
    effective_from?: string;
    effective_to?: string;
    is_taxable?: boolean;
    /** taxable | nontaxable | gratuity (contract rule) | gratuity_pension (paid into a registered scheme). */
    taxable_status?: string;
    is_active?: boolean;
    description?: string;
    [key: string]: unknown;
}

/** How interest is charged: not at all, on the full amount lent, or on what is still owed. */
export type InterestMethod = 'none' | 'flat' | 'reducing';
/** What the interest rate counts for: a year, a month, or once for the whole loan. */
export type InterestPeriod = 'year' | 'month' | 'once';

/** A loan product (Settings, Payroll, Loans): the type an employee loan is issued under, with its usual terms. */
export interface LoanType {
    id: string;
    title: string;
    account_code?: string;
    is_active?: boolean;
    interest_rate?: string;
    interest_method?: InterestMethod;
    interest_period?: InterestPeriod;
    /** Usual number of monthly payments; 0 when the type has none. */
    installments?: number;
    /** Interest below the KRA rate counts as a benefit the employer pays tax on. */
    fringe_benefit?: boolean;
}

/** A loan issued to one employee, recovered from payroll in monthly installments. */
export interface Loan {
    id: string;
    employee?: string;
    employee_id?: string;
    loan_type_id?: string;
    /** Name of the loan type. */
    loan_type?: string;
    principal_amount?: string;
    /** Principal repaid, without interest. */
    amount_repaid?: string;
    interest_paid?: string;
    /** Principal and interest repaid. */
    total_repaid?: string;
    total_interest?: string;
    total_to_repay?: string;
    balance?: string;
    monthly_installment?: string;
    /** HR chose the installment instead of the one worked out from the terms. */
    own_installment?: boolean;
    /** How many payments the loan takes. */
    installments?: number;
    installments_paid?: number;
    /** The number of monthly payments agreed. */
    no_of_installments?: number;
    interest_rate?: string;
    interest_method?: InterestMethod;
    interest_period?: InterestPeriod;
    /** How the installment is worked out, in words. */
    formula?: string;
    fringe_benefit?: boolean;
    status?: 'recovering' | 'stopped' | 'cleared';
    /** Payroll has recovered from it: the employee, the amount and the terms stay. */
    locked?: boolean;
    /** On a payslip that is not posted yet. */
    on_payslip?: boolean;
    start_date?: string;
    end_date?: string;
    is_active?: boolean;
    created_at?: string;
}

/** What the loan form sends. A field that is left out stays as it is. */
export type LoanInput = Partial<Loan>;

/** What a loan costs each month under the terms on the form; nothing is stored. */
export interface LoanSchedule {
    installment: string;
    total_interest: string;
    total_to_repay: string;
    formula: string;
    rows: { number: number; payment: string; principal: string; interest: string; balance: string }[];
}

/** One payroll recovery against a loan. applied = written back to the loan balance. */
export interface LoanRecovery {
    id: string;
    payslip_id: string;
    payment_period: string;
    amount: string;
    applied: boolean;
    batch_ref?: string;
    created_at: string;
}

/** One band/bracket of a formula (percentages are stored as e.g. "30.00" = 30%). */
export interface FormulaItem {
    id?: string;
    amount_from?: string;
    amount_to?: string; // "0" = open-ended top band
    deduct_amount?: string;
    deduct_percentage?: string;
}

export interface Formula {
    id: number | string;
    name: string;
    source?: SettingSource;
    /** On a tenant row: the platform formula it replaces. */
    overrides_id?: string;
    title?: string;
    type?: string;
    category?: string;
    unit?: string;
    is_current?: boolean;
    progressive?: boolean;
    effective_date?: string;
    effective_from?: string;
    effective_to?: string;
    personal_relief?: string;
    regulatory_source?: string;
    description?: string;
    // Editor (GET /formulas/{id}) detail: bands + employee/employer split.
    items?: FormulaItem[];
    employee_percentage?: string;
    employer_percentage?: string;
    /** Least monthly employee contribution (SHIF: "300.00"); "0.00" when the formula has none. */
    minimum_contribution?: string;
    [key: string]: unknown;
}

export interface ReliefStatus {
    relief_type?: string;
    is_active?: boolean;
    amount?: string | number;
    effective_date?: string;
    [key: string]: unknown;
}

/** A KRA relief as the organisation sees it (platform relief with its own choice applied). */
export interface Relief {
    id: string;
    key: string;
    title: string;
    type?: string;
    is_active: boolean;
    statutory?: boolean;
    source: SettingSource;
    actual_amount?: boolean;
    fixed_limit?: string;
    percentage?: string;
    platform_id?: string;
}

const COMPONENTS = `${PS}/payroll-components`;

/** Build a category-scoped component CRUD (Earnings/Deductions/Benefits). */
function componentCrud(category: ComponentCategory) {
    return {
        list: (params?: ListParams) =>
            apiClient.get<Paginated<PayrollComponent> | PayrollComponent[]>(`${COMPONENTS}/`, {
                ...params,
                category
            }),
        get: (id: number | string) => apiClient.get<PayrollComponent>(`${COMPONENTS}/${id}/`),
        create: (data: Partial<PayrollComponent>) => apiClient.post<PayrollComponent>(`${COMPONENTS}/`, { ...data, category }),
        update: (id: number | string, data: Partial<PayrollComponent>) => apiClient.put<PayrollComponent>(`${COMPONENTS}/${id}/`, { ...data, category }),
        remove: (id: number | string) => apiClient.delete<void>(`${COMPONENTS}/${id}/`)
    };
}

export const earningsApi = componentCrud('Earnings');
export const deductionsApi = componentCrud('Deductions');
export const benefitsApi = componentCrud('Benefits');

export const componentsApi = {
    listAll: (params?: ListParams) => apiClient.get<Paginated<PayrollComponent> | PayrollComponent[]>(`${COMPONENTS}/`, params),
    /** Switch a component on or off for the organisation (opt-in items, statutory toggles, own). */
    setActive: (id: number | string, is_active: boolean) => apiClient.post<PayrollComponent>(`${COMPONENTS}/${id}/activation`, { is_active }),
    /** Drop the organisation's changes to a platform component. */
    revert: (id: number | string) => apiClient.post<PayrollComponent>(`${COMPONENTS}/${id}/revert`, {})
};

/**
 * An earning, deduction or benefit given to one employee from the components the organisation
 * switched on. calculation says whether `amount` or `percentage` (of percent_of) applies.
 */
export interface EmployeeComponent {
    /** Absent when the person has it only because it applies to everyone. */
    id?: string;
    employee_id: string;
    /** Applies to everyone in the company; there is no row of the person's own. */
    company_wide?: boolean;
    /** A row of the person's own in place of the company's rule (left out when not active). */
    exception?: boolean;
    statutory?: boolean;
    component_id?: string;
    code?: string;
    title: string;
    category?: ComponentCategory | string;
    is_taxable?: boolean;
    non_cash?: boolean;
    deduction_phase?: string;
    calculation: 'amount' | 'percentage';
    amount: string;
    percentage: string;
    percent_of: 'basic' | 'gross' | string;
    reference?: string;
    /** Names the scheme or registration number a deduction must carry, when one is needed. */
    reference_label?: string;
    /** "YYYY-MM"; open-ended when absent. */
    start_month?: string;
    end_month?: string;
    is_active: boolean;
    /** False when the organisation has switched the component off since: payroll skips it. */
    component_active: boolean;
}

export interface EmployeeComponentInput {
    component_id?: string;
    amount?: string;
    percentage?: string;
    percent_of?: string;
    reference?: string;
    start_month?: string;
    end_month?: string;
    is_active?: boolean;
}

const employeeComponentsPath = (employeeId: number | string) => `${PS}/employees/${employeeId}/components`;

export const employeeComponentsApi = {
    list: (employeeId: number | string) => apiClient.get<{ results: EmployeeComponent[]; count: number }>(employeeComponentsPath(employeeId)),
    create: (employeeId: number | string, data: EmployeeComponentInput) => apiClient.post<EmployeeComponent>(employeeComponentsPath(employeeId), data),
    update: (employeeId: number | string, id: string, data: EmployeeComponentInput) => apiClient.put<EmployeeComponent>(`${employeeComponentsPath(employeeId)}/${id}`, data),
    remove: (employeeId: number | string, id: string) => apiClient.delete<void>(`${employeeComponentsPath(employeeId)}/${id}`)
};

export const loansApi = {
    list: (params?: ListParams) => apiClient.get<Paginated<Loan> | Loan[]>(`${PS}/loans/`, params),
    get: (id: number | string) => apiClient.get<Loan>(`${PS}/loans/${id}/`),
    create: (data: Partial<Loan>) => apiClient.post<Loan>(`${PS}/loans/`, data),
    update: (id: number | string, data: Partial<Loan>) => apiClient.put<Loan>(`${PS}/loans/${id}/`, data),
    remove: (id: number | string) => apiClient.delete<void>(`${PS}/loans/${id}/`),
    schedule: (data: LoanInput) => apiClient.post<LoanSchedule>(`${PS}/loans/schedule`, data),
    recoveries: (id: string) => apiClient.get<{ results: LoanRecovery[]; count: number }>(`${PS}/loans/${id}/recoveries`)
};

export const loanTypesApi = {
    list: (params?: ListParams) => apiClient.get<Paginated<LoanType> | LoanType[]>(`${PS}/loan-types`, params),
    create: (data: Partial<LoanType>) => apiClient.post<LoanType>(`${PS}/loan-types`, data),
    update: (id: number | string, data: Partial<LoanType>) => apiClient.put<LoanType>(`${PS}/loan-types/${id}`, data),
    remove: (id: number | string) => apiClient.delete<void>(`${PS}/loan-types/${id}`)
};

export const formulasApi = {
    list: (params?: ListParams) => apiClient.get<Paginated<Formula> | Formula[]>(`${PS}/formulas/`, params),
    get: (id: number | string) => apiClient.get<Formula>(`${PS}/formulas/${id}/`),
    create: (data: Partial<Formula>) => apiClient.post<Formula>(`${PS}/formulas/`, data),
    /** `forAll` changes the platform formula itself, for every company without its own version (platform owners only). */
    update: (id: number | string, data: Partial<Formula>, forAll = false) => apiClient.put<Formula>(`${PS}/formulas/${id}${forAll ? '?scope=platform' : ''}`, data),
    remove: (id: number | string) => apiClient.delete<void>(`${PS}/formulas/${id}/`),
    byType: (type: string, params?: ListParams) => apiClient.get<Paginated<Formula> | Formula[]>(`${PS}/formulas/`, { ...params, type }),
    reliefStatus: (relief_type: string) => apiClient.get<ReliefStatus>(`${PS}/formulas/relief-status/`, { relief_type }),
    updateRelief: (data: { relief_type: string; is_active: boolean; effective_date?: string }) =>
        apiClient.post<ReliefStatus>(`${PS}/formula-management/`, {
            operation: 'update_relief',
            ...data
        }),
    revertRelief: (relief_type: string) => apiClient.post<ReliefStatus>(`${PS}/formula-management/`, { operation: 'revert_relief', relief_type }),
    reliefs: () => apiClient.get<{ results: Relief[]; count: number }>(`${PS}/formulas/reliefs`),
    /** Create this organisation's own copy of a platform formula (the only copy ever made). */
    customise: (id: number | string) => apiClient.post<Formula>(`${PS}/formulas/${id}/customise`, {}),
    /** Remove the organisation's own versions so the platform formula applies again. */
    revert: (id: number | string) => apiClient.post<{ removed: number }>(`${PS}/formulas/${id}/revert`, {})
};

/** General HR / statutory settings singleton. */
export interface GeneralHrSettings {
    id?: number;
    paye_enabled?: boolean;
    nssf_enabled?: boolean;
    shif_enabled?: boolean;
    housing_levy_enabled?: boolean;
    nita_enabled?: boolean;
    personal_relief?: string | number;
    insurance_relief_rate?: string | number;
    housing_levy_rate?: string | number;
    shif_rate?: string | number;
    [key: string]: unknown;
}

export const generalHrApi = {
    get: () => apiClient.get<GeneralHrSettings | GeneralHrSettings[] | Paginated<GeneralHrSettings>>(`${PS}/general-hr-settings/`),
    update: (id: number | string, data: Partial<GeneralHrSettings>) => apiClient.put<GeneralHrSettings>(`${PS}/general-hr-settings/${id}/`, data),
    create: (data: Partial<GeneralHrSettings>) => apiClient.post<GeneralHrSettings>(`${PS}/general-hr-settings/`, data)
};

/** Per diem policy (erp-api AppSetting hrm.per_diem_policy). Logistics raises per diem claims for
 * staff riders' trips against it; amounts are days x the job group rate, else daily_rate. */
export interface PerDiemPolicy {
    enabled: boolean;
    daily_rate: string;
    /** job group id (uuid) -> daily rate */
    job_group_rates?: Record<string, string>;
    min_distance_km: number;
    max_days?: number;
    auto_approve?: boolean;
}

/** Which levies an earning counts for, and whether it is pensionable. */
export interface LevyFlags {
    paye: boolean;
    nssf: boolean;
    shif: boolean;
    housing_levy: boolean;
    pensionable: boolean;
}

/** Flags in force from a month (YYYY-MM). */
export interface LevyRule {
    from: string;
    flags: LevyFlags;
}

/** Rules per earning code: the organisation's own and the platform's. */
export interface LevyBasesResponse {
    own: Record<string, LevyRule[]>;
    platform: Record<string, LevyRule[]>;
}

export const levyBasesApi = {
    list: () => apiClient.get<LevyBasesResponse>(`${PS}/levy-bases`),
    set: (code: string, rule: LevyRule) => apiClient.put<{ own: Record<string, LevyRule[]> }>(`${PS}/levy-bases/${encodeURIComponent(code)}`, rule),
    /** Cancels a rule that starts in a later month. */
    cancel: (code: string, from: string) => apiClient.delete<{ own: Record<string, LevyRule[]> }>(`${PS}/levy-bases/${encodeURIComponent(code)}/${from}`)
};

/**
 * Employment Act s.19 deduction limits. Shares are a decimal ("0.5") or a ratio ("2/3"). `own` holds
 * only what the organisation set (a field left out follows the platform); `effective` is in force.
 */
export interface DeductionLimitsDoc {
    max_share?: string;
    loan_share?: string;
    by_law?: string[];
}
export interface DeductionLimitsResponse {
    own: DeductionLimitsDoc;
    platform: DeductionLimitsDoc;
    effective: { max_share: string; loan_share: string; by_law: string[] };
}

export const deductionLimitsApi = {
    get: () => apiClient.get<DeductionLimitsResponse>(`${PS}/deduction-limits`),
    set: (doc: DeductionLimitsDoc) => apiClient.put<Omit<DeductionLimitsResponse, 'platform'>>(`${PS}/deduction-limits`, doc)
};

export const perDiemPolicyApi = {
    get: () => apiClient.get<PerDiemPolicy>(`/hrm/payroll/per-diem-policy`),
    save: (data: PerDiemPolicy) => apiClient.put<PerDiemPolicy>(`/hrm/payroll/per-diem-policy`, data)
};
