'use client';

import { useId } from 'react';

import { PayEmailPreview } from '@/components/pay-emails/letter';
import { WordingFields } from '@/components/pay-emails/wording-fields';
import { Button, Card } from '@/components/ui/base';
import { Field, Select } from '@/components/ui/form';
import { type PayEmailRecipient } from '@/lib/api/pay-emails';
import { type EmailTextInfo, type EmailWording, kindLabel, textKeyOf } from '@/lib/pay-email-kinds';
import { type PayEmailSettings, textOf, textProblem } from '@/lib/pay-email-settings';

const PERSON = 'person';

/**
 * The text that goes with the papers, and how the email reads for somebody of the list or for one kind of
 * email. An empty text takes the wording of the company.
 */
export function TextPanel({
    texts,
    setting,
    shown,
    onShow,
    person,
    text,
    onText,
    canManage
}: {
    /** The wordings of the company to look at. */
    texts: EmailTextInfo[];
    setting: PayEmailSettings;
    /** Key of the wording on show, or nothing while a person is. */
    shown: string;
    onShow: (key: string) => void;
    /** Somebody of the list whose email is on show. */
    person: PayEmailRecipient | null;
    text: EmailWording;
    onText: (text: EmailWording) => void;
    canManage: boolean;
}) {
    const id = useId();
    const info = texts.find((t) => t.key === shown) ?? texts[0];
    const kind = person?.kind ?? info.kind;
    const key = person ? textKeyOf(person.kind, person.employment_type) : info.key;
    // Not there when the API does not know a wording of its own for this kind yet.
    const standard: EmailWording | undefined = textOf(setting, key);
    const own = !!(text.subject.trim() || text.message.trim());
    const problem = textProblem(text, true);

    return (
        <Card>
            <div className="border-b border-border p-4">
                <h2 className="text-sm font-bold text-foreground">Text and preview</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Leave the text empty to use the wording of the company, which is different for each kind of email.</p>
            </div>
            <div className="space-y-4 p-4">
                <Field label="Show the email for" htmlFor={`${id}-shown`}>
                    <Select id={`${id}-shown`} value={person ? PERSON : info.key} onChange={(e) => onShow(e.target.value)}>
                        {person && (
                            <option value={PERSON}>
                                {person.name}, {kindLabel(person.kind).toLowerCase()}
                            </option>
                        )}
                        {texts.map((t) => (
                            <option key={t.key} value={t.key}>
                                {t.label}
                            </option>
                        ))}
                    </Select>
                </Field>
                {canManage && (
                    <>
                        <WordingFields value={text} onChange={onText} kind={kind} standard={standard} />
                        {problem && (
                            <p role="alert" className="text-sm text-destructive">
                                {problem}
                            </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                            {own ? (
                                <>
                                    <Button size="sm" variant="outline" onClick={() => onText({ subject: '', message: '' })}>
                                        Back to the wording of the company
                                    </Button>
                                    <p className="text-xs text-muted-foreground">Your text goes to everybody you choose, whatever they get.</p>
                                </>
                            ) : (
                                standard && (
                                    <Button size="sm" variant="outline" onClick={() => onText({ subject: standard.subject, message: standard.message })}>
                                        Start from this wording
                                    </Button>
                                )
                            )}
                        </div>
                    </>
                )}
                {!problem && (
                    <PayEmailPreview
                        input={{
                            kind,
                            ...(person ? { id: person.id } : info.employment && { employment_type: info.employment }),
                            ...(text.subject.trim() && { subject: text.subject.trim() }),
                            ...(text.message.trim() && { message: text.message.trim() })
                        }}
                    />
                )}
            </div>
        </Card>
    );
}
