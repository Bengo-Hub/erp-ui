'use client';

import { useState } from 'react';

import { InheritedSettingCard, type SettingEditor } from '@/components/settings/inherited-setting-card';
import { SettingSection, SettingToggle } from '@/components/settings/setting-fields';
import { Field, Input, Select } from '@/components/ui/form';
import { type SettingScope } from '@/lib/api/inherited';
import { daysOf, MONTHS, TAX_CARDS_PATH, type TaxCardSettings, taxCardSettingsProblem } from '@/lib/tax-card';

type Editor = SettingEditor<TaxCardSettings>;

const two = (n: number) => String(n).padStart(2, '0');
/** February ends on the 28th here, so the day exists in every year. */
const daysIn = (month: number) => new Date(2023, month, 0).getDate();

/** A day that comes back every year, kept as "01-15". */
function YearlyDay({ editor: { draft, set, canEdit, source }, field, label, help }: { editor: Editor; field: 'send_from' | 'filing_deadline'; label: string; help: string }) {
    const [month, day] = draft[field].split('-').map(Number);
    const choose = (m: number, d: number) => set({ [field]: `${two(m)}-${two(Math.min(d, daysIn(m)))}` });
    return (
        <Field
            label={
                <>
                    {label}
                    {source(field)}
                </>
            }
            htmlFor={field}
            help={help}
        >
            <div className="flex gap-2">
                <Select id={field} aria-label={`${label}: day`} className="w-20" value={day} disabled={!canEdit} onChange={(e) => choose(month, Number(e.target.value))}>
                    {Array.from({ length: daysIn(month) }, (_, i) => (
                        <option key={i} value={i + 1}>
                            {i + 1}
                        </option>
                    ))}
                </Select>
                <Select aria-label={`${label}: month`} className="w-40" value={month} disabled={!canEdit} onChange={(e) => choose(Number(e.target.value), day)}>
                    {MONTHS.map((name, i) => (
                        <option key={name} value={i + 1}>
                            {name}
                        </option>
                    ))}
                </Select>
            </div>
        </Field>
    );
}

/** The reminders as somebody types them: "30, 7, 1". */
function ReminderDays({ editor: { draft, set, canEdit, source } }: { editor: Editor }) {
    const [typed, setTyped] = useState('');
    // What was typed only counts while it says the same as the draft: a reset brings the saved days back.
    const same = (daysOf(typed) ?? [NaN]).join() === draft.reminder_days.join();
    return (
        <Field
            label={
                <>
                    Remind them this many days before
                    {source('reminder_days')}
                </>
            }
            htmlFor="reminder_days"
            help="Days before the last day to file, such as 30, 7, 1. Leave it empty for no reminders. Somebody who marked the return as filed gets none."
        >
            <Input
                id="reminder_days"
                value={same ? typed : draft.reminder_days.join(', ')}
                disabled={!canEdit}
                onChange={(e) => {
                    setTyped(e.target.value);
                    set({ reminder_days: daysOf(e.target.value) ?? [NaN] });
                }}
            />
        </Field>
    );
}

/** When the yearly tax cards go out, and when people are reminded to file their return. */
export function TaxCardsCard({ scope, canEdit }: { scope: SettingScope; canEdit: boolean }) {
    return (
        <InheritedSettingCard<TaxCardSettings>
            path={TAX_CARDS_PATH}
            scope={scope}
            canEdit={canEdit}
            title="Yearly tax cards (P9)"
            description="Everybody who was paid needs a P9 to file a tax return with KRA. The complete cards go out by email by themselves, and people are reminded before the last day."
            problem={taxCardSettingsProblem}
        >
            {(editor) => (
                <SettingSection title="Dates in the year after" description="The card of 2026 goes out in 2027. What the emails say is under Emails about pay.">
                    <YearlyDay editor={editor} field="send_from" label="Send the cards from" help="A card that is not complete yet goes out as soon as it is." />
                    <YearlyDay editor={editor} field="filing_deadline" label="Last day to file" help="KRA takes returns of employees until 30 April since 2027. Change it only when KRA does." />
                    <ReminderDays editor={editor} />
                    <SettingToggle editor={editor} field="whatsapp" label="Remind by WhatsApp as well" help="For people with a phone number on their staff record, while the company has WhatsApp credits." />
                </SettingSection>
            )}
        </InheritedSettingCard>
    );
}
