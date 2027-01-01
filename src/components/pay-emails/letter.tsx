'use client';

import { useDebouncedValue } from '@bengo-hub/shared-ui-lib/search';
import { Paperclip } from 'lucide-react';

import { ErrorState, LoadingState } from '@/components/ui/states';
import { usePayEmailPreview } from '@/hooks/use-pay-emails';
import { type PayEmailPreviewInput, type WrittenPayEmail } from '@/lib/api/pay-emails';
import { cn } from '@/lib/utils';

const TYPING_PAUSE_MS = 400;

/** An email as the person reads it. Everything is plain text. */
function Letter({ subject, message, letter }: WrittenPayEmail) {
    const paragraphs = message.split(/\n\s*\n/).filter((p) => p.trim());
    return (
        <article aria-label="The email" className="space-y-4 break-words rounded-lg border border-border bg-background p-4 text-sm text-foreground">
            <p className="border-b border-border pb-3 text-xs text-muted-foreground">
                Subject: <span className="font-semibold text-foreground">{subject}</span>
            </p>
            {letter.heading && <p className="text-base font-bold">{letter.heading}</p>}
            {letter.greeting && <p>{letter.greeting}</p>}
            {paragraphs.map((text, i) => (
                <p key={i} className="whitespace-pre-line">
                    {text.trim()}
                </p>
            ))}
            {!!letter.facts?.length && (
                <dl className="divide-y divide-border rounded-lg border border-border">
                    {letter.facts.map((fact) => (
                        <div key={fact.label} className="flex justify-between gap-4 px-3 py-2">
                            <dt className="text-muted-foreground">{fact.label}</dt>
                            <dd className="text-right font-medium">{fact.value}</dd>
                        </div>
                    ))}
                </dl>
            )}
            {!!letter.files?.length && (
                <ul aria-label="Attached files" className="space-y-1">
                    {letter.files.map((file) => (
                        <li key={file} className="flex items-center gap-2">
                            <Paperclip className="size-4 shrink-0 text-muted-foreground" aria-hidden /> {file}
                        </li>
                    ))}
                </ul>
            )}
            <div>
                {letter.closing && <p>{letter.closing}</p>}
                {letter.sign_name && <p className="font-semibold">{letter.sign_name}</p>}
                {letter.sign_role && <p className="text-muted-foreground">{letter.sign_role}</p>}
            </div>
            {letter.note && <p className="border-t border-border pt-3 text-xs text-muted-foreground">{letter.note}</p>}
        </article>
    );
}

/** How an email would read, asked again shortly after the last key. Nothing is sent. */
export function PayEmailPreview({ input }: { input: PayEmailPreviewInput }) {
    // As text, so the same input in a new object does not start the pause again.
    const asked = JSON.stringify(input);
    const settled = useDebouncedValue(asked, TYPING_PAUSE_MS);
    const { data, error, refetch, isFetching } = usePayEmailPreview(JSON.parse(settled) as PayEmailPreviewInput);
    if (error) return <ErrorState error={error} onRetry={refetch} />;
    if (!data) return <LoadingState label="Writing the email…" />;
    const behind = isFetching || asked !== settled;
    return (
        <div aria-busy={behind} className={cn('transition-opacity', behind && 'opacity-60')}>
            <Letter {...data} />
        </div>
    );
}
