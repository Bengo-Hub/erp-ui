'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { type ListParams, normalizeList } from '@/lib/api/drf';
import { extractApiError } from '@/lib/api/error';
import { type PayEmailEntry, type PayEmailKind, type PayEmailPreviewInput, payEmailsApi } from '@/lib/api/pay-emails';
import { handedOverText, historyQuery, type PayEmailSummary, refreshIn, releasedText, resultText } from '@/lib/pay-emails';

const KEY = 'pay-emails';
const LISTS = [KEY, 'list'];

/**
 * Where the emails of a month (or of every month) stand. This is the only call that repeats by itself,
 * and only while an email is on its way. The lists are read again when a count has changed.
 */
export function usePayEmailSummary(month: string) {
    const qc = useQueryClient();
    const queryKey = [KEY, 'summary', month];
    return useQuery({
        queryKey,
        queryFn: async (): Promise<PayEmailSummary> => {
            const { counts } = await payEmailsApi.history(historyQuery(month, { page_size: 1 }));
            const waiting = counts.scheduled ? normalizeList<PayEmailEntry>(await payEmailsApi.history(historyQuery(month, { status: 'scheduled', page_size: 500 }))).results : [];
            const before = qc.getQueryData<PayEmailSummary>(queryKey);
            if (before && JSON.stringify(before.counts) !== JSON.stringify(counts)) qc.invalidateQueries({ queryKey: LISTS });
            return { counts, waiting };
        },
        refetchInterval: (query) => refreshIn(query.state.data, Date.now())
    });
}

/** Everybody who was paid in a month. */
export function usePayEmailRecipients(month: string, params: { kind?: PayEmailKind; department_id?: string } = {}, enabled = true) {
    return useQuery({
        queryKey: [...LISTS, 'recipients', month, params],
        queryFn: () => payEmailsApi.recipients({ payment_period: month, ...params }),
        enabled
    });
}

export function usePayEmailHistory(params: ListParams) {
    return useQuery({
        queryKey: [...LISTS, 'history', params],
        queryFn: () => payEmailsApi.history(params),
        // Keep the current rows on screen while the next filter or page loads.
        placeholderData: (prev) => prev
    });
}

/** How an email would read. Nothing is sent. */
export function usePayEmailPreview(input: PayEmailPreviewInput) {
    return useQuery({
        queryKey: [KEY, 'preview', input],
        queryFn: () => payEmailsApi.preview(input),
        placeholderData: (prev) => prev,
        retry: false
    });
}

/** A change to the emails. The counts and the lists are read again, and `done` puts the answer in words. */
function usePayEmailChange<V, R>(change: (vars: V) => Promise<R>, failed: string, done?: (result: R) => string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: change,
        onSuccess: (result) => {
            if (done) toast.success(done(result));
        },
        onError: (e) => toast.error(extractApiError(e, failed)),
        // Also after a refusal: the page was behind.
        onSettled: () => {
            qc.invalidateQueries({ queryKey: [KEY] });
            // The list of vouchers marks the ones that were emailed.
            qc.invalidateQueries({ queryKey: ['payroll', 'consultant-vouchers'] });
        }
    });
}

/** The answer is shown by the dialog that sends. Papers with a list of their own, such as the tax cards, have their own `sender`. */
export const useSendPayEmails = (sender = payEmailsApi.send) => usePayEmailChange(sender, 'The emails could not be sent');
export const useSendWaitingPayEmails = () => usePayEmailChange(payEmailsApi.sendNow, 'The waiting emails could not be sent', (r) => releasedText(r.released));
export const useHandOverPapers = () => usePayEmailChange(payEmailsApi.handOver, 'The papers could not be marked', (r) => handedOverText(r.marked));
export const useSavePayEmailAddress = () => usePayEmailChange(payEmailsApi.setAddress, 'The address could not be saved', () => 'Address saved');
export const useStopPayEmail = () => usePayEmailChange(payEmailsApi.cancel, 'The email could not be stopped', () => 'The email does not go out');
export const useResendPayEmail = () =>
    usePayEmailChange(
        async (id: string) => {
            const result = await payEmailsApi.resend(id);
            if (!result.scheduled) throw new Error(`The email was not sent again. ${result.left[0]?.reason ?? ''}`.trim());
            return result;
        },
        'The email could not be sent again',
        resultText
    );
