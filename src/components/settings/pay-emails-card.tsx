'use client';

import { RotateCcw } from 'lucide-react';
import { useState } from 'react';

import { PayEmailPreview } from '@/components/pay-emails/letter';
import { WordingFields } from '@/components/pay-emails/wording-fields';
import { InheritedSettingCard, type SettingEditor } from '@/components/settings/inherited-setting-card';
import { SettingSection, SettingToggle } from '@/components/settings/setting-fields';
import { Button } from '@/components/ui/base';
import { Field, Input, Select } from '@/components/ui/form';
import { type SettingScope } from '@/lib/api/inherited';
import { kindLabel, kindsIn, textsIn } from '@/lib/pay-email-kinds';
import { DELAY_UNITS, delayText, type DelayUnit, joinDelay, MAX_DELAY, PAY_EMAILS_PATH, type PayEmailSettings, settingsProblem, splitDelay, textOf } from '@/lib/pay-email-settings';

type Editor = SettingEditor<PayEmailSettings>;

/** How long an email waits after the approval, in the unit that reads best. */
function DelayField({ editor: { draft, set, canEdit, source } }: { editor: Editor }) {
    // Once somebody types, the unit stays: 60 minutes do not turn into 1 hour under their hands.
    const [chosen, setChosen] = useState<DelayUnit | null>(null);
    const { amount, unit } = splitDelay(draft.delay_minutes, chosen);
    const wait = (next: number, as: DelayUnit) => {
        setChosen(as);
        set({ delay_minutes: joinDelay(next, as) });
    };
    return (
        <Field
            label={
                <>
                    Wait after the approval
                    {source('delay_minutes')}
                </>
            }
            htmlFor="delay_minutes"
            help={draft.automatic ? `They go out ${draft.delay_minutes > 0 ? `${delayText(draft.delay_minutes)} after` : 'right after'} the approval. Until then they can be stopped.` : 'Used when emails go out by themselves.'}
        >
            <div className="flex gap-2">
                <Input
                    id="delay_minutes"
                    type="number"
                    min={0}
                    max={splitDelay(MAX_DELAY, unit).amount}
                    step={unit === 'minutes' ? 1 : 0.5}
                    className="w-28"
                    value={amount}
                    disabled={!canEdit || !draft.automatic}
                    onChange={(e) => wait(Number(e.target.value), unit)}
                />
                <Select aria-label="Unit of the wait" className="w-32" value={unit} disabled={!canEdit || !draft.automatic} onChange={(e) => wait(amount, e.target.value as DelayUnit)}>
                    {DELAY_UNITS.map((u) => (
                        <option key={u.value} value={u.value}>
                            {u.label}
                        </option>
                    ))}
                </Select>
            </div>
        </Field>
    );
}

/** One wording after the other, with the email as it would read. */
function Wordings({ editor: { draft, set, canEdit, source, isOwn, restore, restoring } }: { editor: Editor }) {
    const texts = textsIn(draft);
    const [key, setKey] = useState('');
    const info = texts.find((t) => t.key === key) ?? texts[0];
    if (!info) return null;
    const text = textOf(draft, info.key);
    return (
        <div className="grid items-start gap-4 sm:col-span-2 xl:grid-cols-2">
            <div className="space-y-4">
                <Field
                    label={
                        <>
                            Email
                            {source(info.key)}
                        </>
                    }
                    htmlFor="pay-email-text"
                >
                    <Select id="pay-email-text" value={info.key} onChange={(e) => setKey(e.target.value)}>
                        {texts.map((t) => (
                            <option key={t.key} value={t.key}>
                                {t.label}
                                {isOwn(t.key) && ' (changed)'}
                            </option>
                        ))}
                    </Select>
                </Field>
                <WordingFields key={info.key} value={text} kind={info.kind} disabled={!canEdit} onChange={(next) => set({ [info.key]: next })} />
                {canEdit && isOwn(info.key) && (
                    <Button size="sm" variant="outline" disabled={restoring} onClick={() => restore(info.key)}>
                        <RotateCcw className="mr-1.5 size-4" aria-hidden /> Back to the default text
                    </Button>
                )}
            </div>
            <div className="space-y-2">
                <PayEmailPreview input={{ kind: info.kind, ...(info.employment && { employment_type: info.employment }), ...text }} />
                <p className="text-xs text-muted-foreground">A made-up person. A new signature or the amount shows here after you save.</p>
            </div>
        </div>
    );
}

/** When the emails about pay go out, for which papers, and what they say. */
export function PayEmailsCard({ scope, canEdit }: { scope: SettingScope; canEdit: boolean }) {
    return (
        <InheritedSettingCard<PayEmailSettings>
            path={PAY_EMAILS_PATH}
            scope={scope}
            canEdit={canEdit}
            title="Emails about pay"
            description="Payslips, vouchers and other papers about pay go to people by email. Choose when, and what the email says."
            problem={settingsProblem}
        >
            {(editor) => {
                const { draft, set, source } = editor;
                return (
                    <>
                        <SettingSection title="When they go out" description="Nobody has to press send. HR can still send, schedule or stop an email on the page Email Pay Slips.">
                            <SettingToggle editor={editor} field="automatic" label="Send by themselves after the approval" />
                            <DelayField editor={editor} />
                            <SettingToggle editor={editor} field="on_finance_approval" label="Send at once when finance approves the payout" help="The waiting payslips of that payroll do not wait any longer." />
                        </SettingSection>
                        <SettingSection title="Which papers" description="The ones that are off go out only when somebody sends them.">
                            <fieldset className="sm:col-span-2" disabled={!canEdit || !draft.automatic}>
                                <legend className="text-xs font-semibold text-foreground">
                                    Sent by themselves
                                    {source('kinds')}
                                </legend>
                                <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
                                    {kindsIn(draft).map((kind, _i, all) => (
                                        <label key={kind} className="flex min-h-8 items-center gap-2 text-sm text-foreground">
                                            <input
                                                type="checkbox"
                                                className="size-4 accent-primary"
                                                checked={draft.kinds.includes(kind)}
                                                onChange={(e) => set({ kinds: all.filter((k) => (k === kind ? e.target.checked : draft.kinds.includes(k))) })}
                                            />
                                            {kindLabel(kind)}
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                        </SettingSection>
                        <SettingSection title="Amount and signature" description="The same for every email.">
                            <SettingToggle
                                editor={editor}
                                field="show_amount"
                                label="Show the amount in the email"
                                help="Off keeps it in the attached file, because other people may see the text on a locked phone or a shared screen."
                            />
                            {(
                                [
                                    { field: 'sign_name', label: 'Signed by', hint: 'The HR team' },
                                    { field: 'sign_role', label: 'Role or department', hint: 'Name of the company' }
                                ] as const
                            ).map(({ field, label, hint }) => (
                                <Field
                                    key={field}
                                    htmlFor={field}
                                    label={
                                        <>
                                            {label}
                                            {source(field)}
                                        </>
                                    }
                                >
                                    <Input id={field} value={draft[field]} placeholder={hint} disabled={!canEdit} onChange={(e) => set({ [field]: e.target.value })} />
                                </Field>
                            ))}
                        </SettingSection>
                        <SettingSection title="What they say" description="Each kind of email has its own text. Words in double curly brackets are filled in for each person.">
                            <Wordings editor={editor} />
                        </SettingSection>
                    </>
                );
            }}
        </InheritedSettingCard>
    );
}
