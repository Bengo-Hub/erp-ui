'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { extractApiError } from '@/lib/api/error';
import { inheritedApi, type SettingScope } from '@/lib/api/inherited';
import { changedFields, ownFieldsBut, pickFields } from '@/lib/inherited';

const KEY = 'inherited-setting';

const without = <T extends object>(fields: Partial<T>, field: keyof T) => pickFields(fields, (key) => key !== field);

/** Loads one inherited setting. */
export function useInheritedValue<T>(path: string, scope: SettingScope = 'tenant', enabled = true) {
    return useQuery({ queryKey: [KEY, path, scope], queryFn: () => inheritedApi.get<T>(path, scope), enabled });
}

/**
 * An inherited setting with a draft to edit. `save` sends the fields that changed only, so the
 * others keep following the platform. `reset` goes back to the platform's values, `restore` does that
 * for one field.
 */
export function useInheritedSetting<T extends object>(path: string, scope: SettingScope) {
    const qc = useQueryClient();
    const query = useInheritedValue<T>(path, scope);
    const saved = query.data?.value;
    // What was typed and is not saved yet, over the saved values.
    const [typed, setTyped] = useState<Partial<T>>({});
    const draft = useMemo(() => (saved ? { ...saved, ...typed } : null), [saved, typed]);
    const changes: Partial<T> = saved && draft ? changedFields(saved, draft) : {};

    const reload = () => qc.invalidateQueries({ queryKey: [KEY, path] });

    const save = useMutation({
        mutationFn: async () => {
            const sent: Partial<T> = changes;
            await inheritedApi.save<T>(path, scope, sent);
            return sent;
        },
        // The draft keeps what was sent until the saved values are read again, and what was typed since.
        onSuccess: async (sent) => {
            await reload();
            setTyped((now) => pickFields(now, (key) => now[key] !== sent[key]));
            toast.success('Saved');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save'))
    });
    const reset = useMutation({
        mutationFn: () => inheritedApi.reset<T>(path, scope),
        onSuccess: async () => {
            await reload();
            setTyped({});
            toast.success(scope === 'platform' ? 'Back to the built-in values' : 'Back to the platform defaults');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to reset'))
    });
    const restore = useMutation({
        // The API gives up a whole setting at once, so the other values of the company are stored again.
        mutationFn: async (field: keyof T & string) => {
            const others = query.data ? ownFieldsBut(query.data, field) : {};
            await inheritedApi.reset<T>(path, scope);
            if (!Object.keys(others).length) return;
            try {
                await inheritedApi.save<T>(path, scope, others);
            } catch {
                setTyped((now) => without({ ...others, ...now }, field));
                throw new Error('Your other changes of this setting were not stored again. Press Save to keep them.');
            }
        },
        onSuccess: async (_result, field) => {
            await reload();
            setTyped((now) => without(now, field));
            toast.success(scope === 'platform' ? 'Back to the built-in value' : 'Back to the platform default');
        },
        onError: (e) => {
            reload();
            toast.error(extractApiError(e, 'Failed to reset'));
        }
    });

    return {
        query,
        draft,
        set: (patch: Partial<T>) => setTyped((now) => ({ ...now, ...patch })),
        /** Where the saved value of a field comes from. */
        isOwn: (field: keyof T & string) => query.data?.sources[field] === 'tenant',
        customised: !!query.data?.customised,
        /** How many fields differ from what is saved. */
        changed: Object.keys(changes).length,
        /** Forgets what was typed and not saved. */
        discard: () => setTyped({}),
        save,
        reset,
        /** Takes one field back to the platform's value and keeps the others. */
        restore
    };
}
