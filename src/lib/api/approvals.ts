/**
 * ERP approval workflows (erp-api `/api/v1/approvals/workflows`).
 *
 * A workflow defines, per module, a named multi-step approval chain. The backend exposes
 * create / list / get / toggle-active / delete (there is no full-update endpoint, so the UI
 * "edit" recreates the workflow). Decisions on requests live under `/approvals/requests`.
 */
import { apiClient } from '@/lib/api/client';
import type { ListParams, Paginated } from '@/lib/api/drf';

// Modules the ERP approval engine governs (mirrors approvalModules in the ent schema).
export const APPROVAL_MODULES = [
    { value: 'payroll', label: 'Payroll' },
    { value: 'leave_request', label: 'Leave request' },
    { value: 'contract', label: 'Contract' },
    { value: 'appraisal', label: 'Appraisal' },
    { value: 'performance_review', label: 'Performance review' },
    { value: 'recruitment_offer', label: 'Job offer' },
    { value: 'attendance_regularisation', label: 'Attendance correction' },
    { value: 'overtime_request', label: 'Overtime request' },
    { value: 'general', label: 'General' }
] as const;

// Approver resolution types (mirrors approverTypes in the ent schema and the backend
// resolveApprover switch).
export const APPROVER_TYPES = [
    { value: 'manager', label: 'Line manager (reports to)' },
    { value: 'department_head', label: 'Department head' },
    { value: 'role', label: 'Anyone with a role' },
    { value: 'user', label: 'Specific employee' },
    { value: 'owner', label: 'Business owner' }
] as const;

export const moduleLabel = (m: string): string => APPROVAL_MODULES.find((x) => x.value === m)?.label ?? m;
export const approverTypeLabel = (t: string): string => APPROVER_TYPES.find((x) => x.value === t)?.label ?? t;

export interface ApprovalWorkflowStep {
    id?: string;
    sequence: number;
    name: string;
    approver_type: string;
    approver_role?: string;
    approver_employee_id?: string | null;
    is_optional?: boolean;
}

export interface ApprovalWorkflow {
    id: string;
    tenant_id?: string;
    module: string;
    name: string;
    description?: string;
    is_active: boolean;
    created_at?: string;
    updated_at?: string;
    // ent serializes edges under `edges.steps`.
    edges?: { steps?: ApprovalWorkflowStep[] };
}

export interface WorkflowPayload {
    module: string;
    name: string;
    description?: string;
    is_active?: boolean;
    steps: ApprovalWorkflowStep[];
}

const BASE = '/approvals/workflows';

export const erpApprovalsApi = {
    list: (module?: string) => apiClient.get<Paginated<ApprovalWorkflow> | ApprovalWorkflow[]>(BASE, module ? { module } : undefined),
    get: (id: string) => apiClient.get<ApprovalWorkflow>(`${BASE}/${id}`),
    create: (data: WorkflowPayload) => apiClient.post<ApprovalWorkflow>(BASE, data),
    setActive: (id: string, isActive: boolean) => apiClient.patch<ApprovalWorkflow>(`${BASE}/${id}/active`, { is_active: isActive }),
    remove: (id: string) => apiClient.delete<void>(`${BASE}/${id}`)
};

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface ApprovalStep {
    sequence: number;
    name: string;
    /** The person named; empty when anybody with the role may decide. */
    approver: string;
    approver_role?: string;
    status: string;
    decided_by: string;
    decided_at?: string;
    comment: string;
}

/** Something waiting for (or through) approval, as the signed-in person sees it. */
export interface ApprovalRequest {
    id: string;
    module: string;
    object_id: string;
    object_reference: string;
    status: ApprovalStatus;
    submitted_by: string;
    employee: string;
    waiting_for: string;
    /** Whether the signed-in person may decide it now. */
    can_decide: boolean;
    /** Where the thing itself is, relative to the company, e.g. "/payroll/process?month=2026-12". */
    page?: string;
    created_at: string;
    decided_at?: string;
    steps: ApprovalStep[];
}

export const approvalRequestsApi = {
    list: (params?: ListParams) => apiClient.get<Paginated<ApprovalRequest>>('/approvals/requests', params),
    get: (id: string) => apiClient.get<ApprovalRequest>(`/approvals/requests/${id}`)
};

/** Who approves payroll. Only the person named decides a run. */
export interface PayrollApprover {
    employee_id?: string | null;
    employee_name?: string;
    /** Name of a longer approval chain that decides instead of one person; empty when there is none. */
    chain?: string;
    has_email?: boolean;
}

export const payrollApproverApi = {
    get: () => apiClient.get<PayrollApprover>('/hrm/payroll/approver'),
    save: (employeeId: string) => apiClient.put<PayrollApprover>('/hrm/payroll/approver', { employee_id: employeeId })
};

/** Reads the steps off a workflow regardless of serialization shape. */
export function workflowSteps(wf: ApprovalWorkflow): ApprovalWorkflowStep[] {
    return wf.edges?.steps ?? [];
}
