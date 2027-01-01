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
    /** Badge that says whether a field follows the platform. */
    source: (field: keyof T & string) => ReactNode;
    /** Whether the saved value of a field is their own. */
    isOwn: (field: keyof T & string) => boolean;
    /** Takes one field back to the platform's value and keeps the others. */
    restore: (field: keyof T & string) => void;
    restoring: boolean;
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
    const { query, draft, set, isOwn, customised, dirty, save, reset, restore } = useInheritedSetting<T>(path, scope);
    const stop = draft && dirty ? problem?.(draft) : null;
    const own = scope === 'platform' ? 'Changed' : 'Customised';
    const inherited = scope === 'platform' ? 'Built in' : 'Platform default';
    const source = (field: keyof T & string) => (
        <Badge variant={isOwn(field) ? 'warning' : 'outline'} className="ml-2">
            {isOwn(field) ? own : inherited}
        </Badge>
    );
    return (
        <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
                <div className="max-w-3xl">
                    <h3 className="text-sm font-bold text-foreground">{title}</h3>
                    <p className="text-xs text-muted-foreground">{description}</p>
                </div>
                <Badge variant={customised ? 'warning' : 'outline'}>{customised ? own : inherited}</Badge>
            </div>
            {query.error ? (
                <ErrorState error={query.error} onRetry={query.refetch} />
            ) : !draft ? (
                <LoadingState />
            ) : (
                <div className="space-y-4 p-4">
                    {children({ draft, set, canEdit, source, isOwn, restore: (field) => restore.mutate(field), restoring: restore.isPending })}
                    {stop && (
                        <p role="alert" className="text-sm text-destructive">
                            {stop}
                        </p>
                    )}
                    {canEdit && (
                        <div className="flex flex-wrap gap-2">
                            <Button size="sm" onClick={() => save.mutate()} disabled={!dirty || !!stop || save.isPending || restore.isPending}>
                                {save.isPending ? 'Saving' : 'Save'}
                            </Button>
                            {customised && (
                                <Button size="sm" variant="outline" onClick={() => reset.mutate()} disabled={reset.isPending}>
                                    <RotateCcw className="mr-1.5 size-4" /> {scope === 'platform' ? 'Reset to built in' : 'Reset to platform default'}
                                </Button>
                            )}
                        </div>
                    )}
                </div>
            )}
        </Card>
    );
}
