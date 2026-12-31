'use client';

import { useState } from 'react';

import { PersonPicker } from '@/components/hrm/person-picker';
import { Button } from '@/components/ui/base';
import { Combobox } from '@/components/ui/combobox';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Switch } from '@/components/ui/form';
import { useProjectOptions } from '@/hooks/use-option-hooks';
import { useCreateConsultantVoucher, useWhtRates } from '@/hooks/use-payroll';
import { newVoucherForm, voucherBody, voucherPay, voucherProblem, type VoucherForm } from '@/lib/consultant-voucher';
import { formatMoney } from '@/lib/utils';

const FORM = 'consultant-voucher-form';

/** A new payment voucher. The page mounts it only while it is open. */
export function VoucherDialog({ month, onClose }: { month: string; onClose: () => void }) {
    const [form, setForm] = useState<VoucherForm>(() => newVoucherForm(month));
    const [name, setName] = useState('');
    const projects = useProjectOptions();
    const { data: rates } = useWhtRates();
    const create = useCreateConsultantVoucher();

    const change = (patch: Partial<VoucherForm>) => setForm((f) => ({ ...f, ...patch }));
    const problem = voucherProblem(form, rates);
    const pay = rates && voucherPay(form, rates);

    return (
        <Dialog
            open
            onClose={onClose}
            title="Add voucher"
            maxWidth="max-w-2xl"
            footer={
                <>
                    {problem && <p className="mr-auto self-center text-sm text-muted-foreground">{problem}</p>}
                    <Button variant="outline" size="sm" onClick={onClose} disabled={create.isPending}>
                        Cancel
                    </Button>
                    <Button size="sm" type="submit" form={FORM} disabled={create.isPending || !!problem}>
                        {create.isPending ? 'Saving…' : 'Save'}
                    </Button>
                </>
            }
        >
            <form
                id={FORM}
                onSubmit={(e) => {
                    e.preventDefault();
                    if (!problem) create.mutate(voucherBody(form), { onSuccess: onClose });
                }}
                className="grid gap-4 sm:grid-cols-2"
            >
                <Field label="Consultant" htmlFor="consultant" required className="sm:col-span-2">
                    <PersonPicker
                        id="consultant"
                        value={form.employee_id}
                        valueLabel={name}
                        onChange={(employee_id, chosen) => {
                            change({ employee_id });
                            setName(chosen);
                        }}
                    />
                </Field>
                <Field label="Title" htmlFor="voucher-title" help="What the fee is for. It is printed on the voucher." className="sm:col-span-2">
                    <Input id="voucher-title" value={form.title} onChange={(e) => change({ title: e.target.value })} />
                </Field>
                <Field label="Month" htmlFor="voucher-period" required>
                    <Input id="voucher-period" type="month" value={form.period} onChange={(e) => change({ period: e.target.value })} />
                </Field>
                <Field label="Project" htmlFor="voucher-project">
                    <Combobox id="voucher-project" value={form.project_id} onChange={(project_id) => change({ project_id })} options={projects.options} placeholder="No project" clearable />
                </Field>
                <Field label="Fee before tax" htmlFor="voucher-gross" required>
                    <Input id="voucher-gross" type="number" min="0" step="0.01" value={form.gross_amount} onChange={(e) => change({ gross_amount: e.target.value })} />
                </Field>
                <Field label="Other deductions" htmlFor="voucher-deductions">
                    <Input id="voucher-deductions" type="number" min="0" step="0.01" value={form.deductions_amount} onChange={(e) => change({ deductions_amount: e.target.value })} />
                </Field>
                <div className="flex items-start gap-3">
                    <Switch id="voucher-resident" checked={form.is_resident} onChange={(is_resident) => change({ is_resident })} />
                    <label htmlFor="voucher-resident" className="text-sm">
                        Lives in the country
                        {rates && <span className="block text-xs text-muted-foreground">{`Withholding tax ${Number(rates.resident_rate)}%, or ${Number(rates.non_resident_rate)}% for somebody who lives abroad.`}</span>}
                    </label>
                </div>
                {pay && (
                    <dl className="grid grid-cols-2 gap-y-1 text-sm">
                        <dt className="text-muted-foreground">Withholding tax</dt>
                        <dd className="text-right">{formatMoney(pay.tax)}</dd>
                        <dt className="text-muted-foreground">Net to pay</dt>
                        <dd className="text-right font-semibold">{formatMoney(pay.net)}</dd>
                    </dl>
                )}
            </form>
        </Dialog>
    );
}
