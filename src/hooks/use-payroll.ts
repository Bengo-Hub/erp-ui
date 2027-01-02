'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { useAppPermissions } from '@/hooks/use-app-permissions';
import { makeActionHook, makeResourceHooks } from '@/hooks/use-crud-resource';
import { type ListParams } from '@/lib/api/drf';
import { extractApiError } from '@/lib/api/error';
import {
    casualPaymentsApi,
    type ConsultantVoucherInput,
    type DisburseCode,
    type DisburseResult,
    payrollApi,
    payRecordsApi,
    projectAllocationsApi,
    type RunTarget,
    type WhtRates,
    type CasualPayment,
    type Claim,
    type ClaimItem,
    type MileageRoute,
    type PayRecordInput,
    type PayRecordKind,
    type PayrollProcessPayload,
    type PayrollRunJob,
    type ProjectAllocation
} from '@/lib/api/payroll';
import { normalizeList } from '@/lib/api/drf';
import { approvalDecisionApi } from '@/lib/api/attendance-requests';
import { claimPayment } from '@/lib/claim';
import { formatMonth } from '@/lib/format';
import { PAY_RECORD_KINDS, payRecordSaved } from '@/lib/pay-records';
import { formatMoney } from '@/lib/utils';
import { useOutletFilterStore } from '@/store/outlet-filter';

const KEY = 'payroll';

export function usePayrollRuns(params?: ListParams) {
    return useQuery({
        queryKey: [KEY, 'runs', params ?? {}],
        queryFn: () => payrollApi.listRuns(params)
    });
}

export function usePayslip(id: number | string | undefined) {
    return useQuery({
        queryKey: [KEY, 'payslip', id],
        queryFn: () => payrollApi.getPayslip(id!),
        enabled: !!id
    });
}

export function usePayslips(params?: ListParams) {
    // Payslips are processed payroll records; reuse the runs endpoint with filters.
    return useQuery({
        queryKey: [KEY, 'payslips', params ?? {}],
        queryFn: () => payrollApi.listRuns(params)
    });
}

export function usePayrollEmployees(params?: ListParams, enabled = true) {
    return useQuery({
        queryKey: [KEY, 'employees', params ?? {}],
        queryFn: () => payrollApi.payrollEmployees(params),
        enabled
    });
}

export function usePayrollPreview() {
    return useMutation({
        mutationFn: (payload: PayrollProcessPayload) => payrollApi.preview(payload),
        onError: (e) => toast.error(extractApiError(e, 'Failed to generate preview'))
    });
}

export function useProcessPayroll() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (payload: PayrollProcessPayload) => payrollApi.process(payload),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [KEY] });
            toast.success('Payroll run started');
        },
        onError: (e) => {
            if (activeRunFromError(e)) {
                toast.info('A payroll run is already in progress; following it');
                return;
            }
            toast.error(extractApiError(e, 'Failed to run payroll'));
        }
    });
}

/** The run already in progress, when starting another answered 409 run_in_progress. */
export function activeRunFromError(e: unknown): string | null {
    const res = (e as { response?: { status?: number; data?: { code?: string; task_id?: string } } })?.response;
    return res?.status === 409 && res.data?.code === 'run_in_progress' ? (res.data.task_id ?? null) : null;
}

/**
 * Follows a background payroll run live. The server streams progress over SSE in short
 * connections, so this reconnects until the run is done; after repeated stream failures it
 * falls back to reading the run every 2s. Pass null to stop.
 */
export function usePayrollRunProgress(runId: string | null) {
    const qc = useQueryClient();
    const [run, setRun] = useState<PayrollRunJob | null>(null);
    const [streamError, setStreamError] = useState<string | null>(null);
    // A new run (or none) starts from a clean slate; reset during render, not in the effect.
    const [trackedId, setTrackedId] = useState(runId);
    if (trackedId !== runId) {
        setTrackedId(runId);
        setRun(null);
        setStreamError(null);
    }

    useEffect(() => {
        if (!runId) return;
        const abort = new AbortController();
        let finished = false;
        const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
        const settle = (r: PayrollRunJob) => {
            setRun(r);
            if (r.status === 'completed' || r.status === 'failed') {
                finished = true;
                qc.invalidateQueries({ queryKey: [KEY] });
            }
        };
        (async () => {
            let failures = 0;
            while (!finished && !abort.signal.aborted) {
                try {
                    if (failures >= 3) {
                        settle(await payrollApi.getRunJob(runId));
                        await sleep(2000);
                        continue;
                    }
                    await payrollApi.streamRunJob(runId, (_event, r) => r && settle(r), abort.signal);
                    failures = 0;
                    setStreamError(null);
                } catch (e) {
                    if (abort.signal.aborted) return;
                    failures += 1;
                    if (failures >= 3) setStreamError(extractApiError(e, 'Live progress is unavailable; checking every few seconds'));
                    await sleep(1000);
                }
            }
        })();
        return () => abort.abort();
    }, [runId, qc]);

    return { run, streamError };
}

export function useAttendanceDeductions(params: ListParams) {
    return useQuery({
        queryKey: [KEY, 'attendance-deductions', params],
        queryFn: () => payrollApi.listAttendanceDeductions(params),
        // Keep the current rows on screen while the next search term or page loads.
        placeholderData: (prev) => prev
    });
}

export function useComputeAttendanceDeductions() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (month: string) => payrollApi.computeAttendanceDeductions(month),
        onSuccess: (s) => {
            qc.invalidateQueries({ queryKey: [KEY, 'attendance-deductions'] });
            toast.success(`Attendance worked out: ${s.created} new, ${s.updated} updated, ${s.removed} removed` + (s.reviewed_kept ? `, ${s.reviewed_kept} already reviewed left as they were` : ''));
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to work out attendance deductions'))
    });
}

export function useReviewAttendanceDeductions() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (body: { ids: string[]; action: 'approve' | 'waive' | 'reopen'; note?: string }) => payrollApi.reviewAttendanceDeductions(body),
        onSuccess: (r, body) => {
            qc.invalidateQueries({ queryKey: [KEY, 'attendance-deductions'] });
            const verb = { approve: 'approved', waive: 'waived', reopen: 'reopened' }[body.action];
            toast.success(`${r.updated} deduction${r.updated === 1 ? '' : 's'} ${verb}`);
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to update the deductions'))
    });
}

/** Where a period's run stands (approval, posting, payment) and which actions are open. */
export function usePayrollRunStatus(target: RunTarget | null) {
    return useQuery({
        queryKey: [KEY, 'run-status', target ?? {}],
        queryFn: () => payrollApi.runStatus(target as RunTarget),
        enabled: !!target?.payment_period
    });
}

/** Who is missing from the payslips of a month, in the outlet chosen in the top bar. */
export function useRunCoverage(month: string) {
    const outlet = useOutletFilterStore((s) => s.selectedOutlet?.id);
    const { hasPermission } = useAppPermissions();
    return useQuery({
        queryKey: [KEY, 'run-coverage', month, outlet ?? ''],
        queryFn: () => payrollApi.runCoverage({ payment_period: month, outlet_id: outlet }),
        enabled: !!month && hasPermission('hrm.payroll.view')
    });
}

/** The payroll months with their totals. */
export function usePayrollMonths(params?: ListParams) {
    return useQuery({
        queryKey: [KEY, 'months', params ?? {}],
        queryFn: () => payrollApi.months(params),
        placeholderData: (before) => before
    });
}

// What each treasury refusal means for the person disbursing. Nothing was paid in any of these
// cases, and disbursing again sends the same batch, so no one is paid twice.
const DISBURSE_STOPS: Partial<Record<DisburseCode, { level: 'warning' | 'error'; text: string }>> = {
    approval_pending: {
        level: 'warning',
        text: 'Net pay is waiting for finance approval in Treasury. Once it is approved (with OTP), disburse again to release it.'
    },
    approval_rejected: {
        level: 'error',
        text: 'Finance rejected this payroll disbursement in Treasury. Nothing was paid. Resolve it with finance, then disburse again to request a new approval.'
    },
    approval_not_configured: {
        level: 'error',
        text: 'Treasury has no approval rule for payroll payouts, so this batch cannot be approved. Ask finance to set one up in Treasury, then disburse again.'
    },
    no_payout_account: {
        level: 'error',
        text: 'No payout account is connected in Treasury. Connect M-Pesa, Paystack or PayHero under Treasury Settings, Payments, then disburse again.'
    },
    duplicate_request: {
        level: 'warning',
        text: 'Treasury is still processing this batch. Wait a minute, then disburse again to see the result.'
    },
    not_configured: {
        level: 'error',
        text: 'Payroll is posted, but payouts are not connected to Treasury, so net pay was not sent.'
    }
};

/** The message for a disbursement Treasury refused, or undefined when it was not refused. */
export function disburseStop(data?: DisburseResult) {
    if (data?.disburse_code && DISBURSE_STOPS[data.disburse_code]) return DISBURSE_STOPS[data.disburse_code];
    // An older API without disburse_code.
    if (data?.pending_approval) return DISBURSE_STOPS.approval_pending;
    return undefined;
}

export function useDisbursePayroll() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (payload: RunTarget) => payrollApi.disburse(payload),
        onSuccess: (data: DisburseResult) => {
            qc.invalidateQueries({ queryKey: [KEY] });
            const stop = disburseStop(data);
            if (stop) {
                toast[stop.level](stop.text, { duration: 10000 });
            } else if (data?.disburse_error) {
                toast.warning(`Payroll posted, ${data.paid ?? 0} of ${data.count ?? 0} paid: ${data.disburse_error}. Disburse again to retry the rest.`, {
                    duration: 8000
                });
            } else if (data?.already_done) {
                toast.success('This payroll is already fully paid');
            } else if (data?.disbursed) {
                toast.success('Payroll disbursed');
            } else {
                toast.info('Nothing to disburse for this period');
            }
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to disburse payroll'))
    });
}

/** Put a processed period up for approval, or send an unposted run back (reject). */
export function useSubmitPayrollApproval() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ reject, ...payload }: RunTarget & { reject?: boolean }) => (reject ? payrollApi.reject(payload) : payrollApi.submitApproval(payload)),
        onSuccess: (_r, v) => {
            qc.invalidateQueries({ queryKey: [KEY] });
            toast.success(v.reject ? 'Payroll sent back for correction' : 'Payroll submitted for approval');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to update approval'))
    });
}

/** Approve or reject the run's request in the approvals engine. */
export function useDecidePayrollRun() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ requestId, approve, comment }: { requestId: string; approve: boolean; comment?: string }) => (approve ? approvalDecisionApi.approve(requestId, comment) : approvalDecisionApi.reject(requestId, comment ?? '')),
        onSuccess: (_r, v) => {
            qc.invalidateQueries({ queryKey: [KEY] });
            toast.success(v.approve ? 'Payroll approved' : 'Payroll rejected');
        },
        onError: (e) => toast.error(extractApiError(e, 'Could not record the decision'))
    });
}

/** Reverse a posted batch whose net pay has not been sent. */
export function useReversePayroll() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (payload: RunTarget) => payrollApi.reverse(payload),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [KEY] });
            toast.success('Payroll reversed. Correct the payslips and submit them for approval again.');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to reverse payroll'))
    });
}

/** Removes a run for good. */
export function useDeletePayrollRun() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (payload: RunTarget) => payrollApi.deleteRun(payload),
        onSuccess: ({ payslips, net_pay }, { payment_period }) => {
            toast.success(`Payroll of ${formatMonth(payment_period)} deleted`, { description: `${payslips === 1 ? 'One payslip' : `${payslips} payslips`} with a net pay of ${formatMoney(net_pay)}. The month can be run again.` });
        },
        onError: (e) => toast.error(extractApiError(e, 'The payroll could not be deleted')),
        onSettled: () => {
            qc.invalidateQueries({ queryKey: [KEY] });
            // The emails of these payslips are stopped with them.
            qc.invalidateQueries({ queryKey: ['pay-emails'] });
        }
    });
}

// ---- Claims ----
const CLAIMS = [KEY, 'claims'];

export function useClaims(params?: ListParams) {
    return useQuery({
        queryKey: [...CLAIMS, 'list', params ?? {}],
        queryFn: () => payrollApi.listClaims(params),
        // Keep the current rows on screen while the next search term or page loads.
        placeholderData: (prev) => prev
    });
}

/** A change to a claim or its lines. The list, the claim and its total are read again. */
function useClaimChange<V, R>(change: (vars: V) => Promise<R>, failed: string, done?: (vars: V) => string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: change,
        onSuccess: (_result, vars) => {
            qc.invalidateQueries({ queryKey: CLAIMS });
            if (done) toast.success(done(vars));
        },
        onError: (e) => toast.error(extractApiError(e, failed))
    });
}

export const useSaveClaim = () =>
    useClaimChange(
        ({ id, data }: { id?: string; data: Partial<Claim> }) => (id ? payrollApi.updateClaim(id, data) : payrollApi.createClaim(data)),
        'The claim could not be saved',
        ({ id }) => (id ? 'Claim saved' : 'Claim created')
    );

export const useDeleteClaim = () =>
    useClaimChange(
        (id: string) => payrollApi.deleteClaim(id),
        'The claim could not be deleted',
        () => 'Claim deleted'
    );

type OverBudgetBody = {
    code?: string;
    budget?: { lines?: { budget_name?: string; line_name?: string; available?: string | number; action?: string }[] };
};

export function useApproveClaim() {
    const qc = useQueryClient();
    const mutation = useMutation({
        mutationFn: ({ id, override }: { id: string; override?: boolean }) => payrollApi.approveClaim(id, override),
        onSuccess: (claim) => {
            qc.invalidateQueries({ queryKey: CLAIMS });
            toast.success('Claim approved', { description: claimPayment(claim) });
        },
        onError: (e, { id, override }) => {
            const res = (e as { response?: { status?: number; data?: OverBudgetBody } }).response;
            if (res?.status === 409 && res.data?.code === 'over_budget') {
                const lines = (res.data.budget?.lines ?? [])
                    .filter((l) => l.action === 'stop')
                    .map((l) => `${l.budget_name}: ${l.line_name} (${formatMoney(l.available)} left)`)
                    .join('; ');
                if (override) {
                    toast.error('Over budget: only an approver can approve this claim over budget.', { description: lines });
                    return;
                }
                toast.error('This claim would exceed a budget set to stop.', {
                    description: lines,
                    duration: 12000,
                    action: { label: 'Approve over budget', onClick: () => mutation.mutate({ id, override: true }) }
                });
                return;
            }
            toast.error(extractApiError(e, 'The claim could not be approved'));
        }
    });
    return mutation;
}

export function useClaim(id: string) {
    return useQuery({
        queryKey: [...CLAIMS, id],
        queryFn: () => payrollApi.getClaim(id),
        enabled: !!id
    });
}

/** The expenses of a reimbursement or other claim. */
export function useClaimItems(claimId: string) {
    return useQuery({
        queryKey: [...CLAIMS, claimId, 'items'],
        queryFn: async () => normalizeList<ClaimItem>(await payrollApi.listClaimItems(claimId)).results
    });
}

export const useAddClaimItem = (claimId: string) => useClaimChange((data: Partial<ClaimItem>) => payrollApi.createClaimItem(claimId, data), 'The expense could not be added');
export const useDeleteClaimItem = (claimId: string) => useClaimChange((itemId: string) => payrollApi.deleteClaimItem(claimId, itemId), 'The expense could not be removed');

/** The trips of a mileage claim. */
export function useMileageRoutes(claimId: string) {
    return useQuery({
        queryKey: [...CLAIMS, claimId, 'trips'],
        queryFn: async () => normalizeList<MileageRoute>(await payrollApi.listMileageRoutes(claimId)).results
    });
}

export const useAddMileageRoute = (claimId: string) => useClaimChange((data: Partial<MileageRoute>) => payrollApi.createMileageRoute(claimId, data), 'The trip could not be added');
export const useDeleteMileageRoute = (claimId: string) => useClaimChange((routeId: string) => payrollApi.deleteMileageRoute(claimId, routeId), 'The trip could not be removed');

export const useUploadClaimAttachment = (claimId: string) =>
    useClaimChange(
        (file: File) => payrollApi.uploadClaimAttachment(claimId, file),
        'The receipt could not be uploaded',
        () => 'Receipt uploaded'
    );

// ---- Payments for casual work ----
const casualPayments = makeResourceHooks<CasualPayment>('casual-payments', casualPaymentsApi, 'Payment');
export const useCasualPayments = casualPayments.useList;
export const useSaveCasualPayment = casualPayments.useSave;
export const useDeleteCasualPayment = casualPayments.useRemove;
export const useApproveCasualPayment = makeActionHook('casual-payments', casualPaymentsApi.approve, 'Payment approved. Make the bank file next.', 'Could not approve the payment');

/** Records a payment and approves it. When the approval fails the payment stays and waits for one. */
export function useCreateApprovedCasualPayment() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: async (data: Partial<CasualPayment>) => {
            const made = await casualPaymentsApi.create(data);
            try {
                await casualPaymentsApi.approve(made.id);
                return null;
            } catch (e) {
                return extractApiError(e, 'try again from the list');
            }
        },
        onSuccess: (problem) => {
            qc.invalidateQueries({ queryKey: ['casual-payments'] });
            if (problem) toast.warning(`The payment is saved but not approved: ${problem}`);
            else toast.success('Payment saved and approved. Make the bank file next.');
        },
        onError: (e) => toast.error(extractApiError(e, 'Could not save the payment'))
    });
}

// ---- Consultant WHT payment vouchers ----
export function useWhtRates() {
    return useQuery({ queryKey: [KEY, 'wht-rates'], queryFn: () => payrollApi.whtRates() });
}

export function useSaveWhtRates() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data: WhtRates) => payrollApi.saveWhtRates(data),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [KEY, 'wht-rates'] });
            toast.success('Withholding tax rates saved');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save the rates'))
    });
}

export function useConsultantVouchers(params?: ListParams) {
    return useQuery({
        queryKey: [KEY, 'consultant-vouchers', params ?? {}],
        queryFn: () => payrollApi.listConsultantVouchers(params),
        // Keep the current rows on screen while the next filter or page loads.
        placeholderData: (prev) => prev
    });
}

export function useCreateConsultantVoucher() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data: ConsultantVoucherInput) => payrollApi.createConsultantVoucher(data),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [KEY, 'consultant-vouchers'] });
            toast.success('Voucher created');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to create voucher'))
    });
}

/** Approving also sends the money. When that fails the voucher stays approved, ready for a bank file. */
export function useApproveConsultantVoucher() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: number | string) => payrollApi.approveConsultantVoucher(id),
        onSuccess: (voucher) => {
            qc.invalidateQueries({ queryKey: [KEY, 'consultant-vouchers'] });
            if (voucher.status === 'paid') toast.success('Voucher approved and paid');
            else toast.warning('Voucher approved, but not paid yet. Make the bank file to pay it.');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to approve'))
    });
}

export function useDeleteConsultantVoucher() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: number | string) => payrollApi.deleteConsultantVoucher(id),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [KEY, 'consultant-vouchers'] });
            toast.success('Voucher deleted');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to delete'))
    });
}

export function useLabourCost(month: string, enabled: boolean) {
    return useQuery({
        queryKey: [KEY, 'labour-cost', month],
        queryFn: () => payrollApi.labourCost(month),
        enabled
    });
}

// ---- Which projects pay for whom ----
const allocations = makeResourceHooks<ProjectAllocation>('project-allocations', projectAllocationsApi, 'Allocation');
export const useProjectAllocations = allocations.useList;
export const useSaveProjectAllocation = allocations.useSave;
export const useDeleteProjectAllocation = allocations.useRemove;

/** What a month's payroll applies to one employee. Always recomputed: pay, loans and switches change it. */
export function useEmployeePaySummary(employeeId: string, month?: string) {
    return useQuery({
        queryKey: [KEY, 'pay-summary', employeeId, month ?? 'current'],
        queryFn: () => payrollApi.employeePaySummary(employeeId, month),
        staleTime: 0,
        refetchOnMount: 'always'
    });
}

// ---- Salary advances, and losses and damages ----
export function usePayRecords(kind: PayRecordKind, params?: ListParams) {
    return useQuery({
        queryKey: [KEY, kind, params ?? {}],
        queryFn: () => payRecordsApi(kind).list(params)
    });
}

export function useSavePayRecord(kind: PayRecordKind) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, data }: { id?: string; data: PayRecordInput }) => (id ? payRecordsApi(kind).update(id, data) : payRecordsApi(kind).create(data)),
        onSuccess: (saved, { id }) => {
            qc.invalidateQueries({ queryKey: [KEY, kind] });
            toast.success(payRecordSaved(PAY_RECORD_KINDS[kind].one, saved, !id));
        },
        onError: (e) => toast.error(extractApiError(e, `Could not save the ${PAY_RECORD_KINDS[kind].noun}`))
    });
}

export function useDeletePayRecord(kind: PayRecordKind) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => payRecordsApi(kind).remove(id),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [KEY, kind] });
            toast.success(`${PAY_RECORD_KINDS[kind].one} deleted`);
        },
        onError: (e) => toast.error(extractApiError(e, `Could not delete the ${PAY_RECORD_KINDS[kind].noun}`))
    });
}

/** Approve a record, so payroll takes it from the next run, or decline it. */
export function useDecidePayRecord(kind: PayRecordKind) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, approve }: { id: string; approve: boolean }) => payRecordsApi(kind).decide(id, approve),
        onSuccess: (_r, { approve }) => {
            qc.invalidateQueries({ queryKey: [KEY, kind] });
            toast.success(`${PAY_RECORD_KINDS[kind].one} ${approve ? 'approved' : 'declined'}`);
        },
        onError: (e) => toast.error(extractApiError(e, 'Could not save the decision'))
    });
}
