'use client';

import { type ReactNode } from 'react';

import { InheritedSettingCard, type SettingEditor } from '@/components/settings/inherited-setting-card';
import { Field, Input, Select, Switch } from '@/components/ui/form';
import { type AttendanceSettings } from '@/lib/api/attendance-requests';
import { type GeoMode } from '@/lib/api/attendance-self';
import { INHERITED_PATHS, type SettingScope } from '@/lib/api/inherited';
import { cn } from '@/lib/utils';

type Key = keyof AttendanceSettings & string;
type Editor = SettingEditor<AttendanceSettings>;

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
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

function Toggle({ editor, field, label, help }: { editor: Editor; field: Key; label: string; help?: string }) {
    return (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-border px-3 py-2.5 sm:col-span-2">
            <div>
                <label htmlFor={field} className="text-sm font-medium text-foreground">
                    {label}
                    {editor.source(field)}
                </label>
                {help && <p className="text-xs text-muted-foreground">{help}</p>}
            </div>
            <Switch id={field} checked={!!editor.draft[field]} disabled={!editor.canEdit} onChange={(v) => editor.set({ [field]: v })} />
        </div>
    );
}

function Num({ editor, field, label, help, step = '1' }: { editor: Editor; field: Key; label: string; help?: string; step?: string }) {
    return (
        <Field
            label={
                <>
                    {label}
                    {editor.source(field)}
                </>
            }
            htmlFor={field}
            help={help}
        >
            <Input
                id={field}
                type="number"
                min={0}
                step={step}
                value={String(editor.draft[field] ?? '')}
                disabled={!editor.canEdit}
                onChange={(e) => editor.set({ [field]: Number(e.target.value) })}
            />
        </Field>
    );
}

/** The attendance rules: clock-in stations, phones, devices, absence and overtime. */
export function AttendanceSettingsCard({ scope, canEdit }: { scope: SettingScope; canEdit: boolean }) {
    return (
        <InheritedSettingCard<AttendanceSettings>
            path={INHERITED_PATHS.attendance}
            scope={scope}
            canEdit={canEdit}
            title="Attendance rules"
            description="Apply to every branch. A shift still sets its own grace period."
        >
            {(editor) => {
                const { draft, set, source } = editor;
                const days = draft.default_working_days ?? [];
                return (
                    <>
                        <Section title="Clock-in station" description="A shared tablet at work where staff tap their name.">
                            <Toggle editor={editor} field="station_pin" label="Ask for a PIN" help="Each person chooses 4 digits at their first clock-in." />
                            <Toggle editor={editor} field="station_photo" label="Take a photo" help="A clock-in without a photo still counts and is flagged for HR. Tell your staff that photos are taken and why." />
                            <Toggle
                                editor={editor}
                                field="till_clock"
                                label="Starting a shift on the till also clocks in"
                                help="Only when the person has not clocked in yet. Ending the shift on the till clocks them out."
                            />
                        </Section>
                        <Section title="Phone clock-in" description="How clocking in on one's own phone treats location and photos.">
                            <Field
                                label={
                                    <>
                                        Outside a work site
                                        {source('geo_mode')}
                                    </>
                                }
                                htmlFor="geo_mode"
                                help="Flag keeps the punch and sends it for approval."
                            >
                                <Select id="geo_mode" value={draft.geo_mode} disabled={!canEdit} onChange={(e) => set({ geo_mode: e.target.value as GeoMode })}>
                                    <option value="off">Allow, no location check</option>
                                    <option value="flag">Allow and flag for approval</option>
                                    <option value="block">Refuse the clock-in</option>
                                </Select>
                            </Field>
                            <Num editor={editor} field="geo_tolerance_m" label="Extra distance allowed (metres)" help="Covers GPS drift at the fence edge." />
                            <Toggle editor={editor} field="require_photo" label="Ask for a photo on the phone" />
                        </Section>
                        <Section title="Devices" description="Fingerprint and face terminals, and how punches pair into records.">
                            <Num editor={editor} field="device_online_minutes" label="Offline after (minutes)" help="A device that has not checked in for this long shows as offline." />
                            <Num editor={editor} field="punch_pair_window_minutes" label="Ignore repeat punches within (minutes)" help="Two punches this close count as one." />
                            <Num editor={editor} field="overnight_cutoff_hours" label="Night shift runs over by (hours)" help="A punch this long after a night shift's end still belongs to the day it started." />
                        </Section>
                        <Section title="Absence" description="Marking people absent when they never clock in.">
                            <Toggle editor={editor} field="auto_absent_enabled" label="Mark absent automatically" help="Skips people on leave, off days and public holidays." />
                            <Field
                                label={
                                    <>
                                        Run at
                                        {source('auto_absent_time')}
                                    </>
                                }
                                htmlFor="auto_absent_time"
                                help="Company time, after the last shift has started."
                            >
                                <Input id="auto_absent_time" type="time" value={draft.auto_absent_time} disabled={!canEdit} onChange={(e) => set({ auto_absent_time: e.target.value })} />
                            </Field>
                            <Num editor={editor} field="early_leave_grace_minutes" label="Early leave grace (minutes)" help="Leaving earlier than this before shift end counts as early." />
                            <div className="sm:col-span-2">
                                <Field
                                    label={
                                        <>
                                            Working days
                                            {source('default_working_days')}
                                        </>
                                    }
                                    help="For a shift that has no days of its own."
                                >
                                    <div className="flex flex-wrap gap-2">
                                        {WEEKDAYS.map((d) => {
                                            const on = days.includes(d);
                                            return (
                                                <button
                                                    key={d}
                                                    type="button"
                                                    aria-pressed={on}
                                                    disabled={!canEdit}
                                                    onClick={() => set({ default_working_days: WEEKDAYS.filter((w) => (w === d ? !on : days.includes(w))) })}
                                                    className={cn(
                                                        'rounded-lg border px-3 py-1.5 text-sm disabled:opacity-60',
                                                        on ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-foreground'
                                                    )}
                                                >
                                                    {d.slice(0, 3)}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </Field>
                            </div>
                        </Section>
                        <Section title="Hours and overtime" description="Used when attendance turns into overtime pay and deductions.">
                            <Num editor={editor} field="min_work_hours" label="Minimum hours for a full day" step="0.25" />
                            <Num editor={editor} field="standard_monthly_hours" label="Hours in a month" help="Turns a monthly salary into an hourly rate when the shift gives no weekly hours." step="0.5" />
                            <Num editor={editor} field="ot_threshold_hours" label="Overtime after (hours a day)" step="0.25" />
                            <Num editor={editor} field="ot_max_hours" label="Most overtime paid a day (hours)" step="0.25" />
                            <Num editor={editor} field="ot_multiplier" label="Overtime rate (times hourly pay)" help="For example 1.5." step="0.05" />
                            <Num editor={editor} field="holiday_multiplier" label="Public holiday rate (times hourly pay)" help="For example 2." step="0.05" />
                            <Toggle editor={editor} field="payroll_overtime_enabled" label="Pay overtime and holiday work in payroll" help="Off keeps the hours as information only." />
                            <Toggle editor={editor} field="overtime_requires_approval" label="Pay only overtime that was approved" />
                        </Section>
                    </>
                );
            }}
        </InheritedSettingCard>
    );
}
