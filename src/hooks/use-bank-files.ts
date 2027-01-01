'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { bankFilesApi, type BankFilePeople, type BankFileRequest, type BankFileTemplate } from '@/lib/api/bank-files';
import { extractApiError } from '@/lib/api/error';
import { type SettingScope } from '@/lib/api/inherited';
import { downloadBlob } from '@/lib/download';

const KEY = 'bank-files';

export const useBankFileTemplates = (scope: SettingScope = 'tenant') => useQuery({ queryKey: [KEY, 'templates', scope], queryFn: () => bankFilesApi.templates(scope) });

/** Reads the templates and the preview again after a template changed. */
export function useRefreshBankFiles() {
    const qc = useQueryClient();
    return () => {
        qc.invalidateQueries({ queryKey: [KEY] });
    };
}

export function useAddBankFileTemplate(scope: SettingScope) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data: { name: string; from: string }) => bankFilesApi.addTemplate(scope, data),
        // Wait for the list, so the new template can be opened at once.
        onSuccess: () => qc.invalidateQueries({ queryKey: [KEY, 'templates'] }),
        onError: (e) => toast.error(extractApiError(e, 'The template could not be added'))
    });
}

export function useDeleteBankFileTemplate(scope: SettingScope) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (key: string) => bankFilesApi.deleteTemplate(scope, key),
        onSuccess: () => {
            toast.success('Template deleted');
            return qc.invalidateQueries({ queryKey: [KEY, 'templates'] });
        },
        onError: (e) => toast.error(extractApiError(e, 'The template could not be deleted'))
    });
}

/** What a template makes of two made-up people, or why it is not complete yet. */
export const useBankFileSample = (template: BankFileTemplate | null) =>
    useQuery({ queryKey: [KEY, 'sample', template], queryFn: () => bankFilesApi.sample(template!), enabled: !!template, placeholderData: keepPreviousData, retry: false, staleTime: Infinity });

export const usePayingAccounts = () => useQuery({ queryKey: [KEY, 'accounts'], queryFn: bankFilesApi.accounts });

/** Saves the typed details of the paying account in Treasury, where every service reads them. */
export function useSavePayingAccount() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: bankFilesApi.saveAccount,
        // Wait for the list, so the saved account can be chosen at once.
        onSuccess: () => {
            toast.success('Saved in Treasury');
            return qc.invalidateQueries({ queryKey: [KEY, 'accounts'] });
        },
        onError: (e) => toast.error(extractApiError(e, 'The account could not be saved in Treasury'))
    });
}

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
