'use client';

import { useState } from 'react';

import { PersonPicker } from '@/components/hrm/person-picker';
import { Button } from '@/components/ui/base';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/form';
import { useSaveStaffPurchase } from '@/hooks/use-payroll-staff-purchases';
import { type StaffPurchase } from '@/lib/api/payroll-staff-purchases';
import { todayISO } from '@/lib/format';
import { fromTill, MAX_DESCRIPTION, MAX_MONTHS, purchaseBody, purchaseFormOf, purchaseProblem, withPurchaseDay, type PurchaseForm } from '@/lib/staff-purchase';
import { formatMoney } from '@/lib/utils';

const FORM = 'staff-purchase-form';

/**
 * Write down a purchase or correct one. The buyer, amount and day of a purchase made at the till belong
 * to the till; here HR only sets when payroll takes it. Mount it for one purchase at a time (key).
 */
export function StaffPurchaseDialog({ purchase, onClose }: { purchase: StaffPurchase | null; onClose: () => void }) {
    const [form, setForm] = useState(() => purchaseFormOf(purchase, todayISO()));
    const [name, setName] = useState(purchase?.employee_name ?? '');
    const change = (patch: Partial<PurchaseForm>) => setForm((old) => ({ ...old, ...patch }));
    const save = useSaveStaffPurchase();

    const till = !!purchase && fromTill(purchase);
    // A purchase from the till may have no description; the till keeps that.
    const problem = purchaseProblem(till ? { ...form, description: form.description || 'Staff purchase' } : form);
    const months = Number(form.months);

    return (
        <Dialog
            open
            onClose={onClose}
            title={purchase ? 'Edit staff purchase' : 'Add staff purchase'}
            description={till ? 'This purchase was made at the till, so only the months payroll takes it in can change here.' : undefined}
            maxWidth="max-w-xl"
            footer={
                <>
                    {problem && <p className="mr-auto self-center text-sm text-muted-foreground">{problem}</p>}
                    <Button variant="outline" size="sm" onClick={onClose} disabled={save.isPending}>
                        Cancel
                    </Button>
                    <Button size="sm" type="submit" form={FORM} disabled={save.isPending || !!problem}>
                        {save.isPending ? 'Saving…' : purchase ? 'Save changes' : 'Add purchase'}
                    </Button>
                </>
            }
        >
            <form
                id={FORM}
                onSubmit={(e) => {
                    e.preventDefault();
                    if (!problem) save.mutate({ id: purchase?.id, data: purchaseBody(form) }, { onSuccess: onClose });
                }}
                className="grid gap-4 sm:grid-cols-2"
            >
                <Field label="Employee" htmlFor="purchase-employee" required className="sm:col-span-2" help={!till && purchase?.on_payslip ? 'It is on a payslip that is not paid yet, so it cannot move to another employee.' : undefined}>
                    <PersonPicker
                        id="purchase-employee"
                        value={form.employee_id}
                        valueLabel={name}
                        onChange={(employee_id, chosen) => {
                            change({ employee_id });
                            setName(chosen);
                        }}
                        disabled={till || purchase?.on_payslip}
                    />
                </Field>
                <Field label="What was bought" htmlFor="purchase-description" required={!till} className="sm:col-span-2" help="The employee sees it on the payslip">
                    <Input id="purchase-description" maxLength={MAX_DESCRIPTION} value={form.description} onChange={(e) => change({ description: e.target.value })} disabled={till} />
                </Field>
                <Field label="Amount" htmlFor="purchase-amount" required={!till}>
                    <Input id="purchase-amount" type="number" step="0.01" min="0" value={form.amount} onChange={(e) => change({ amount: e.target.value })} disabled={till} />
                </Field>
                <Field label="Day of the purchase" htmlFor="purchase-day" required={!till}>
                    <Input id="purchase-day" type="date" value={form.purchased_on} onChange={(e) => setForm(withPurchaseDay(form, e.target.value))} disabled={till} />
                </Field>
                <Field label="First payroll month" htmlFor="purchase-month" required help="Payroll starts to take it back in this month">
                    <Input id="purchase-month" type="month" min={form.purchased_on.slice(0, 7)} value={form.recover_from} onChange={(e) => change({ recover_from: e.target.value })} />
                </Field>
                <Field label="Take it back in how many months" htmlFor="purchase-months" required help={!problem && months > 1 ? `About ${formatMoney(Number(form.amount) / months)} a month` : '1 takes the whole amount at once'}>
                    <Input id="purchase-months" type="number" min="1" max={MAX_MONTHS} step="1" value={form.months} onChange={(e) => change({ months: e.target.value })} />
                </Field>
            </form>
        </Dialog>
    );
}
