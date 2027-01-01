'use client';

import { type ReactNode } from 'react';

import { InheritedSettingCard } from '@/components/settings/inherited-setting-card';
import { Field, Input, Select } from '@/components/ui/form';
import { type SettingScope } from '@/lib/api/inherited';
import { ATTENDANCE_PAY_PATH, type AttendancePay, attendancePayProblem } from '@/lib/attendance-pay';

interface Choice<V extends string> {
    value: V;
    label: string;
    help: string;
}

const BASIS: Choice<AttendancePay['basis']>[] = [
    { value: 'attendance', label: 'The month sheet', help: 'Days marked absent, unpaid leave and half days come off the basic pay by themselves. Allowances stay whole.' },
    { value: 'fixed', label: 'The same every month', help: 'Absent days wait under Attendance Deductions, and only what HR approves there comes off.' }
];

const DAY_RATE: Choice<AttendancePay['day_rate']>[] = [
    { value: 'calendar_days', label: 'The days of the month', help: 'In June a day is worth one thirtieth of the salary.' },
    { value: 'working_days', label: 'The working days of the person', help: 'The days they are planned to work that month, with public holidays.' },
    { value: 'fixed_days', label: 'The same number every month', help: 'A day is worth the same in every month.' }
];

const EMPTY_DAYS: Choice<AttendancePay['empty_days']>[] = [
    { value: 'paid', label: 'Pay them, with a warning', help: 'The payroll run lists the days before anybody is paid.' },
    { value: 'unpaid', label: 'Do not pay them', help: 'A day without a mark costs the same as an absent day.' },
    { value: 'block', label: 'Leave the person out until they are filled in', help: 'Nobody is paid on a sheet with gaps.' }
];

/** How attendance changes the monthly pay. */
export function AttendancePayCard({ scope, canEdit }: { scope: SettingScope; canEdit: boolean }) {
    return (
        <InheritedSettingCard<AttendancePay>
            path={ATTENDANCE_PAY_PATH}
            scope={scope}
            canEdit={canEdit}
            title="Attendance and pay"
            description="What a day of absence takes off the monthly pay. Consultants and people whose hours are not kept are paid in full."
            problem={attendancePayProblem}
        >
            {({ draft, set, source }) => {
                const pick = <K extends 'basis' | 'day_rate' | 'empty_days'>(field: K, label: string, choices: Choice<AttendancePay[K]>[]) => (
                    <Labelled field={field} label={label} source={source(field)} help={choices.find((c) => c.value === draft[field])?.help}>
                        <Select id={field} value={draft[field]} disabled={!canEdit} onChange={(e) => set({ [field]: e.target.value } as Partial<AttendancePay>)}>
                            {choices.map((c) => (
                                <option key={c.value} value={c.value}>
                                    {c.label}
                                </option>
                            ))}
                        </Select>
                    </Labelled>
                );
                const number = (field: 'days_per_month' | 'half_day_percent', label: string, min: number, max: number, help: string) => (
                    <Labelled field={field} label={label} source={source(field)} help={help}>
                        <Input id={field} type="number" min={min} max={max} value={draft[field]} disabled={!canEdit} onChange={(e) => set({ [field]: Number(e.target.value) })} />
                    </Labelled>
                );
                return (
                    <div className="grid gap-4 sm:grid-cols-2">
                        {pick('basis', 'The pay follows', BASIS)}
                        {draft.basis === 'attendance' && pick('empty_days', 'Days nobody filled in', EMPTY_DAYS)}
                        {pick('day_rate', 'One day is the salary divided by', DAY_RATE)}
                        {draft.day_rate === 'fixed_days' && number('days_per_month', 'Days in every month', 20, 31, 'From 20 to 31. Many companies use 26.')}
                        {draft.basis === 'attendance' && number('half_day_percent', 'A half day still pays (%)', 0, 100, 'Of the pay of a whole day.')}
                    </div>
                );
            }}
        </InheritedSettingCard>
    );
}

function Labelled({ field, label, source, help, children }: { field: string; label: string; source: ReactNode; help?: string; children: ReactNode }) {
    return (
        <Field
            htmlFor={field}
            label={
                <>
                    {label}
                    {source}
                </>
            }
            help={help}
        >
            {children}
        </Field>
    );
}
