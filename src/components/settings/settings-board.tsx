'use client';

import { ArrowRight, RotateCcw, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { type ReactNode } from 'react';

import { useSettingEditor, type SettingEditor } from '@/components/settings/inherited-setting-card';
import { Badge, Button, Card } from '@/components/ui/base';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { type SettingScope } from '@/lib/api/inherited';

export interface BoardSection<T> {
    title: string;
    description: string;
    icon: LucideIcon;
    /** The page where the things these rules are about are set up, below the organisation. */
    page?: { label: string; to: string };
    fields: (editor: SettingEditor<T>) => ReactNode;
}

/**
 * One inherited setting with many fields, as a card for each subject over the whole width of the
 * page. Changes are saved together from a bar that stays in view while something is not saved.
 */
export function SettingsBoard<T extends object>({
    path,
    scope,
    canEdit,
    title,
    description,
    problem,
    sections
}: {
    path: string;
    scope: SettingScope;
    canEdit: boolean;
    /** Left out where the page already has the title. */
    title?: string;
    description: string;
    problem?: (draft: T) => string | null;
    sections: BoardSection<T>[];
}) {
    const orgSlug = useParams()?.orgSlug as string;
    const { query, editor, stop, customised, changed, save, reset, discard, names } = useSettingEditor<T>({ path, scope, canEdit, problem });

    if (query.error) return <ErrorState error={query.error} onRetry={query.refetch} />;
    if (!editor) return <LoadingState />;
    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                    {title && <h2 className="text-lg font-semibold text-foreground">{title}</h2>}
                    <p className="text-sm text-muted-foreground">
                        {description} {customised ? `What is marked ${names.own} is ${scope === 'platform' ? 'not the built-in value' : 'your own'}; the rest follows ${names.source}.` : `Everything follows ${names.source} now.`}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={customised ? 'warning' : 'outline'}>{customised ? names.own : names.inherited}</Badge>
                    {canEdit && customised && (
                        <Button size="sm" variant="outline" onClick={() => reset.mutate()} disabled={reset.isPending}>
                            <RotateCcw className="mr-1.5 size-4" aria-hidden /> {names.reset}
                        </Button>
                    )}
                </div>
            </div>

            <div className="gap-4 xl:columns-2 min-[1800px]:columns-3">
                {sections.map(({ title: name, description: about, icon: Icon, page, fields }) => (
                    <Card key={name} className="mb-4 break-inside-avoid">
                        <section aria-label={name}>
                            <div className="flex items-start gap-3 border-b border-border p-4">
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                    <Icon className="size-4" aria-hidden />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <h3 className="text-sm font-bold text-foreground">{name}</h3>
                                    <p className="text-xs text-muted-foreground">{about}</p>
                                </div>
                                {page && scope === 'tenant' && (
                                    <Link href={`/${orgSlug}${page.to}`} className="inline-flex min-h-9 shrink-0 items-center gap-1 text-xs font-semibold text-primary hover:underline">
                                        {page.label} <ArrowRight className="size-3.5" aria-hidden />
                                    </Link>
                                )}
                            </div>
                            <div className="grid gap-4 p-4 sm:grid-cols-2">{fields(editor)}</div>
                        </section>
                    </Card>
                ))}
            </div>

            {canEdit && changed > 0 && (
                <div role="region" aria-label="Changes not saved yet" className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 shadow-lg">
                    <p role="status" className={stop ? 'text-sm text-destructive' : 'text-sm text-foreground'}>
                        {stop ?? `${changed} ${changed === 1 ? 'change' : 'changes'} not saved yet`}
                    </p>
                    <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={discard} disabled={save.isPending}>
                            Undo
                        </Button>
                        <Button size="sm" onClick={() => save.mutate()} disabled={!!stop || save.isPending || editor.restoring}>
                            {save.isPending ? 'Saving' : 'Save'}
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}
