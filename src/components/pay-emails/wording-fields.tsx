'use client';

import { useId, useRef } from 'react';

import { Field, Input, Textarea } from '@/components/ui/form';
import { type PayEmailKind } from '@/lib/api/pay-emails';
import { type EmailWording, placeholderHint, placeholdersOf } from '@/lib/pay-email-kinds';
import { MAX_MESSAGE, MAX_SUBJECT } from '@/lib/pay-email-settings';

/** Subject and message of an email, with the words that are filled in for each person. */
export function WordingFields({
    value,
    onChange,
    kind,
    standard,
    disabled
}: {
    value: EmailWording;
    onChange: (value: EmailWording) => void;
    kind: PayEmailKind;
    /** What is used where a field stays empty. */
    standard?: EmailWording;
    disabled?: boolean;
}) {
    const id = useId();
    const subject = useRef<HTMLInputElement>(null);
    const message = useRef<HTMLTextAreaElement>(null);
    // The field the cursor was in last: a placeholder goes there.
    const last = useRef<keyof EmailWording>('message');
    const hint = placeholderHint(value);

    const insert = (code: string) => {
        const field = last.current;
        const element = field === 'subject' ? subject.current : message.current;
        const text = value[field];
        const from = element?.selectionStart ?? text.length;
        onChange({ ...value, [field]: text.slice(0, from) + code + text.slice(element?.selectionEnd ?? from) });
        // The cursor goes behind the new word once the field shows it.
        requestAnimationFrame(() => {
            element?.focus();
            element?.setSelectionRange(from + code.length, from + code.length);
        });
    };

    return (
        <div className="space-y-3">
            <Field label="Subject" htmlFor={`${id}-subject`}>
                <Input
                    ref={subject}
                    id={`${id}-subject`}
                    value={value.subject}
                    maxLength={MAX_SUBJECT}
                    placeholder={standard?.subject}
                    disabled={disabled}
                    onFocus={() => (last.current = 'subject')}
                    onChange={(e) => onChange({ ...value, subject: e.target.value })}
                />
            </Field>
            <Field label="Message" htmlFor={`${id}-message`} help="An empty line starts a new paragraph. Greeting, attached files and signature are added by themselves.">
                <Textarea
                    ref={message}
                    id={`${id}-message`}
                    rows={7}
                    value={value.message}
                    maxLength={MAX_MESSAGE}
                    placeholder={standard?.message}
                    disabled={disabled}
                    onFocus={() => (last.current = 'message')}
                    onChange={(e) => onChange({ ...value, message: e.target.value })}
                />
            </Field>
            {!disabled && (
                <div role="group" aria-label="Words that are filled in for each person" className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    Insert
                    {placeholdersOf(kind).map((p) => (
                        <button
                            key={p.code}
                            type="button"
                            title={p.code}
                            onClick={() => insert(p.code)}
                            className="min-h-7 rounded-full border border-border px-2.5 text-foreground hover:bg-accent/10 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        >
                            {p.label}
                        </button>
                    ))}
                </div>
            )}
            {hint && (
                <p role="status" className="text-xs text-amber-700 dark:text-amber-400">
                    {hint}
                </p>
            )}
        </div>
    );
}
