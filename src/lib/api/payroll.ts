/** erp-api payroll endpoints: process, payslips, advances, losses, claims. */

import { apiClient } from '@/lib/api/client';
import { type ListParams, type Paginated } from '@/lib/api/drf';

const HRM = '/hrm';
const PAY = '/hrm/payroll';

export interface Payslip {
    id: number | string;
    employee?: number;
    employee_name?: string;
    employee_number?: string;
    payment_period?: string;
    pay_period?: string;
    period?: string;
    from_date?: string;
    to_date?: string;
    gross_pay?: string | number;
    basic_salary?: string | number;
    total_earnings?: string | number;
    total_deductions?: string | number;
    paye?: string | number;
    nssf?: string | number;
    shif?: string | number;
    nhif?: string | number;
    housing_levy?: string | number;
    net_pay?: string | number;
    status?: string;
    payment_status?: string;
    /** Set once the payslip is in the books. */
    batch_ref?: string;
    currency?: string;
    earnings?: PayslipLine[];
    deductions?: PayslipLine[];
    benefits?: PayslipLine[];
    [key: string]: unknown;
}

export interface PayslipLine {
    id?: number;
    name?: string;
    label?: string;
    amount?: string | number;
}

export interface PayrollEmployee {
    id: number | string;
    employee?: number;
    employee_name?: string;
    first_name?: string;
    last_name?: string;
    employee_number?: string;
    basic_salary?: string | number;
    net_pay?: string | number;
    selected?: boolean;
    [key: string]: unknown;
}

/** How a person is paid: as staff, as a casual, or as a consultant (withholding tax only). */
export type PayType = 'staff' | 'casual' | 'consultant';

export const PAY_TYPE_LABEL: Record<PayType, string> = { staff: 'Staff', casual: 'Casual', consultant: 'Consultant' };

/** Something to look at before the run: the person is left out of it, or their pay needs a check. */
export interface PayrollIssue {
    employee_id: string;
    employee_name: string;
    employee_number?: string;
    level: 'left_out' | 'check';
    /** What it is about, such as no_salary, waiting_approval, loan_not_deducted or deduction_limited. */
    code: string;
    message: string;
}

export type PayItemSection = 'earning_cash' | 'benefit_noncash' | 'reimbursement' | 'deduction_before_tax' | 'tax' | 'relief' | 'deduction_after_tax' | 'employer_contribution' | 'deduction_shortfall';

/** One line of the pay, as the payslip will show it. */
export interface PayItem {
    section: PayItemSection;
    code: string;
    /** The table column it belongs to: every salary advance goes under "Salary Advance". */
    column: string;
    label: string;
    amount: string | number;
}

export interface PayrollPreview {
    results?: PayrollPreviewRow[];
    data?: PayrollPreviewRow[];
    issues?: PayrollIssue[];
    /** How many people the run leaves out. */
    left_out?: number;
}

export interface PayrollPreviewRow {
    employee?: number | string;
    employee_id?: string;
    employee_name?: string;
    employee_number?: string;
    pay_type?: PayType;
    employment_type?: string;
    withholding_tax?: string | number;
    /** Everything that makes up the pay, in payslip order. */
    items?: PayItem[];
    /** Taken off the pay this month. */
    loans?: string | number;
    advances?: string | number;
    losses_damages?: string | number;
    staff_purchases?: string | number;
    /** Installments that did not fit in the pay and move to a later month. */
    recovery_deferred?: string | number;
    cap_exceeded?: boolean;
    gross_pay?: string | number;
    paye?: string | number;
    nssf?: string | number;
    shif?: string | number;
    housing_levy?: string | number;
    total_deductions?: string | number;
    net_pay?: string | number;
    /** Earnings and deductions assigned per employee: deductions taken, and what net pay could not cover. */
    other_deductions?: string | number;
    deduction_shortfall?: string | number;
    [key: string]: unknown;
}

export interface PayrollProcessPayload {
    employment_type?: string;
    from_date?: string;
    to_date?: string;
    payment_period?: string;
    outlet_id?: string | null;
    department_id?: string;
    region_id?: string;
    project_id?: string;
    employee_ids?: (number | string)[];
    /** Take open salary advances off the pay. On unless switched off. */
    recover_advances?: boolean;
}

export interface PayrollRun {
    id: number | string;
    payment_period?: string;
    period?: string;
    from_date?: string;
    to_date?: string;
    employment_type?: string;
    status?: string;
    total_net_pay?: string | number;
    total_gross_pay?: string | number;
    employee_count?: number;
    created_at?: string;
    disbursed?: boolean;
    [key: string]: unknown;
}

export const payrollApi = {
    // Runs / processed records grouped by period
    listRuns: (params?: ListParams) => apiClient.get<Paginated<PayrollRun> | PayrollRun[]>(`${PAY}/payroll/`, params),
    getPayslip: (id: number | string) => apiClient.get<Payslip>(`${PAY}/payroll/${id}/`),
    deleteRecord: (id: number | string) => apiClient.delete<void>(`${PAY}/payroll/${id}/`),

    /**
     * Download a tenant-branded payslip PDF (auth-only; server enforces self-or-manager).
     * NOTE: the PDF route is `/hrm/payroll/{id}/pdf` (single `payroll`), registered by the
     * DocumentsHandler — NOT under the `/hrm/payroll/payroll/...` CRUD subroute.
     */
    payslipPdf: (id: number | string) => apiClient.getBlob(`${PAY}/${id}/pdf`, `payslip_${id}.pdf`),

    // Employees eligible for a payroll run
    payrollEmployees: (params?: ListParams) => apiClient.get<Paginated<PayrollEmployee> | PayrollEmployee[]>(`${PAY}/payroll/employees/`, params),

    // Preview (calculation) before committing
    preview: (payload: PayrollProcessPayload) => apiClient.post<PayrollPreview>(`${HRM}/payroll/calculation-preview/`, payload),

    // Run / process payroll: starts a background run and answers at once with it (202), or 409
    // run_in_progress naming the active run.
    process: (payload: PayrollProcessPayload) => apiClient.post<{ task_id?: string; status?: string; message?: string; job?: PayrollRunJob }>(`${HRM}/payroll/process-with-formulas/`, payload),

    // Background payroll runs (jobs).
    listRunJobs: (limit = 20) => apiClient.get<{ data: PayrollRunJob[] }>(`${HRM}/payroll/runs`, { limit }),
    getRunJob: (id: string) => apiClient.get<PayrollRunJob>(`${HRM}/payroll/runs/${id}`),
    /** Streams a run's progress (Server-Sent Events); resolves when the server ends the stream. */
    streamRunJob: (id: string, onEvent: (event: string, run: PayrollRunJob | null) => void, signal?: AbortSignal) =>
        apiClient.stream(
            `${HRM}/payroll/runs/${id}/events`,
            (event, data) => {
                let run: PayrollRunJob | null = null;
                try {
                    const parsed = JSON.parse(data);
                    if (parsed && typeof parsed === 'object' && 'id' in parsed) run = parsed as PayrollRunJob;
                } catch {
                    /* reconnect events carry no run */
                }
                onEvent(event, run);
            },
            signal
        ),

    // Attendance deductions (lateness, unexcused absence), reviewed before a run applies them.
    listAttendanceDeductions: (params?: ListParams) => apiClient.get<Paginated<AttendanceDeduction> & { amount_total: string }>(`${HRM}/payroll/attendance-deductions`, params),
    computeAttendanceDeductions: (month: string) => apiClient.post<AttendanceDeductionComputeSummary>(`${HRM}/payroll/attendance-deductions/compute`, { month }),
    reviewAttendanceDeductions: (body: { ids: string[]; action: 'approve' | 'waive' | 'reopen'; note?: string }) => apiClient.post<{ updated: number }>(`${HRM}/payroll/attendance-deductions/review`, body),

    // Generic command on the payroll collection (used for disburse/finalize actions)
    command: (payload: Record<string, unknown>) => apiClient.post<{ status?: string; message?: string }>(`${PAY}/payroll/`, payload),

    // Disburse an approved period. Safe to repeat: only unpaid payslips are paid.
    disburse: (payload: RunTarget) =>
        apiClient.post<DisburseResult>(`${PAY}/payroll/`, {
            command: 'disburse',
            ...payload
        }),

    // Put a processed period up for approval (decided in the approvals engine), or send an
    // unposted run back for correction.
    submitApproval: (payload: RunTarget) =>
        apiClient.post<{ approval_status?: string; approval_request_id?: string; count?: number }>(`${PAY}/payroll/`, {
            command: 'submit_approval',
            ...payload
        }),
    reject: (payload: RunTarget) => apiClient.post<{ status?: string; count?: number }>(`${PAY}/payroll/`, { command: 'reject', ...payload }),
    // Reverse a posted batch whose net pay has not gone out yet.
    reverse: (payload: RunTarget) => apiClient.post<DisburseResult>(`${PAY}/payroll/`, { command: 'reverse', ...payload }),
    // Removes a run nobody was paid from, with all its payslips, so the month can be run fresh.
    deleteRun: (payload: RunTarget) => apiClient.post<{ payslips: number; net_pay: string }>(`${PAY}/payroll/`, { command: 'delete_run', ...payload }),
    // Where a period's run stands and which actions are open.
    runStatus: (payload: RunTarget) => apiClient.get<PayrollRunStatus>(`${HRM}/payroll/run-status`, payload),
    // Who is missing from a month's payslips, worked out with the run's own code.
    runCoverage: (payload: RunTarget) => apiClient.get<RunCoverage>(`${HRM}/payroll/run-coverage`, payload),
    // The payroll months with their totals, the newest first.
    months: (params?: ListParams) => apiClient.get<{ data: PayrollMonth[]; total: number }>(`${HRM}/payroll/months`, params),

    taskStatus: (taskId: string) => apiClient.get<{ state?: string; progress?: number; status?: string; result?: unknown }>(`${HRM}/payroll/task_status/`, { task_id: taskId }),

    // Labour cost by project for a payroll month (the payroll event's allocation rules).
    labourCost: (month: string) => apiClient.get<LabourCostReport>(`${HRM}/payroll/labour-cost`, { month }),

    // What a month's payroll applies to one employee (preview engine, nothing stored).
    employeePaySummary: (employeeId: string, month?: string) => apiClient.get<PaySummary>(`${HRM}/payroll/employees/${employeeId}/pay-summary`, { month }),

    // Claims
    listClaims: (params?: ListParams) => apiClient.get<Paginated<Claim> | Claim[]>(`${HRM}/payroll/claims/`, params),
    getClaim: (id: number | string) => apiClient.get<Claim>(`${HRM}/payroll/claims/${id}/`),
    createClaim: (data: Partial<Claim>) => apiClient.post<Claim>(`${HRM}/payroll/claims/`, data),
    updateClaim: (id: number | string, data: Partial<Claim>) => apiClient.put<Claim>(`${HRM}/payroll/claims/${id}/`, data),
    deleteClaim: (id: number | string) => apiClient.delete<void>(`${HRM}/payroll/claims/${id}/`),
    // Approve a claim -> emits erp.expense_claim.approved so treasury posts the reimbursement to GL.
    // A budget set to stop answers 409 over_budget; an approver (approvals.decide) re-sends with
    // override to approve it over budget.
    approveClaim: (id: number | string, override?: boolean) => apiClient.post<Claim>(`${HRM}/payroll/claims/${id}/approve${override ? '?override_budget=true' : ''}`, {}),

    // Claim line items (reimbursement / other) — date/description/expense_type/quantity/unit_cost/amount.
    listClaimItems: (claimId: number | string) => apiClient.get<{ results?: ClaimItem[]; data?: ClaimItem[] } | ClaimItem[]>(`${HRM}/payroll/claims/${claimId}/items`),
    createClaimItem: (claimId: number | string, data: Partial<ClaimItem>) => apiClient.post<ClaimItem>(`${HRM}/payroll/claims/${claimId}/items`, data),
    deleteClaimItem: (claimId: number | string, itemId: number | string) => apiClient.delete<void>(`${HRM}/payroll/claims/${claimId}/items/${itemId}`),

    // Claim mileage routes (mileage claim_type) — from/to/distance/rate → amount.
    listMileageRoutes: (claimId: number | string) => apiClient.get<{ results?: MileageRoute[]; data?: MileageRoute[] } | MileageRoute[]>(`${HRM}/payroll/claims/${claimId}/mileage-routes`),
    createMileageRoute: (claimId: number | string, data: Partial<MileageRoute>) => apiClient.post<MileageRoute>(`${HRM}/payroll/claims/${claimId}/mileage-routes`, data),
    deleteMileageRoute: (claimId: number | string, routeId: number | string) => apiClient.delete<void>(`${HRM}/payroll/claims/${claimId}/mileage-routes/${routeId}`),

    // Multipart attachment upload (form field name: `file`) → sets attachment_url on the claim.
    uploadClaimAttachment: (claimId: number | string, file: File) => {
        const fd = new FormData();
        fd.append('file', file);
        return apiClient.post<{ attachment_url?: string; attachment_path?: string }>(`${HRM}/payroll/claims/${claimId}/attachment`, fd);
    },

    // Payment vouchers for consultants, outside the monthly run.
    listConsultantVouchers: (params?: ListParams) => apiClient.get<Paginated<ConsultantVoucher> & { page_total?: string }>(`${PAY}/consultant-vouchers`, params),
    // The tenant's WHT rates on consultancy fees, in percent (resident and non-resident apart).
    whtRates: () => apiClient.get<WhtRates>(`${PAY}/wht-rates`),
    saveWhtRates: (data: WhtRates) => apiClient.put<WhtRates>(`${PAY}/wht-rates`, data),
    createConsultantVoucher: (data: ConsultantVoucherInput) => apiClient.post<ConsultantVoucher>(`${PAY}/consultant-vouchers`, data),
    approveConsultantVoucher: (id: number | string) => apiClient.post<ConsultantVoucher>(`${PAY}/consultant-vouchers/${id}/approve`, {}),
    deleteConsultantVoucher: (id: number | string) => apiClient.delete<void>(`${PAY}/consultant-vouchers/${id}`),
    consultantVoucherPdf: (id: number | string) => apiClient.getBlob(`${PAY}/consultant-vouchers/${id}/pdf`, `voucher_${id}.pdf`)
};

/** Which projects pay for whom. The list comes in one answer, without pages. */
export const projectAllocationsApi = {
    list: (params?: ListParams) => apiClient.get<Paginated<ProjectAllocation>>(`${HRM}/project-allocations`, params),
    create: (data: Partial<ProjectAllocation>) => apiClient.post<ProjectAllocation>(`${HRM}/project-allocations`, data),
    update: (id: number | string, data: Partial<ProjectAllocation>) => apiClient.put<ProjectAllocation>(`${HRM}/project-allocations/${id}`, data),
    remove: (id: number | string) => apiClient.delete<void>(`${HRM}/project-allocations/${id}`)
};

/** Payments for casual work, outside the monthly run. `total_issued` is the sum of every payment the filters leave. */
export const casualPaymentsApi = {
    list: (params?: ListParams) => apiClient.get<Paginated<CasualPayment> & { total_issued?: string }>(`${PAY}/casual-payments`, params),
    create: (data: Partial<CasualPayment>) => apiClient.post<CasualPayment>(`${PAY}/casual-payments`, data),
    update: (id: number | string, data: Partial<CasualPayment>) => apiClient.put<CasualPayment>(`${PAY}/casual-payments/${id}`, data),
    approve: (id: number | string) => apiClient.post<CasualPayment>(`${PAY}/casual-payments/${id}/approve`, {}),
    remove: (id: number | string) => apiClient.delete<void>(`${PAY}/casual-payments/${id}`)
};

export type PayRecordKind = 'advances' | 'losses-damages';

/** Salary advances, or losses and damages: two lists of the same kind of record. */
export const payRecordsApi = (kind: PayRecordKind) => ({
    list: (params?: ListParams) => apiClient.get<Paginated<PayRecord> | PayRecord[]>(`${PAY}/${kind}/`, params),
    create: (data: PayRecordInput) => apiClient.post<PayRecord>(`${PAY}/${kind}/`, data),
    update: (id: string, data: PayRecordInput) => apiClient.put<PayRecord>(`${PAY}/${kind}/${id}/`, data),
    remove: (id: string) => apiClient.delete<void>(`${PAY}/${kind}/${id}/`),
    decide: (id: string, approve: boolean) => apiClient.post<PayRecord>(`${PAY}/${kind}/${id}/${approve ? 'approve' : 'disapprove'}`, {})
});

/** One thing payroll applies to an employee for a month. */
export interface PaySummaryLine {
    code: string;
    label: string;
    kind: string;
    origin: 'statutory' | 'automatic' | 'assigned';
    employee_amount?: string;
    employer_amount?: string;
    /** A statutory item the organisation switched off. */
    off?: boolean;
}

export interface PaySummary {
    period: string;
    state: 'ok' | 'no_salary' | 'not_on_run' | 'not_computed';
    reason?: string;
    lines: PaySummaryLine[];
    gross_pay?: string;
    net_pay?: string;
    notes?: string[];
}

/** The part of an employee's gross pay a project is charged with: a percentage, or a fixed amount that wins over it. */
export interface ProjectAllocation {
    id: string;
    employee_id: string;
    project_id: string;
    project_name?: string;
    cost_center_id?: string;
    /** The API takes and gives the percentage as text, and the amount as a number. */
    allocation_percent?: string;
    fixed_amount?: number;
    is_active?: boolean;
    created_at?: string;
}

export interface CasualPayment {
    id: number | string;
    // settlement_mode: direct_payout (an employee, or somebody only named here) | reimburse_engager.
    settlement_mode?: string;
    employee_id?: string;
    employee_name?: string;
    employee_number?: string;
    worker_name?: string;
    worker_id_number?: string;
    worker_phone?: string;
    task_description?: string;
    // wage_type: daily_wages | hourly_wages | overtime_1_5x | overtime_2x | payment_in_lieu | lump_sum
    wage_type?: string;
    quantity?: string | number;
    rate?: string | number;
    amount?: string | number;
    payment_option?: string;
    payment_method?: string;
    payment_date?: string;
    payroll_month?: string;
    work_date?: string;
    status?: string;
    project_id?: string;
    cost_center_id?: string;
    engaged_by_employee_id?: string;
    engaged_by_name?: string;
    /** Optional link to a salary advance used as a float/imprest to pay the casual worker. */
    imprest_advance_id?: string;
    /** "monthly": every month a copy is made that waits for approval. */
    repeat?: '' | 'monthly';
    repeat_until?: string; // YYYY-MM
    /** The month of the next copy, YYYY-MM. */
    repeat_next?: string;
    /** The payment this one was copied from. */
    repeated_from?: string;
    created_at?: string;
    [key: string]: unknown;
}

/** A new voucher. The tax and the net amount are worked out by the server. */
export interface ConsultantVoucherInput {
    employee_id: string;
    title: string;
    /** YYYY-MM */
    period: string;
    gross_amount: string;
    deductions_amount: string;
    is_resident: boolean;
    project_id: string;
}

export interface ConsultantVoucher {
    id: number | string;
    doc_number?: string;
    title?: string;
    period?: string;
    employee_id?: string;
    employee_name?: string;
    name?: string;
    gross_amount?: string | number;
    deductions_amount?: string | number;
    wht_rate?: string | number;
    wht_amount?: string | number;
    net_amount?: string | number;
    is_resident?: boolean;
    currency?: string;
    status?: string;
    email_status?: string;
    project_id?: string;
    cost_center_id?: string;
    created_at?: string;
    [key: string]: unknown;
}

/** Wingubox casual wage-addition types (the Add Casual Payments dropdown). */
export const CASUAL_WAGE_TYPES = [
    { value: 'daily_wages', label: 'Daily Wages' },
    { value: 'hourly_wages', label: 'Hourly Wages' },
    { value: 'overtime_1_5x', label: 'Overtime @1.5x' },
    { value: 'overtime_2x', label: 'Overtime @2x' },
    { value: 'payment_in_lieu', label: 'Payment in Lieu of Leave' },
    { value: 'lump_sum', label: 'Lump Sum' }
] as const;

/** Settlement rails for casual payouts (Salary Payment Option). */
export const CASUAL_PAYMENT_OPTIONS = [
    { value: 'bank_transfer', label: 'Bank Transfer' },
    { value: 'equity_bank', label: 'Equity Bank' },
    { value: 'mobile_money', label: 'Mobile Money' },
    { value: 'cash', label: 'Cash' },
    { value: 'cheque', label: 'Cheque' }
] as const;

/** A salary advance, or a loss or damage: money payroll takes back from an employee. */
export interface PayRecord {
    id: string;
    employee_id: string;
    employee_name?: string;
    amount?: string;
    amount_repaid?: string;
    reason?: string;
    /** Older notes may hold HTML. */
    description?: string;
    date?: string; // YYYY-MM-DD
    approved?: boolean;
    /** Payroll still works with it. */
    is_active?: boolean;
    no_of_installments?: number;
    /** What payroll takes each month: the full amount when it is taken at once. */
    installment_amount?: string;
}

export interface PayRecordInput {
    employee_id: string;
    amount: string;
    date: string;
    reason: string;
    no_of_installments: number;
}

/** The company's withholding tax on consultancy fees, in percent. */
export interface WhtRates {
    resident_rate: string;
    non_resident_rate: string;
}

/** A payroll run: one month (YYYY-MM), optionally one outlet. */
export interface RunTarget {
    payment_period: string;
    outlet_id?: string;
}

/** Where the payslips of a month stand. Each payslip counts once. */
export interface PayrollCounts {
    draft: number;
    pending: number;
    approved: number;
    rejected: number;
    posted: number;
    paid: number;
}

/** One payroll month in the list of payrolls. */
export interface PayrollMonth extends PayrollCounts {
    /** The first day of the month. */
    payment_period: string;
    payslips: number;
    gross_pay: string;
    net_pay: string;
}

export interface CoveragePerson {
    employee_id: string;
    employee_name: string;
    employee_number?: string;
    /** What a run gives now. */
    net_pay?: string;
    /** What the payslip says. */
    payslip_net?: string;
}

/** The payslips of a month next to what a run for everybody gives now. */
export interface RunCoverage {
    payment_period: string;
    /** People a run pays. */
    expected: number;
    payslips: number;
    /** They have pay for the month and no payslip. */
    missing: CoveragePerson[];
    /** Their payslip has another amount. */
    changed: CoveragePerson[];
    /** They have a payslip and a run does not pay them any more. */
    extra: CoveragePerson[];
    /** No payslip until HR fills in what the message names. */
    left_out: PayrollIssue[];
    /** Days of an open payroll that are paid although they are empty, flagged or without a clock-out. */
    attendance?: PayrollIssue[];
}

/** Where a period's run stands: approval, posting and payment counts, and the open actions. */
export interface PayrollRunStatus extends PayrollCounts {
    payment_period: string;
    payslips: number;
    approval_request_id?: string;
    approval_request_status?: string;
    can_submit: boolean;
    can_disburse: boolean;
    can_reverse: boolean;
    /** Only for the platform owner, and only while nothing is posted or paid. */
    can_delete?: boolean;
}

export interface DisburseResult {
    batch_ref?: string;
    published?: boolean;
    disbursed?: boolean;
    count?: number;
    paid?: number;
    net_total?: string;
    disburse_error?: string;
    /** Why the payout step stopped; empty when nothing went wrong. */
    disburse_code?: DisburseCode;
    already_done?: boolean;
    pending_approval?: boolean;
}

export type DisburseCode = 'approval_pending' | 'approval_rejected' | 'approval_not_configured' | 'no_payout_account' | 'duplicate_request' | 'not_configured' | 'failed' | 'partial';

/** A background payroll run (POST process-with-formulas starts one). */
export interface PayrollRunJob {
    id: string;
    period: string; // YYYY-MM
    status: 'queued' | 'running' | 'completed' | 'failed';
    total: number;
    done: number;
    percent: number;
    payslips: number;
    error?: string;
    params?: Record<string, unknown>;
    created_by?: string;
    started_at?: string;
    finished_at?: string;
    created_at: string;
}

export type AttendanceDeductionStatus = 'pending' | 'approved' | 'waived' | 'applied';

/** One employee's lateness or unexcused-absence deduction for a month (money as decimal strings). */
export interface AttendanceDeduction {
    id: string;
    employee_id: string;
    employee_name: string;
    period: string;
    kind: 'late' | 'absence';
    occurrences: number;
    minutes: number;
    amount: string;
    basis: string;
    status: AttendanceDeductionStatus;
    reviewed_by?: string;
    reviewed_at?: string;
    note?: string;
    payslip_id?: string;
}

export interface AttendanceDeductionComputeSummary {
    period: string;
    created: number;
    updated: number;
    removed: number;
    reviewed_kept: number;
}

/** A payroll month's gross pay split by project (money as decimal strings). */
export interface LabourCostReport {
    month: string;
    total_gross: string;
    projects: ProjectLabourCost[];
}

/** Without a project: pay that no project is charged with. */
export interface ProjectLabourCost {
    project_id: string | null;
    project_name: string;
    amount: string;
    share_pct: number;
}

export interface Claim {
    id: string;
    employee_id?: string;
    employee_name?: string;
    claim_type?: string;
    category?: string;
    amount?: string;
    description?: string;
    /** pending, approved or paid. */
    status?: string;
    date?: string;
    created_at?: string;
    attachment_url?: string;
    project_id?: string;
    cost_center_id?: string;
    /** A taxable claim is an earning on the payslip; the others are added to net pay. */
    taxable?: boolean;
    /** Per diem only: payroll needs the days for the tax-free amount per day. */
    days?: number;
    daily_rate?: string;
    /** Set for claims raised by another service (e.g. "logistics" for a staff rider's trip). */
    source?: string;
    source_details?: {
        days?: number;
        daily_rate?: string;
        distance_km?: number;
        started_at?: string;
        ended_at?: string;
        reference?: Record<string, unknown>;
    };
}

/** An expense of a reimbursement or other claim. The API works out the amount: quantity times unit cost. */
export interface ClaimItem {
    id: string;
    date?: string;
    description?: string;
    expense_type?: string;
    quantity?: string;
    unit_cost?: string;
    amount?: string;
}

/** A trip of a mileage claim. The API works out the amount: distance times rate. */
export interface MileageRoute {
    id: string;
    date?: string;
    from?: string;
    to?: string;
    distance?: string;
    rate?: string;
    amount?: string;
}
