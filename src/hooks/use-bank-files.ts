'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { bankFilesApi, type BankFilePeople, type BankFileRequest } from '@/lib/api/bank-files';
import { extractApiError } from '@/lib/api/error';
import { downloadBlob } from '@/lib/download';

const KEY = 'bank-files';

export const useBankFileTemplates = () => useQuery({ queryKey: [KEY, 'templates'], queryFn: bankFilesApi.templates });

export const usePayingAccounts = () => useQuery({ queryKey: [KEY, 'accounts'], queryFn: bankFilesApi.accounts });

/** Who the file pays and who not. It is always asked again, because people and approvals change. */
export function useBankFilePreview(request: BankFileRequest | null, people: BankFilePeople) {
    return useQuery({
        queryKey: [KEY, 'preview', request, people],
        queryFn: () => bankFilesApi.preview(request!, people),
        enabled: !!request,
        placeholderData: keepPreviousData,
        staleTime: 0
    });
}

export function useDownloadBankFile() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (v: { request: BankFileRequest; people: BankFilePeople; total: string }) => bankFilesApi.download(v.request, v.people, v.total),
        onSuccess: ({ blob, fileName }) => downloadBlob(blob, fileName),
        onError: (e) => toast.error(extractApiError(e, 'The file could not be made')),
        // After a refusal the list is out of date, after a download the payments are in a file.
        onSettled: () => {
            qc.invalidateQueries({ queryKey: [KEY, 'preview'] });
            qc.invalidateQueries({ queryKey: [KEY, 'accounts'] });
        }
    });
}
