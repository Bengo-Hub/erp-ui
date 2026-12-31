'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { extractApiError } from '@/lib/api/error';
import { approvalRequestsApi, erpApprovalsApi, payrollApproverApi, type ApprovalWorkflow, type WorkflowPayload } from '@/lib/api/approvals';
import { approvalDecisionApi } from '@/lib/api/attendance-requests';
import { type ListParams } from '@/lib/api/drf';

const REQUESTS = ['approval-requests'] as const;

/** Things put up for approval. `mine` keeps the ones waiting for the signed-in person. */
export function useApprovalRequests(params?: ListParams, enabled = true) {
    return useQuery({
        queryKey: [...REQUESTS, 'list', params ?? {}],
        queryFn: () => approvalRequestsApi.list(params),
        enabled
    });
}

export function useApprovalRequest(id: string | null | undefined) {
    return useQuery({
        queryKey: [...REQUESTS, 'one', id],
        queryFn: () => approvalRequestsApi.get(id as string),
        enabled: !!id
    });
}

/** Approve or reject any request; what it is about (a payroll run, leave...) changes with it. */
export function useDecideApproval() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, approve, comment }: { id: string; approve: boolean; comment?: string }) => (approve ? approvalDecisionApi.approve(id, comment) : approvalDecisionApi.reject(id, comment ?? '')),
        onSuccess: (_r, v) => {
            qc.invalidateQueries();
            toast.success(v.approve ? 'Approved' : 'Rejected');
        },
        onError: (e) => toast.error(extractApiError(e, 'Could not record the decision'))
    });
}

const PAYROLL_APPROVER = ['payroll-approver'] as const;

export function usePayrollApprover() {
    return useQuery({ queryKey: PAYROLL_APPROVER, queryFn: payrollApproverApi.get });
}

export function useSavePayrollApprover() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (employeeId: string) => payrollApproverApi.save(employeeId),
        onSuccess: (saved) => {
            qc.setQueryData(PAYROLL_APPROVER, saved);
            qc.invalidateQueries({ queryKey: REQUESTS });
            qc.invalidateQueries({ queryKey: KEY });
            toast.success(saved.employee_id ? 'Payroll approver saved' : 'Everybody who manages payroll can approve again');
        },
        onError: (e) => toast.error(extractApiError(e, 'Could not save the payroll approver'))
    });
}

const KEY = ['approval-workflows'] as const;

export function useApprovalWorkflows(module?: string) {
    return useQuery({
        queryKey: [...KEY, module ?? 'all'],
        queryFn: () => erpApprovalsApi.list(module)
    });
}

export function useCreateApprovalWorkflow() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data: WorkflowPayload) => erpApprovalsApi.create(data),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: KEY });
            toast.success('Approval workflow created');
        },
        onError: (e) => toast.error(extractApiError(e))
    });
}

export function useSetApprovalWorkflowActive() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => erpApprovalsApi.setActive(id, isActive),
        onSuccess: (wf: ApprovalWorkflow) => {
            qc.invalidateQueries({ queryKey: KEY });
            toast.success(wf.is_active ? 'Workflow activated' : 'Workflow deactivated');
        },
        onError: (e) => toast.error(extractApiError(e))
    });
}

export function useDeleteApprovalWorkflow() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => erpApprovalsApi.remove(id),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: KEY });
            toast.success('Workflow deleted');
        },
        onError: (e) => toast.error(extractApiError(e))
    });
}
