'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { type ListParams } from '@/lib/api/drf';
import { extractApiError } from '@/lib/api/error';
import { grievancesApi, type GrievanceAction, type GrievanceInput } from '@/lib/api/grievances';

const KEY = 'grievances';

export function useGrievances(params: ListParams) {
    return useQuery({
        queryKey: [KEY, 'list', params],
        queryFn: ({ signal }) => grievancesApi.list(params, signal),
        placeholderData: (prev) => prev
    });
}

export function useGrievanceSummary() {
    return useQuery({ queryKey: [KEY, 'summary'], queryFn: () => grievancesApi.summary() });
}

/** The grievances the signed-in person raised, or was asked to look into. */
export function useMyGrievances(which: 'mine' | 'assigned', params: ListParams) {
    return useQuery({
        queryKey: [KEY, which, params],
        queryFn: () => grievancesApi[which](params),
        placeholderData: (prev) => prev,
        retry: false
    });
}

export function useGrievance(id: string) {
    return useQuery({ queryKey: [KEY, 'detail', id], queryFn: () => grievancesApi.get(id), enabled: !!id, retry: false });
}

export function useRaiseGrievance() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (input: GrievanceInput) => grievancesApi.raise(input),
        onSuccess: () => qc.invalidateQueries({ queryKey: [KEY] }),
        onError: (e) => toast.error(extractApiError(e, 'Failed to send the grievance'))
    });
}

const DONE: Record<GrievanceAction['do'], string> = {
    note: 'Note added',
    assign: 'Handler set',
    resolve: 'Answer sent',
    close: 'Grievance closed',
    appeal: 'Appeal sent to HR',
    withdraw: 'Grievance withdrawn',
    disciplinary: 'Disciplinary record opened'
};

export function useGrievanceAction(id: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (action: GrievanceAction) => grievancesApi.act(id, action),
        onSuccess: (detail, action) => {
            qc.setQueryData([KEY, 'detail', id], detail);
            for (const part of ['list', 'summary', 'mine', 'assigned']) qc.invalidateQueries({ queryKey: [KEY, part] });
            toast.success(DONE[action.do]);
        },
        onError: (e) => toast.error(extractApiError(e, 'That did not work'))
    });
}
