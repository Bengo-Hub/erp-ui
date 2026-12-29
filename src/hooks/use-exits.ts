'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { type ListParams } from '@/lib/api/drf';
import { extractApiError } from '@/lib/api/error';
import { exitsApi, type ClearanceChange, type ClearanceStatus, type ExitDetail, type ExitInput, type ExitInterview, type FinalPayInput } from '@/lib/api/exits';

const KEY = 'exits';

export function useExits(params: ListParams) {
    return useQuery({
        queryKey: [KEY, 'list', params],
        queryFn: ({ signal }) => exitsApi.list(params, signal),
        placeholderData: (prev) => prev
    });
}

export function useExitSummary() {
    return useQuery({ queryKey: [KEY, 'summary'], queryFn: () => exitsApi.summary() });
}

export function useExit(id: string) {
    return useQuery({ queryKey: [KEY, 'detail', id], queryFn: () => exitsApi.get(id), enabled: !!id });
}

/** The exit of one person that is running, if there is one. */
export function useRunningExit(employeeId: string, enabled: boolean) {
    return useQuery({
        queryKey: [KEY, 'list', { employee_id: employeeId }],
        queryFn: () => exitsApi.list({ employee_id: employeeId, limit: 20 }),
        enabled: enabled && !!employeeId,
        select: (page) => (page.data ?? []).find((x) => x.status === 'open' || x.status === 'requested') ?? null
    });
}

/** Something HR does to an exit. The answer is the exit after it, so the page shows it at once. */
type ExitStep =
    | { do: 'open'; input: ExitInput }
    | { do: 'update'; input: ExitInput }
    | { do: 'accept'; last_working_day: string }
    | { do: 'cancel'; reason: string }
    | { do: 'close' }
    | { do: 'interview'; interview: ExitInterview }
    | { do: 'add-point'; area: string; title: string }
    | { do: 'point'; pointId: string; change: ClearanceChange }
    | { do: 'remove-point'; pointId: string }
    | { do: 'charge'; pointId: string; amount: string; note: string }
    | { do: 'confirm-pay'; input: FinalPayInput }
    | { do: 'reopen-pay' };

const DONE: Record<ExitStep['do'], string> = {
    open: 'Exit started',
    update: 'Exit updated',
    accept: 'Resignation accepted',
    cancel: 'Exit cancelled',
    close: 'Marked as left',
    interview: 'Interview saved',
    'add-point': 'Point added',
    point: 'Clearance updated',
    'remove-point': 'Point removed',
    charge: 'Charge raised, payroll recovers it from the last pay',
    'confirm-pay': 'Final pay confirmed, it goes on the next payroll run',
    'reopen-pay': 'Final pay taken back from payroll'
};

function run(id: string, step: ExitStep): Promise<ExitDetail> {
    switch (step.do) {
        case 'open':
            return exitsApi.open(step.input);
        case 'update':
            return exitsApi.update(id, step.input);
        case 'accept':
            return exitsApi.accept(id, step.last_working_day);
        case 'cancel':
            return exitsApi.cancel(id, step.reason);
        case 'close':
            return exitsApi.close(id);
        case 'interview':
            return exitsApi.saveInterview(id, step.interview);
        case 'add-point':
            return exitsApi.addPoint(id, { area: step.area, title: step.title });
        case 'point':
            return exitsApi.updatePoint(step.pointId, step.change);
        case 'remove-point':
            return exitsApi.removePoint(step.pointId);
        case 'charge':
            return exitsApi.chargePoint(step.pointId, { amount: step.amount, note: step.note });
        case 'confirm-pay':
            return exitsApi.confirmPay(id, step.input);
        case 'reopen-pay':
            return exitsApi.reopenPay(id);
    }
}

/** Runs a step on the exit `id` ("" to start one). */
export function useExitStep(id = '') {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (step: ExitStep) => run(id, step),
        onSuccess: (exit, step) => {
            qc.setQueryData([KEY, 'detail', exit.id], exit);
            qc.invalidateQueries({ queryKey: [KEY, 'list'] });
            qc.invalidateQueries({ queryKey: [KEY, 'summary'] });
            qc.invalidateQueries({ queryKey: [KEY, 'proposal', exit.id] });
            if (step.do === 'close') qc.invalidateQueries({ queryKey: ['employees'] });
            toast.success(DONE[step.do]);
        },
        onError: (e) => toast.error(extractApiError(e, 'That did not work'))
    });
}

/** The final pay erp-api works out for HR to check. */
export function useFinalPayProposal(id: string, enabled: boolean) {
    return useQuery({ queryKey: [KEY, 'proposal', id], queryFn: () => exitsApi.proposal(id), enabled: enabled && !!id, staleTime: 60_000 });
}

export function useFinalPayPreview(id: string) {
    return useMutation({
        mutationFn: (input: FinalPayInput) => exitsApi.preview(id, input),
        onError: (e) => toast.error(extractApiError(e, 'Failed to work out the last payslip'))
    });
}

// ---- Self-service ----

export function useMyExit() {
    return useQuery({ queryKey: [KEY, 'mine'], queryFn: () => exitsApi.mine(), retry: false });
}

export function useResign() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (input: { last_working_day: string; reason: string }) => exitsApi.resign(input),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [KEY] });
            toast.success('Your resignation is with HR');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to send your resignation'))
    });
}

export function useWithdrawResignation() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: () => exitsApi.withdraw(),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [KEY] });
            toast.success('Resignation withdrawn');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to withdraw your resignation'))
    });
}

/** Clearance points of leavers that wait for the signed-in person. */
export function useMyClearancePoints() {
    return useQuery({ queryKey: [KEY, 'my-points'], queryFn: () => exitsApi.myPoints(), retry: false });
}

export function useAnswerClearancePoint() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ pointId, ...change }: { pointId: string; status: ClearanceStatus; note: string }) => exitsApi.answerPoint(pointId, change),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [KEY] });
            toast.success('Saved');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save the point'))
    });
}
