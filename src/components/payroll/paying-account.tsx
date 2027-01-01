'use client';

import { Button } from '@/components/ui/base';
import { Field, Input, Select } from '@/components/ui/form';
import { useSavePayingAccount } from '@/hooks/use-bank-files';
import { type BankFilePayer, type PayingAccount } from '@/lib/api/bank-files';
import { unsavedPayer } from '@/lib/bank-files';

const TYPED = 'typed';

/** The company's account the money leaves from: one of its accounts in Treasury, or typed in. */
export function PayingAccountFields({ accounts, payer, onChange }: { accounts: PayingAccount[]; payer: BankFilePayer; onChange: (payer: BankFilePayer) => void }) {
    const chosen = accounts.find((a) => a.id === payer.account_id);
    const typed = !chosen && (accounts.length === 0 || payer.account !== undefined);
    // Typed values apply when the field is left, so the list is not asked again on every key.
    const commit = (patch: BankFilePayer) => onChange({ ...payer, ...patch });
    const save = useSavePayingAccount();
    const unsaved = unsavedPayer(accounts, payer);
    return (
        <>
            {accounts.length > 0 && (
                <Field label="Pay from" htmlFor="payer">
                    <Select id="payer" value={chosen?.id ?? (typed ? TYPED : '')} onChange={(e) => onChange(e.target.value === TYPED ? { account: '' } : { account_id: e.target.value })}>
                        <option value="" disabled>
                            Choose an account
                        </option>
                        {accounts.map((a) => (
                            <option key={a.id} value={a.id}>
                                {[a.name, a.bank, a.account].filter(Boolean).join(', ')}
                            </option>
                        ))}
                        <option value={TYPED}>Another account</option>
                    </Select>
                </Field>
            )}
            {typed && (
                <>
                    <Field label={accounts.length ? 'Account number' : 'Pay from account number'} htmlFor="payer-account">
                        <Input id="payer-account" inputMode="numeric" autoComplete="off" defaultValue={payer.account} onBlur={(e) => commit({ account: e.target.value.trim() })} />
                    </Field>
                    <Field label="Name of that account" htmlFor="payer-name">
                        <Input id="payer-name" autoComplete="off" defaultValue={payer.name} onBlur={(e) => commit({ name: e.target.value.trim() })} />
                    </Field>
                    <Field label="Bank" htmlFor="payer-bank">
                        <Input id="payer-bank" autoComplete="off" defaultValue={payer.bank} onBlur={(e) => commit({ bank: e.target.value.trim() })} />
                    </Field>
                </>
            )}
            {(typed || (chosen && !chosen.sort_code)) && (
                <Field label="Branch code of that account" htmlFor="payer-branch" help="Five digits: two for the bank, three for the branch.">
                    <Input id="payer-branch" key={payer.account_id ?? TYPED} inputMode="numeric" autoComplete="off" defaultValue={payer.sort_code} onBlur={(e) => commit({ sort_code: e.target.value.trim() })} />
                </Field>
            )}
            {unsaved && (
                <div className="self-end">
                    <Button size="sm" variant="outline" disabled={save.isPending} onClick={() => save.mutate(unsaved, { onSuccess: (account) => onChange({ account_id: account.id }) })}>
                        {save.isPending ? 'Saving' : 'Save in Treasury'}
                    </Button>
                    <p className="mt-1 text-xs text-muted-foreground">Invoices, payments and the next files then use the same details.</p>
                </div>
            )}
        </>
    );
}
