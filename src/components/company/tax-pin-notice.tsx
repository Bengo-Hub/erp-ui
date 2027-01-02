'use client';

import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/base';
import { Field, Input } from '@/components/ui/form';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useSaveCompanyPin, useTenantProfile } from '@/hooks/use-settings';
import { companyPinProblem, KRA_PIN, tidyPin } from '@/lib/kra-pin';

/**
 * Asks for the KRA PIN of the company while it is missing or cannot be right, for the people who work with
 * payroll. It is kept at auth-api with the other company details, so every app prints the same one.
 */
export function CompanyPinNotice() {
    const { hasAnyPermission } = useAppPermissions();
    const concerned = hasAnyPermission(['hrm.payroll.view', 'business.manage']);
    const canSave = hasAnyPermission(['auth.tenants.change']);
    const { data: company } = useTenantProfile();
    const problem = company ? companyPinProblem(company.tax_pin) : null;
    const save = useSaveCompanyPin();
    const [text, setText] = useState('');
    const pin = tidyPin(text);

    if (!concerned || !problem) return null;
    return (
        <section aria-labelledby="company-pin-heading" className="flex flex-wrap items-start gap-x-6 gap-y-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
            <div className="flex min-w-0 flex-1 basis-80 gap-3">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
                <div className="min-w-0 space-y-1">
                    <h2 id="company-pin-heading" className="font-semibold text-foreground">
                        {problem === 'missing' ? 'The KRA PIN of the company is missing' : 'The KRA PIN of the company does not look right'}
                    </h2>
                    <p className="text-muted-foreground">
                        {problem === 'wrong' && 'It is one letter, nine digits and one letter. '}
                        It goes on every P9. Your staff type it into their tax return, and KRA compares it with the PAYE return you file under the same PIN. Without it the P9 cards wait and nobody can file.
                    </p>
                    {!canSave && <p className="font-medium text-foreground">Ask an administrator of the company to add it here.</p>}
                </div>
            </div>
            {canSave && (
                <form
                    className="flex items-start gap-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        save.mutate(pin);
                    }}
                >
                    <Field htmlFor="company-pin" error={text && !KRA_PIN.test(pin) && pin.length >= 11 ? 'Like P000111222X' : undefined}>
                        <Input id="company-pin" aria-label="KRA PIN of the company" placeholder="P000111222X" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={16} className="w-44 uppercase" value={text} onChange={(e) => setText(e.target.value)} />
                    </Field>
                    <Button type="submit" className="min-h-9" size="sm" disabled={!KRA_PIN.test(pin) || save.isPending}>
                        {save.isPending ? 'Saving' : 'Save PIN'}
                    </Button>
                </form>
            )}
        </section>
    );
}
