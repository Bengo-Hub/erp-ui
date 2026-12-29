'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

import { extractApiError } from '@/lib/api/error';
import { inheritedApi, type SettingScope } from '@/lib/api/inherited';

const KEY = 'inherited-setting';

/** Loads one inherited setting. */
export function useInheritedValue<T>(path: string, scope: SettingScope = 'tenant', enabled = true) {
    return useQuery({ queryKey: [KEY, path, scope], queryFn: () => inheritedApi.get<T>(path, scope), enabled });
}

/**
 * An inherited setting with a draft to edit. `save` sends the fields that changed only, so the
 * others keep following the platform. `reset` goes back to the platform's values.
 */
export function useInheritedSetting<T extends object>(path: string, scope: SettingScope) {
    const qc = useQueryClient();
    const query = useInheritedValue<T>(path, scope);
    const [draft, setDraft] = useState<T | null>(null);
    const [loadedFrom, setLoadedFrom] = useState<typeof query.data>(undefined);
    if (query.data && query.data !== loadedFrom) {
        setLoadedFrom(query.data);
        setDraft(query.data.value);
    }
    const saved = query.data?.value;
    const changed = draft && saved ? (Object.keys(draft) as (keyof T)[]).filter((k) => JSON.stringify(draft[k]) !== JSON.stringify(saved[k])) : [];

    const done = (message: string) => () => {
        qc.invalidateQueries({ queryKey: [KEY, path] });
        toast.success(message);
    };
    const save = useMutation({
        mutationFn: () => inheritedApi.save<T>(path, scope, Object.fromEntries(changed.map((k) => [k, draft![k]])) as Partial<T>),
        onSuccess: done('Saved'),
        onError: (e) => toast.error(extractApiError(e, 'Failed to save'))
    });
    const reset = useMutation({
        mutationFn: () => inheritedApi.reset<T>(path, scope),
        onSuccess: done(scope === 'platform' ? 'Back to the built-in values' : 'Back to the platform defaults'),
        onError: (e) => toast.error(extractApiError(e, 'Failed to reset'))
    });

    return {
        query,
        draft,
        set: (patch: Partial<T>) => setDraft((d) => (d ? { ...d, ...patch } : d)),
        /** Where the saved value of a field comes from. */
        isOwn: (field: keyof T & string) => query.data?.sources[field] === 'tenant',
        customised: !!query.data?.customised,
        dirty: changed.length > 0,
        save,
        reset
    };
}
