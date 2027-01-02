'use client';

import { RotateCcw } from 'lucide-react';
import { type ReactNode } from 'react';

import { Badge, Button, Card } from '@/components/ui/base';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useInheritedSetting } from '@/hooks/use-inherited-setting';
import { type SettingScope } from '@/lib/api/inherited';

export interface SettingEditor<T> {
    draft: T;
    set: (patch: Partial<T>) => void;
    canEdit: boolean;
    /** Badge on a field that has its own value. What has none follows the platform. */
    source: (field: keyof T & string) => ReactNode;
    /** Whether the saved value of a field is their own. */
    isOwn: (field: keyof T & string) => boolean;
    /** Takes one field back to the platform's value and keeps the others. */
    restore: (field: keyof T & string) => void;
    restoring: boolean;
    /** Link text for `restore`. */
    restoreLabel: string;
}

/** Loads an inherited setting to edit: the editor for its fields, and what saves or resets it. */
export function useSettingEditor<T extends object>({ path, scope, canEdit, problem }: { path: string; scope: SettingScope; canEdit: boolean; problem?: (draft: T) => string | null }) {
    const { draft, set, isOwn, restore, ...setting } = useInheritedSetting<T>(path, scope);
    const names =
        scope === 'platform'
            ? { own: 'Changed', inherited: 'Built in', source: 'the built-in values', reset: 'Reset to built in', restore: 'Use the built-in value' }
            : { own: 'Customised', inherited: 'Platform default', source: 'the platform', reset: 'Reset to platform default', restore: 'Use the platform default' };
    const editor: SettingEditor<T> | null = draft && {
        draft,
        set,
        canEdit,
        source: (field) =>
            isOwn(field) && (
                <Badge variant="warning" className="ml-2">
                    {names.own}
                </Badge>
            ),
        isOwn,
        restore: (field) => restore.mutate(field),
        restoring: restore.isPending,
        restoreLabel: names.restore
    };
    return { ...setting, editor, names, stop: draft && setting.changed > 0 ? (problem?.(draft) ?? null) : null };
}

/**
 * Card around one inherited setting: loads it, shows where it comes from, saves the fields that
 * changed and resets to the platform's values. The caller draws the fields.
 */
export function InheritedSettingCard<T extends object>({
    path,
    scope,
    canEdit,
    title,
    description,
    problem,
    children
}: {
    path: string;
    scope: SettingScope;
    canEdit: boolean;
    title: string;
    description: string;
    /** What keeps the draft from being saved, in words. */
    problem?: (draft: T) => string | null;
    children: (editor: SettingEditor<T>) => ReactNode;
}) {
    const { query, editor, stop, customised, changed, save, reset, names } = useSettingEditor<T>({ path, scope, canEdit, problem });
    return (
        <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
                <div className="max-w-3xl">
                    <h3 className="text-sm font-bold text-foreground">{title}</h3>
                    <p className="text-xs text-muted-foreground">{description}</p>
                </div>
                <Badge variant={customised ? 'warning' : 'outline'}>{customised ? names.own : names.inherited}</Badge>
            </div>
            {query.error ? (
                <ErrorState error={query.error} onRetry={query.refetch} />
            ) : !editor ? (
                <LoadingState />
            ) : (
                <div className="space-y-4 p-4">
                    {children(editor)}
                    {stop && (
                        <p role="alert" className="text-sm text-destructive">
                            {stop}
                        </p>
                    )}
                    {canEdit && (
                        <div className="flex flex-wrap gap-2">
                            <Button size="sm" onClick={() => save.mutate()} disabled={!changed || !!stop || save.isPending || editor.restoring}>
                                {save.isPending ? 'Saving' : 'Save'}
                            </Button>
                            {customised && (
                                <Button size="sm" variant="outline" onClick={() => reset.mutate()} disabled={reset.isPending}>
                                    <RotateCcw className="mr-1.5 size-4" /> {names.reset}
                                </Button>
                            )}
                        </div>
                    )}
                </div>
            )}
        </Card>
    );
}
