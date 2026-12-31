'use client';

import { Field, Input, Select } from '@/components/ui/form';
import { type InterestMethod, type InterestPeriod } from '@/lib/api/payroll-settings';
import { INTEREST_METHODS, periodsFor, withMethod, type Interest } from '@/lib/loan-type';

/** How interest is charged, with the rate and its period only when there is interest. `id` starts the ids of the fields. */
export function InterestFields({ id, value, onChange }: { id: string; value: Interest; onChange: (value: Interest) => void }) {
    const { method, rate, period } = value;
    return (
        <>
            <Field label="Interest" htmlFor={`${id}-method`}>
                <Select id={`${id}-method`} value={method} onChange={(e) => onChange(withMethod({ method, rate, period }, e.target.value as InterestMethod))}>
                    {INTEREST_METHODS.map((m) => (
                        <option key={m.value} value={m.value}>
                            {m.label}
                        </option>
                    ))}
                </Select>
            </Field>
            {method !== 'none' && (
                <>
                    <Field label="Interest rate (%)" htmlFor={`${id}-rate`} required>
                        <Input id={`${id}-rate`} type="number" step="0.01" min="0" max="100" value={rate} onChange={(e) => onChange({ method, rate: e.target.value, period })} />
                    </Field>
                    <Field label="The rate is charged" htmlFor={`${id}-period`}>
                        <Select id={`${id}-period`} value={period} onChange={(e) => onChange({ method, rate, period: e.target.value as InterestPeriod })}>
                            {periodsFor(method).map((p) => (
                                <option key={p.value} value={p.value}>
                                    {p.label}
                                </option>
                            ))}
                        </Select>
                    </Field>
                </>
            )}
        </>
    );
}
