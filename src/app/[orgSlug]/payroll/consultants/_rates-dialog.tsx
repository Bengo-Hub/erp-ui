'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/base';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/form';
import { useSaveWhtRates, useWhtRates } from '@/hooks/use-payroll';
import { type WhtRates } from '@/lib/api/payroll';

const FORM = 'wht-rates-form';
const RATES: { key: keyof WhtRates; label: string }[] = [
    { key: 'resident_rate', label: 'Lives in the country (%)' },
    { key: 'non_resident_rate', label: 'Lives abroad (%)' }
];
const isRate = (value: string) => value !== '' && Number(value) >= 0 && Number(value) <= 100;

/** The company's withholding tax rates on fees. The page mounts it only while it is open. */
export function WhtRatesDialog({ onClose }: { onClose: () => void }) {
    const { data } = useWhtRates();
    const save = useSaveWhtRates();
    // What was typed; the saved rates show until then.
    const [typed, setTyped] = useState<Partial<WhtRates>>({});
    const value = (key: keyof WhtRates) => typed[key] ?? (data ? String(Number(data[key])) : '');
    const ready = RATES.every((r) => isRate(value(r.key)));

    return (
        <Dialog
            open
            onClose={onClose}
            title="Withholding tax rates"
            description="New vouchers use these rates. Vouchers that exist keep the rate they were made with."
            footer={
                <>
                    <Button variant="outline" size="sm" onClick={onClose} disabled={save.isPending}>
                        Cancel
                    </Button>
                    <Button size="sm" type="submit" form={FORM} disabled={save.isPending || !ready}>
                        {save.isPending ? 'Saving…' : 'Save'}
                    </Button>
                </>
            }
        >
            <form
                id={FORM}
                onSubmit={(e) => {
                    e.preventDefault();
                    if (ready) save.mutate({ resident_rate: value('resident_rate'), non_resident_rate: value('non_resident_rate') }, { onSuccess: onClose });
                }}
                className="grid gap-4 sm:grid-cols-2"
            >
                {RATES.map((r) => (
                    <Field key={r.key} label={r.label} htmlFor={r.key} required>
                        <Input id={r.key} type="number" min="0" max="100" step="0.01" value={value(r.key)} onChange={(e) => setTyped((t) => ({ ...t, [r.key]: e.target.value }))} />
                    </Field>
                ))}
            </form>
        </Dialog>
    );
}
