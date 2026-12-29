'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { extractApiError } from '@/lib/api/error';
import { workforceApi, type KeyJobInput, type PositionInput, type PositionStatus } from '@/lib/api/workforce';

/** A mutation that refreshes `key`; `done` turns its answer into the message shown. */
function useChange<I, R>(key: string, call: (input: I) => Promise<R>, done: (result: R, input: I) => string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: call,
        onSuccess: (result, input) => {
            qc.invalidateQueries({ queryKey: [key] });
            toast.success(done(result, input));
        },
        onError: (e) => toast.error(extractApiError(e, 'That did not work'))
    });
}

export function useHeadcountPlan(year: number) {
    return useQuery({ queryKey: ['headcount', year], queryFn: () => workforceApi.plan(year), placeholderData: (prev) => prev });
}

/** Not under 'headcount': a change of the plan does not change the budget. */
export function useSalaryBudget(year: number) {
    return useQuery({ queryKey: ['salary-budget', year], queryFn: () => workforceApi.salaryBudget(year) });
}

export const useSavePosition = () =>
    useChange<{ id?: string; input: PositionInput }, unknown>(
        'headcount',
        ({ id, input }) => (id ? workforceApi.updatePosition(id, input) : workforceApi.addPosition(input)),
        (_r, { id }) => (id ? 'Line updated, it is a draft again' : 'Line added')
    );

export const useRemovePosition = () => useChange('headcount', (id: string) => workforceApi.removePosition(id), () => 'Line removed');

export const useSetPositionStatus = () =>
    useChange(
        'headcount',
        ({ ids, status }: { ids: string[]; status: PositionStatus }) => workforceApi.setStatus(ids, status),
        (_r, { status }) => ({ approved: 'Plan approved', frozen: 'Put on hold', draft: 'Back to draft' })[status]
    );

export const useCopyHeadcountYear = () =>
    useChange(
        'headcount',
        ({ from, to }: { from: number; to: number }) => workforceApi.copyYear(from, to),
        ({ copied }) => `${copied} ${copied === 1 ? 'line' : 'lines'} copied as a draft`
    );

export function useKeyJobs() {
    return useQuery({ queryKey: ['succession'], queryFn: () => workforceApi.keyJobs() });
}

export const useSaveKeyJob = () =>
    useChange(
        'succession',
        ({ id, input }: { id?: string; input: KeyJobInput }) => (id ? workforceApi.updateKeyJob(id, input) : workforceApi.addKeyJob(input)),
        () => 'Key job saved'
    );

export const useRemoveKeyJob = () => useChange('succession', (id: string) => workforceApi.removeKeyJob(id), () => 'Key job removed');
