'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/base';
import { Combobox } from '@/components/ui/combobox';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form';
import { useEmployeeOptions } from '@/hooks/use-employee-options';
import { useProjectOptions } from '@/hooks/use-option-hooks';
import { useSaveCasualLabor } from '@/hooks/use-payroll';
import { CASUAL_PAYMENT_OPTIONS, CASUAL_WAGE_TYPES, type CasualLabor } from '@/lib/api/payroll';
import { canPayBy, CASUAL_PAYEES, casualAmount, casualBody, type CasualForm, casualFormOf, type CasualPayee, casualProblem, isFixedAmount, newCasualForm, withPayee, withWageType } from '@/lib/casual-payment';
import { formatMoney } from '@/lib/utils';

/** Adds a casual payment, or changes one that is not approved yet. */
export function CasualPaymentDialog({ payment, month, onClose }: { payment?: CasualLabor; month: string; onClose: () => void }) {
    const [form, setForm] = useState<CasualForm>(() => (payment ? casualFormOf(payment) : newCasualForm(month)));
    const employees = useEmployeeOptions();
    const projects = useProjectOptions();
    const save = useSaveCasualLabor();

    const set = <K extends keyof CasualForm>(k: K, v: CasualForm[K]) => setForm((f) => ({ ...f, [k]: v }));
    const problem = casualProblem(form);
    const amount = casualAmount(form);
    const fixed = isFixedAmount(form);
    const { payee } = form;

    return (
        <Dialog
            open
            onClose={onClose}
            title={payment ? 'Edit Casual Payment' : 'Add Casual Payment'}
            maxWidth="max-w-2xl"
            footer={
                <>
                    {problem && <p className="mr-auto text-xs text-muted-foreground">{problem}</p>}
                    <Button variant="outline" size="sm" onClick={onClose} disabled={save.isPending}>
                        Cancel
                    </Button>
                    <Button size="sm" onClick={() => save.mutate({ id: payment?.id, data: casualBody(form) }, { onSuccess: onClose })} disabled={save.isPending || !!problem}>
                        {save.isPending ? 'Saving…' : `Save (${formatMoney(amount)})`}
                    </Button>
                </>
            }
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Payment To" htmlFor="payee" help={CASUAL_PAYEES.find((p) => p.value === payee)?.help} className="sm:col-span-2">
                    <Select id="payee" value={payee} onChange={(e) => setForm((f) => withPayee(f, e.target.value as CasualPayee))}>
                        {CASUAL_PAYEES.map((p) => (
                            <option key={p.value} value={p.value}>
                                {p.label}
                            </option>
                        ))}
                    </Select>
                </Field>
                {payee === 'employee' ? (
                    <Field label="Casual Employee" required className="sm:col-span-2">
                        <Combobox value={form.employee_id} onChange={(v) => set('employee_id', v)} options={employees.options} loading={employees.isLoading} placeholder="Select casual employee" />
                    </Field>
                ) : (
                    <>
                        <Field label={payee === 'refund' ? 'Worker Name' : 'Name'} htmlFor="worker_name" required>
                            <Input id="worker_name" value={form.worker_name} onChange={(e) => set('worker_name', e.target.value)} />
                        </Field>
                        <Field label="Phone Number" htmlFor="worker_phone" required={payee === 'named' && form.payment_option === 'mobile_money'}>
                            <Input id="worker_phone" type="tel" inputMode="tel" value={form.worker_phone} onChange={(e) => set('worker_phone', e.target.value)} />
                        </Field>
                        <Field label="ID Number" htmlFor="worker_id_number">
                            <Input id="worker_id_number" value={form.worker_id_number} onChange={(e) => set('worker_id_number', e.target.value)} />
                        </Field>
                    </>
                )}
                {payee === 'refund' && (
                    <Field label="Employee Who Paid" required>
                        <Combobox value={form.engaged_by_employee_id} onChange={(v) => set('engaged_by_employee_id', v)} options={employees.options} loading={employees.isLoading} placeholder="Select employee" />
                    </Field>
                )}
                <Field label="What the Work Was" htmlFor="task_description" required={payee === 'named'} className={payee === 'named' ? undefined : 'sm:col-span-2'}>
                    <Input id="task_description" value={form.task_description} onChange={(e) => set('task_description', e.target.value)} />
                </Field>
                <Field label="Payment Type" htmlFor="wage_type">
                    <Select id="wage_type" value={form.wage_type} onChange={(e) => setForm((f) => withWageType(f, e.target.value))}>
                        {CASUAL_WAGE_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                                {t.label}
                            </option>
                        ))}
                    </Select>
                </Field>
                {!fixed && (
                    <Field label="Quantity (days/hours)" htmlFor="quantity">
                        <Input id="quantity" type="number" min="0" step="0.01" value={form.quantity} onChange={(e) => set('quantity', e.target.value)} />
                    </Field>
                )}
                <Field label={fixed ? 'Amount' : 'Rate'} htmlFor="rate" required>
                    <Input id="rate" type="number" min="0" step="0.01" value={form.rate} onChange={(e) => set('rate', e.target.value)} />
                </Field>
                <Field label="Payment Method" htmlFor="payment_option">
                    <Select id="payment_option" value={form.payment_option} onChange={(e) => set('payment_option', e.target.value)}>
                        {payee !== 'named' && <option value="">The way the employee is always paid</option>}
                        {CASUAL_PAYMENT_OPTIONS.filter((o) => canPayBy(payee, o.value)).map((o) => (
                            <option key={o.value} value={o.value}>
                                {o.label}
                            </option>
                        ))}
                    </Select>
                </Field>
                <Field label="Payroll Month" htmlFor="payroll_month">
                    <Input id="payroll_month" type="month" value={form.payroll_month} onChange={(e) => set('payroll_month', e.target.value)} />
                </Field>
                <Field label="Payment Date" htmlFor="payment_date">
                    <Input id="payment_date" type="date" value={form.payment_date} onChange={(e) => set('payment_date', e.target.value)} />
                </Field>
                <Field label="Project (optional)" className="sm:col-span-2">
                    <Combobox value={form.project_id} onChange={(v) => set('project_id', v)} options={projects.options} placeholder="Select project" />
                </Field>
            </div>
        </Dialog>
    );
}
