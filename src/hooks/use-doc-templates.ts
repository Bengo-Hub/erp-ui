'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { docTemplatesApi, type CreateShareInput, type OfficerPay, type SettingScope, type SharingSettings, type ShareTargetType } from '@/lib/api/doc-templates';
import { extractApiError } from '@/lib/api/error';

const KEY = ['doc-settings'] as const;

/* ---- Officer pay policy ---- */
export function useOfficerPay(scope: SettingScope) {
    return useQuery({ queryKey: [...KEY, 'officer-pay', scope], queryFn: () => docTemplatesApi.getOfficerPay(scope) });
}

export function useSaveOfficerPay(scope: SettingScope) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (patch: Partial<OfficerPay>) => docTemplatesApi.saveOfficerPay(scope, patch),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [...KEY, 'officer-pay'] });
            toast.success('Officer pay policy saved');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save the officer pay policy'))
    });
}

export function useResetOfficerPay(scope: SettingScope) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: () => docTemplatesApi.resetOfficerPay(scope),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [...KEY, 'officer-pay'] });
            toast.success('Officer pay policy reset to the platform default');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to reset the officer pay policy'))
    });
}

/* ---- Share-link defaults ---- */
export function useSharingSettings(scope: SettingScope) {
    return useQuery({ queryKey: [...KEY, 'sharing', scope], queryFn: () => docTemplatesApi.getSharing(scope) });
}

export function useSaveSharingSettings(scope: SettingScope) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (patch: Partial<SharingSettings>) => docTemplatesApi.saveSharing(scope, patch),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [...KEY, 'sharing'] });
            toast.success('Sharing settings saved');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save the sharing settings'))
    });
}

export function useResetSharingSettings(scope: SettingScope) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: () => docTemplatesApi.resetSharing(scope),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [...KEY, 'sharing'] });
            toast.success('Sharing settings reset to the platform default');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to reset the sharing settings'))
    });
}

/* ---- Templates ---- */
export function useDocumentTemplates(scope: SettingScope) {
    return useQuery({ queryKey: [...KEY, 'templates', scope], queryFn: () => docTemplatesApi.listTemplates(scope) });
}

export function useSaveDocumentTemplate(scope: SettingScope) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ key, title, body_html }: { key: string; title: string; body_html: string }) => docTemplatesApi.saveTemplate(scope, key, { title, body_html }),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [...KEY, 'templates'] });
            toast.success('Template saved');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save the template'))
    });
}

export function useResetDocumentTemplate(scope: SettingScope) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (key: string) => docTemplatesApi.resetTemplate(scope, key),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [...KEY, 'templates'] });
            toast.success('Template reset to the platform default');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to reset the template'))
    });
}

/* ---- Share links ---- */
export function useDocumentShares(targetType: ShareTargetType, targetId: string, enabled = true) {
    return useQuery({
        queryKey: [...KEY, 'shares', targetType, targetId],
        queryFn: () => docTemplatesApi.listShares(targetType, targetId),
        enabled: enabled && !!targetId
    });
}

export function useCreateShare() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (input: CreateShareInput) => docTemplatesApi.createShare(input),
        onSuccess: (_, input) => {
            qc.invalidateQueries({ queryKey: [...KEY, 'shares', input.target_type, input.target_id] });
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to create the share link'))
    });
}

export function useRevokeShare(targetType: ShareTargetType, targetId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => docTemplatesApi.revokeShare(id),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [...KEY, 'shares', targetType, targetId] });
            toast.success('Link revoked');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to revoke the link'))
    });
}
