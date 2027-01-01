'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { type ListParams } from '@/lib/api/drf';
import { extractApiError } from '@/lib/api/error';
import { type PersonMonths, taxCardsApi } from '@/lib/api/tax-cards';

/** Under the key of the emails about pay, so a card is read again when its email changes. */
const KEY = ['pay-emails', 'list', 'tax-cards'];

/** HR's list of a year. */
export function useTaxCards(year: string, params: ListParams) {
    return useQuery({
        queryKey: [...KEY, year, params],
        queryFn: () => taxCardsApi.list(year, params),
        placeholderData: (prev) => prev
    });
}

/** The card of one person. */
export function useTaxCard(employeeId: string, year: string) {
    return useQuery({ queryKey: [...KEY, 'one', employeeId, year], queryFn: () => taxCardsApi.one(employeeId, year), enabled: !!employeeId });
}

/** The card of the person who is signed in. */
export function useMyTaxCard(year: string) {
    return useQuery({ queryKey: [...KEY, 'mine', year], queryFn: () => taxCardsApi.mine(year), placeholderData: (prev) => prev, retry: false });
}

export function useSaveTaxCardMonths(year: number) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (people: PersonMonths[]) => taxCardsApi.saveMonths(year, people),
        onSuccess: (_, people) => {
            toast.success(people.length === 1 ? 'The months are saved' : `The month is saved for ${people.length} people`);
            qc.invalidateQueries({ queryKey: KEY });
        },
        onError: (e) => toast.error(extractApiError(e, 'The months could not be saved'))
    });
}

export function useMarkTaxReturnFiled() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ year, filed }: { year: number; filed: boolean }) => taxCardsApi.markFiled(year, filed),
        onSuccess: ({ year, filed }) => {
            toast.success(filed ? `Your ${year} return is marked as filed` : `Your ${year} return is open again`);
            qc.invalidateQueries({ queryKey: KEY });
        },
        onError: (e) => toast.error(extractApiError(e, 'That could not be saved'))
    });
}
