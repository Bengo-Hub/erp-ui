'use client';

import { useState } from 'react';

import { InterestFields } from '@/components/payroll/interest-fields';
import { Button } from '@/components/ui/base';
import { Combobox } from '@/components/ui/combobox';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Switch } from '@/components/ui/form';
import { useLoanAccountOptions } from '@/hooks/use-option-hooks';
import { useSaveLoanType } from '@/hooks/use-payroll-settings';
import { type LoanType } from '@/lib/api/payroll-settings';
import { loanTypeBody, loanTypeFormOf, loanTypeProblem, type LoanTypeForm } from '@/lib/loan-type';

const FORM = 'loan-type-form';

/** Adds a loan type, or changes its usual terms. Mount it for one type at a time (key). */
export function LoanTypeDialog({ type, onClose }: { type?: LoanType; onClose: () => void }) {
    const [form, setForm] = useState<LoanTypeForm>(() => loanTypeFormOf(type));
    const change = (patch: Partial<LoanTypeForm>) => setForm((f) => ({ ...f, ...patch }));
    const save = useSaveLoanType();
    const accounts = useLoanAccountOptions();
    const unknownAccount = !!form.account_code && accounts.options.length > 0 && !accounts.options.some((o) => o.value === form.account_code);
    const problem = loanTypeProblem(form);

    return (
        <Dialog
            open
            onClose={onClose}
            title={type ? 'Edit loan type' : 'Add loan type'}
            description="A new loan starts with these terms and can differ from them. Loans that were issued before keep their own."
            maxWidth="max-w-2xl"
            footer={
                <>
                    {problem && <p className="mr-auto self-center text-sm text-muted-foreground">{problem}</p>}
                    <Button variant="outline" size="sm" onClick={onClose} disabled={save.isPending}>
                        Cancel
                    </Button>
                    <Button size="sm" type="submit" form={FORM} disabled={save.isPending || !!problem}>
                        {save.isPending ? 'Saving…' : 'Save'}
                    </Button>
                </>
            }
        >
            <form
                id={FORM}
                onSubmit={(e) => {
                    e.preventDefault();
                    if (!problem) save.mutate({ id: type?.id, data: loanTypeBody(form) }, { onSuccess: onClose });
                }}
                className="grid gap-4 sm:grid-cols-2"
            >
                <Field label="Name" htmlFor="loan-type-title" required>
                    <Input id="loan-type-title" value={form.title} onChange={(e) => change({ title: e.target.value })} />
                </Field>
                <Field label="Monthly payments" htmlFor="loan-type-installments" help="Leave empty when it differs from loan to loan">
                    <Input id="loan-type-installments" type="number" min="0" step="1" value={form.installments} onChange={(e) => change({ installments: e.target.value })} />
                </Field>
                <InterestFields id="loan-type" value={form} onChange={change} />
                <Field
                    label="Account in finance"
                    htmlFor="loan-type-account"
                    help={unknownAccount ? 'Finance has no account with this code, so these loans go to the usual one. Pick another or clear it.' : 'Leave empty for the usual one, what staff owe the company. Pick a payable account when the money belongs to somebody else, such as a welfare fund.'}
                >
                    <Combobox
                        id="loan-type-account"
                        value={form.account_code}
                        valueLabel={form.account_code}
                        onChange={(account_code) => change({ account_code })}
                        options={accounts.options}
                        loading={accounts.isLoading}
                        placeholder="Usual account"
                        emptyText="No accounts from finance"
                        clearable
                    />
                </Field>
                <div className="space-y-4 sm:col-span-2">
                    <div className="flex items-start gap-3">
                        <Switch id="loan-type-fringe" checked={form.fringe_benefit} onChange={(fringe_benefit) => change({ fringe_benefit })} />
                        <label htmlFor="loan-type-fringe" className="text-sm">
                            Fringe benefit tax applies
                            <span className="block text-xs text-muted-foreground">Off unless the company pays this tax on cheap staff loans</span>
                        </label>
                    </div>
                    <div className="flex items-start gap-3">
                        <Switch id="loan-type-active" checked={form.is_active} onChange={(is_active) => change({ is_active })} />
                        <label htmlFor="loan-type-active" className="text-sm">
                            Switched on
                            <span className="block text-xs text-muted-foreground">New loans can only be issued under a type that is on</span>
                        </label>
                    </div>
                </div>
            </form>
        </Dialog>
    );
}
