'use client';

import { type ReactNode } from 'react';

import { type SettingEditor } from '@/components/settings/inherited-setting-card';
import { Switch } from '@/components/ui/form';

/** A group of fields inside a settings card. */
export function SettingSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
    return (
        <section className="space-y-3 border-t border-border pt-4 first:border-t-0 first:pt-0">
            <div>
                <h4 className="text-sm font-bold text-foreground">{title}</h4>
                <p className="text-xs text-muted-foreground">{description}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">{children}</div>
        </section>
    );
}

/** An on or off field of an inherited setting. */
export function SettingToggle<T extends object>({ editor, field, label, help }: { editor: SettingEditor<T>; field: keyof T & string; label: string; help?: string }) {
    return (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-border px-3 py-2.5 sm:col-span-2">
            <div>
                <label htmlFor={field} className="text-sm font-medium text-foreground">
                    {label}
                    {editor.source(field)}
                </label>
                {help && <p className="text-xs text-muted-foreground">{help}</p>}
            </div>
            <Switch id={field} checked={!!editor.draft[field]} disabled={!editor.canEdit} onChange={(on) => editor.set({ [field]: on } as Partial<T>)} />
        </div>
    );
}
