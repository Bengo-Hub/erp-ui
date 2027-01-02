'use client';

import { type ReactNode } from 'react';

import { type SettingEditor } from '@/components/settings/inherited-setting-card';
import { Field, Input, Switch } from '@/components/ui/form';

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

type FieldProps<T> = { editor: SettingEditor<T>; field: keyof T & string; label: string; help?: string };

/** The explanation of a field, with the way back to the platform's value when it has its own. */
export function SettingHelp<T extends object>({ editor, field, help }: Omit<FieldProps<T>, 'label'>) {
    const own = editor.canEdit && editor.isOwn(field);
    if (!help && !own) return null;
    return (
        <span className="text-xs text-muted-foreground">
            {help}{' '}
            {own && (
                <button type="button" disabled={editor.restoring} onClick={() => editor.restore(field)} className="font-semibold text-primary hover:underline disabled:opacity-60">
                    {editor.restoreLabel}
                </button>
            )}
        </span>
    );
}

/** A number of an inherited setting. */
export function SettingNumber<T extends object>({ editor, field, label, help, step = '1' }: FieldProps<T> & { step?: string }) {
    return (
        <Field
            label={
                <>
                    {label}
                    {editor.source(field)}
                </>
            }
            htmlFor={field}
            help={(help || editor.isOwn(field)) && <SettingHelp editor={editor} field={field} help={help} />}
        >
            <Input id={field} type="number" inputMode="decimal" min={0} step={step} value={String(editor.draft[field] ?? '')} disabled={!editor.canEdit} onChange={(e) => editor.set({ [field]: Number(e.target.value) } as Partial<T>)} />
        </Field>
    );
}

/** An on or off field of an inherited setting. */
export function SettingToggle<T extends object>({ editor, field, label, help }: FieldProps<T>) {
    return (
        <div className="flex items-start justify-between gap-4 sm:col-span-2">
            <div className="min-w-0">
                <label htmlFor={field} className="text-sm font-medium text-foreground">
                    {label}
                    {editor.source(field)}
                </label>
                <div className="leading-snug">
                    <SettingHelp editor={editor} field={field} help={help} />
                </div>
            </div>
            <Switch id={field} checked={!!editor.draft[field]} disabled={!editor.canEdit} onChange={(on) => editor.set({ [field]: on } as Partial<T>)} />
        </div>
    );
}
