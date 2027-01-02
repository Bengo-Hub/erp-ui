'use client';

import { InheritedSettingCard } from '@/components/settings/inherited-setting-card';
import { SettingHelp } from '@/components/settings/setting-fields';
import { Field, Select } from '@/components/ui/form';
import { INHERITED_PATHS, type LeaveDaysRules, type SettingScope } from '@/lib/api/inherited';

/** How many days of annual leave somebody gets for the year they join. */
export function LeaveDaysCard({ scope, canEdit }: { scope: SettingScope; canEdit: boolean }) {
    return (
        <InheritedSettingCard<LeaveDaysRules>
            path={INHERITED_PATHS.leaveDays}
            scope={scope}
            canEdit={canEdit}
            title="Leave days in the first year"
            description="Every year starts on 1 January with new days, plus unused days of the types that carry over. This is for people who join during a year."
        >
            {(editor) => (
                <Field
                    label={
                        <>
                            Annual leave of somebody who joins during the year
                            {editor.source('first_year')}
                        </>
                    }
                    htmlFor="first_year"
                    help={
                        <SettingHelp
                            editor={editor}
                            field="first_year"
                            help={
                                editor.draft.first_year === 'full'
                                    ? 'Everybody has the days of a whole year from their first day.'
                                    : '21 days a year are 1.75 days for each full month (Employment Act, section 28). It needs the start date of the person; without one they get the whole year. Sick and other leave is there from the first day.'
                            }
                        />
                    }
                    className="max-w-2xl"
                >
                    <Select id="first_year" value={editor.draft.first_year} disabled={!editor.canEdit} onChange={(e) => editor.set({ first_year: e.target.value as LeaveDaysRules['first_year'] })}>
                        <option value="by_month">By month, from the start date</option>
                        <option value="full">The full days from the first day</option>
                    </Select>
                </Field>
            )}
        </InheritedSettingCard>
    );
}
