'use client';

import { CalendarX2, Clock, Fingerprint, MapPin, MonitorSmartphone, Timer } from 'lucide-react';

import { type SettingEditor } from '@/components/settings/inherited-setting-card';
import { SettingHelp, SettingNumber, SettingToggle } from '@/components/settings/setting-fields';
import { SettingsBoard, type BoardSection } from '@/components/settings/settings-board';
import { Field, Input, Select } from '@/components/ui/form';
import { type AttendanceSettings } from '@/lib/api/attendance-requests';
import { type GeoMode } from '@/lib/api/attendance-self';
import { INHERITED_PATHS, type SettingScope } from '@/lib/api/inherited';
import { cn } from '@/lib/utils';

type Editor = SettingEditor<AttendanceSettings>;

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function WorkingDays({ editor }: { editor: Editor }) {
    const days = editor.draft.default_working_days ?? [];
    return (
        <fieldset className="sm:col-span-2" disabled={!editor.canEdit}>
            <legend className="mb-1.5 text-xs font-semibold text-foreground">
                Working days
                {editor.source('default_working_days')}
            </legend>
            <div className="grid grid-cols-4 gap-2 min-[420px]:grid-cols-7">
                {WEEKDAYS.map((day) => {
                    const on = days.includes(day);
                    return (
                        <button
                            key={day}
                            type="button"
                            aria-pressed={on}
                            aria-label={day}
                            onClick={() => editor.set({ default_working_days: WEEKDAYS.filter((d) => (d === day ? !on : days.includes(d))) })}
                            className={cn(
                                'min-h-10 rounded-lg border text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60',
                                on ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:bg-accent/10'
                            )}
                        >
                            {day.slice(0, 3)}
                        </button>
                    );
                })}
            </div>
            <p className="mt-1.5">
                <SettingHelp editor={editor} field="default_working_days" help="For a shift that has no days of its own." />
            </p>
        </fieldset>
    );
}

const SECTIONS: BoardSection<AttendanceSettings>[] = [
    {
        title: 'Clock-in station',
        description: 'A shared tablet or computer at work where staff tap their name.',
        icon: MonitorSmartphone,
        page: { label: 'Stations', to: '/hrm/attendance/stations' },
        fields: (editor) => (
            <>
                <SettingToggle editor={editor} field="station_pin" label="Ask for a PIN" help="Each person chooses 4 digits at their first clock-in." />
                <SettingToggle editor={editor} field="station_photo" label="Take a photo" help="A clock-in without a photo still counts and is flagged for HR. Tell your staff that photos are taken and why." />
                <SettingToggle
                    editor={editor}
                    field="till_clock"
                    label="Starting a shift on the till also clocks in"
                    help="Only when the person has not clocked in yet, and only on a till marked as staying at the outlet (POS, Settings, Devices) or inside a work site. Ending the shift clocks them out by the same rule. When phones are allowed without a location check, every till shift counts."
                />
            </>
        )
    },
    {
        title: 'Phone clock-in',
        description: "How clocking in on one's own phone treats location and photos.",
        icon: MapPin,
        page: { label: 'Work sites', to: '/hrm/attendance/work-sites' },
        fields: (editor) => (
            <>
                <Field
                    label={
                        <>
                            Outside a work site
                            {editor.source('geo_mode')}
                        </>
                    }
                    htmlFor="geo_mode"
                    className="sm:col-span-2"
                    help={
                        <SettingHelp
                            editor={editor}
                            field="geo_mode"
                            help="Flag keeps the clock-in and lists the day under Attendance Records, To check. While no work site is set up, every phone clock-in counts as outside. Field staff clock in anywhere."
                        />
                    }
                >
                    <Select id="geo_mode" value={editor.draft.geo_mode} disabled={!editor.canEdit} onChange={(e) => editor.set({ geo_mode: e.target.value as GeoMode })}>
                        <option value="off">Allow, no location check</option>
                        <option value="flag">Allow and flag for a manager</option>
                        <option value="block">Refuse the clock-in</option>
                    </Select>
                </Field>
                <SettingNumber editor={editor} field="geo_tolerance_m" label="Extra distance (metres)" help="Covers a phone whose location is a little off at the edge." />
                <SettingToggle editor={editor} field="require_photo" label="Ask for a photo on the phone" />
            </>
        )
    },
    {
        title: 'Shifts',
        description: 'Which shift a clock-in counts for.',
        icon: Clock,
        page: { label: 'Work shifts', to: '/hrm/attendance/work-shifts' },
        fields: (editor) => (
            <SettingToggle
                editor={editor}
                field="match_shift"
                label="Find the shift from the clock-in time"
                help="For somebody without a plan that day, or who comes before their planned start and closer to another shift. Coming late never changes the shift."
            />
        )
    },
    {
        title: 'Absence',
        description: 'Marking people absent when they never clock in.',
        icon: CalendarX2,
        page: { label: 'Off days', to: '/hrm/attendance/off-days' },
        fields: (editor) => (
            <>
                <SettingToggle editor={editor} field="auto_absent_enabled" label="Mark absent automatically" help="Skips people on leave, off days and public holidays." />
                <Field
                    label={
                        <>
                            Run at
                            {editor.source('auto_absent_time')}
                        </>
                    }
                    htmlFor="auto_absent_time"
                    help={<SettingHelp editor={editor} field="auto_absent_time" help="Company time, after the last shift has started." />}
                >
                    <Input id="auto_absent_time" type="time" value={editor.draft.auto_absent_time} disabled={!editor.canEdit || !editor.draft.auto_absent_enabled} onChange={(e) => editor.set({ auto_absent_time: e.target.value })} />
                </Field>
                <SettingNumber editor={editor} field="early_leave_grace_minutes" label="Early leave grace (minutes)" help="Leaving earlier than this before the shift ends counts as early." />
                <WorkingDays editor={editor} />
            </>
        )
    },
    {
        title: 'Hours and overtime',
        description: 'Used when attendance turns into overtime pay and deductions.',
        icon: Timer,
        page: { label: 'Pay rules', to: '/settings/payroll/final-pay' },
        fields: (editor) => (
            <>
                <SettingToggle editor={editor} field="payroll_overtime_enabled" label="Pay overtime and holiday work in payroll" help="Off keeps the hours as information only." />
                <SettingToggle editor={editor} field="overtime_requires_approval" label="Pay only overtime that was approved" help="Off pays every hour somebody clocks out late." />
                <SettingNumber editor={editor} field="ot_threshold_hours" label="Overtime after (hours a day)" step="0.25" />
                <SettingNumber editor={editor} field="ot_max_hours" label="Most overtime paid a day (hours)" step="0.25" />
                <SettingNumber editor={editor} field="ot_multiplier" label="Overtime rate" help="Times the hourly pay, for example 1.5." step="0.05" />
                <SettingNumber editor={editor} field="holiday_multiplier" label="Public holiday rate" help="Times the hourly pay, for example 2." step="0.05" />
                <SettingNumber editor={editor} field="min_work_hours" label="Hours that make a full day" step="0.25" />
                <SettingNumber editor={editor} field="standard_monthly_hours" label="Hours in a month" help="Turns a monthly salary into an hourly rate when the shift gives no weekly hours." step="0.5" />
            </>
        )
    },
    {
        title: 'Fingerprint and face devices',
        description: 'Terminals at the door, and how their punches pair into a day.',
        icon: Fingerprint,
        page: { label: 'Devices', to: '/hrm/attendance/devices' },
        fields: (editor) => (
            <>
                <SettingNumber editor={editor} field="device_online_minutes" label="Offline after (minutes)" help="A device that has not checked in for this long shows as offline." />
                <SettingNumber editor={editor} field="punch_pair_window_minutes" label="Ignore repeat punches within (minutes)" help="Two punches this close count as one." />
                <SettingNumber editor={editor} field="overnight_cutoff_hours" label="Night shift runs over by (hours)" help="A punch this long after the end of a night shift still belongs to the day it started." />
            </>
        )
    }
];

/** The attendance rules: clock-in stations, phones, devices, absence and overtime. */
export function AttendanceSettingsBoard({ scope, canEdit, title }: { scope: SettingScope; canEdit: boolean; title?: string }) {
    return (
        <SettingsBoard<AttendanceSettings>
            path={INHERITED_PATHS.attendance}
            scope={scope}
            canEdit={canEdit}
            title={title}
            description="These rules apply to every branch. A shift still sets its own grace period."
            problem={(draft) => (draft.default_working_days?.length ? null : 'Choose at least one working day.')}
            sections={SECTIONS}
        />
    );
}
