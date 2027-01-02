'use client';

import { useState } from 'react';

import { PersonPicker } from '@/components/hrm/person-picker';
import { Button } from '@/components/ui/base';
import { Combobox } from '@/components/ui/combobox';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select, Switch } from '@/components/ui/form';
import { useProjectOptions } from '@/hooks/use-option-hooks';
import { useCreateApprovedCasualPayment, useSaveCasualPayment } from '@/hooks/use-payroll';
import { useMe } from '@/hooks/useMe';
import { CASUAL_PAYMENT_OPTIONS, CASUAL_WAGE_TYPES, type CasualPayment } from '@/lib/api/payroll';
import {
    canChangeCasual,
    canPayBy,
    CASUAL_PAYEES,
    casualAmount,
    casualBody,
    type CasualForm,
    casualFormOf,
    type CasualPayee,
    casualProblem,
    isFixedAmount,
    newCasualForm,
    phoneProblem,
    withPayee,
    withWageType
} from '@/lib/casual-payment';
import { formatMoney } from '@/lib/utils';

const FORM = 'casual-payment-form';

/**
 * Adds a casual payment or changes one. After the approval only the payment date, the phone number and
 * the way of paying can change. Mount it for one payment at a time (key).
 */
export function CasualPaymentDialog({ payment, month, onClose }: { payment?: CasualPayment; month: string; onClose: () => void }) {
    const [form, setForm] = useState<CasualForm>(() => (payment ? casualFormOf(payment) : newCasualForm(month)));
    // Names of the people chosen, for the pickers.
    const [names, setNames] = useState({ employee: payment?.employee_id ? (payment.employee_name ?? '') : '', engager: payment?.engaged_by_name ?? '' });
    const projects = useProjectOptions();
    const save = useSaveCasualPayment();
    const createApproved = useCreateApprovedCasualPayment();
    const { data: me } = useMe();
    const saving = save.isPending || createApproved.isPending;
    // Whoever records a payment may approve it too, except one that goes to themselves.
    const aboutMe = !!me?.employeeId && [form.employee_id, form.engaged_by_employee_id].includes(me.employeeId);
    const approves = !payment && !aboutMe;

    const change = (patch: Partial<CasualForm>) => setForm((f) => ({ ...f, ...patch }));
    const booked = !!payment && !canChangeCasual(payment);
    const problem = booked ? phoneProblem(form) : casualProblem(form);
    const fixed = isFixedAmount(form);
    const { payee } = form;

    return (
        <Dialog
            open
            onClose={onClose}
            title={payment ? 'Edit payment' : 'Add payment'}
            description={booked && 'This payment is approved and in the books. Only the payment date, the phone number and the way of paying can still change.'}
            maxWidth="max-w-2xl"
            footer={
                <>
                    {problem && <p className="mr-auto self-center text-sm text-muted-foreground">{problem}</p>}
                    {!problem && !payment && (
                        <p className="mr-auto self-center text-xs text-muted-foreground">{aboutMe ? 'This payment goes to you, so somebody else has to approve it.' : 'An approved payment is in the books and can go into a bank file.'}</p>
                    )}
                    <Button variant="outline" size="sm" onClick={onClose} disabled={saving}>
                        Cancel
                    </Button>
                    {approves && (
                        <Button variant="outline" size="sm" onClick={() => save.mutate({ data: casualBody(form) }, { onSuccess: onClose })} disabled={saving || !!problem}>
                            Save only
                        </Button>
                    )}
                    <Button size="sm" type="submit" form={FORM} disabled={saving || !!problem}>
                        {saving ? 'Saving…' : `${approves ? 'Create and approve' : 'Save'} (${formatMoney(casualAmount(form))})`}
                    </Button>
                </>
            }
        >
            <form
                id={FORM}
                onSubmit={(e) => {
                    e.preventDefault();
                    if (problem) return;
                    if (approves) createApproved.mutate(casualBody(form), { onSuccess: onClose });
                    else save.mutate({ id: payment?.id, data: casualBody(form) }, { onSuccess: onClose });
                }}
                className="grid gap-4 sm:grid-cols-2"
            >
                <Field label="Payment to" htmlFor="payee" help={CASUAL_PAYEES.find((p) => p.value === payee)?.help} className="sm:col-span-2">
                    <Select id="payee" value={payee} disabled={booked} onChange={(e) => setForm((f) => withPayee(f, e.target.value as CasualPayee))}>
                        {CASUAL_PAYEES.map((p) => (
                            <option key={p.value} value={p.value}>
                                {p.label}
                            </option>
                        ))}
                    </Select>
                </Field>
                {payee === 'employee' ? (
                    <Field label="Casual employee" htmlFor="casual-employee" required className="sm:col-span-2">
                        <PersonPicker
                            id="casual-employee"
                            value={form.employee_id}
                            valueLabel={names.employee}
                            disabled={booked}
                            onChange={(employee_id, employee) => {
                                change({ employee_id });
                                setNames((n) => ({ ...n, employee }));
                            }}
                        />
                    </Field>
                ) : (
                    <>
                        <Field label={payee === 'refund' ? 'Name of the worker' : 'Name'} htmlFor="worker_name" required>
                            <Input id="worker_name" value={form.worker_name} disabled={booked} onChange={(e) => change({ worker_name: e.target.value })} />
                        </Field>
                        <Field label="Phone number" htmlFor="worker_phone" required={payee === 'named' && form.payment_option === 'mobile_money'}>
                            <Input id="worker_phone" type="tel" inputMode="tel" value={form.worker_phone} onChange={(e) => change({ worker_phone: e.target.value })} />
                        </Field>
                        <Field label="ID number" htmlFor="worker_id_number">
                            <Input id="worker_id_number" value={form.worker_id_number} disabled={booked} onChange={(e) => change({ worker_id_number: e.target.value })} />
                        </Field>
                    </>
                )}
                {payee === 'refund' && (
                    <Field label="Employee who paid" htmlFor="engaged-by" required>
                        <PersonPicker
                            id="engaged-by"
                            value={form.engaged_by_employee_id}
                            valueLabel={names.engager}
                            disabled={booked}
                            onChange={(engaged_by_employee_id, engager) => {
                                change({ engaged_by_employee_id });
                                setNames((n) => ({ ...n, engager }));
                            }}
                        />
                    </Field>
                )}
                <Field label="What the work was" htmlFor="task_description" required={payee === 'named'} className={payee === 'named' ? undefined : 'sm:col-span-2'}>
                    <Input id="task_description" value={form.task_description} disabled={booked} onChange={(e) => change({ task_description: e.target.value })} />
                </Field>
                <Field label="Payment type" htmlFor="wage_type">
                    <Select id="wage_type" value={form.wage_type} disabled={booked} onChange={(e) => setForm((f) => withWageType(f, e.target.value))}>
                        {CASUAL_WAGE_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                                {t.label}
                            </option>
                        ))}
                    </Select>
                </Field>
                {!fixed && (
                    <Field label="Quantity (days or hours)" htmlFor="quantity">
                        <Input id="quantity" type="number" min="0" step="0.01" value={form.quantity} disabled={booked} onChange={(e) => change({ quantity: e.target.value })} />
                    </Field>
                )}
                <Field label={fixed ? 'Amount' : 'Rate'} htmlFor="rate" required>
                    <Input id="rate" type="number" min="0" step="0.01" value={form.rate} disabled={booked} onChange={(e) => change({ rate: e.target.value })} />
                </Field>
                <Field label="Payment method" htmlFor="payment_option">
                    <Select id="payment_option" value={form.payment_option} onChange={(e) => change({ payment_option: e.target.value })}>
                        {/* The API keeps the chosen way once the payment is approved, so there is no going back to none. */}
                        {payee !== 'named' && !(booked && payment?.payment_option) && <option value="">The way the employee is always paid</option>}
                        {CASUAL_PAYMENT_OPTIONS.filter((o) => canPayBy(payee, o.value)).map((o) => (
                            <option key={o.value} value={o.value}>
                                {o.label}
                            </option>
                        ))}
                    </Select>
                </Field>
                <Field label="Payroll month" htmlFor="payroll_month">
                    <Input id="payroll_month" type="month" value={form.payroll_month} disabled={booked} onChange={(e) => change({ payroll_month: e.target.value })} />
                </Field>
                <Field label="Payment date" htmlFor="payment_date">
                    <Input id="payment_date" type="date" value={form.payment_date} onChange={(e) => change({ payment_date: e.target.value })} />
                </Field>
                <Field label="Project" htmlFor="casual-project" className="sm:col-span-2">
                    <Combobox id="casual-project" value={form.project_id} onChange={(project_id) => change({ project_id })} options={projects.options} placeholder="No project" disabled={booked} clearable={!booked} />
                </Field>
                {payee === 'named' && !booked && (
                    <>
                        <div className="flex items-start gap-3 sm:pt-6">
                            <Switch id="casual-repeats" checked={form.repeats} onChange={(repeats) => change({ repeats })} />
                            <label htmlFor="casual-repeats" className="text-sm">
                                Repeat every month
                                <span className="block text-xs text-muted-foreground">Each month a copy waits for approval. The amount can be changed before it is approved.</span>
                            </label>
                        </div>
                        {form.repeats && (
                            <Field label="Last month" htmlFor="repeat_until" help="Leave empty to repeat until you stop it">
                                <Input id="repeat_until" type="month" min={form.payroll_month} value={form.repeat_until} onChange={(e) => change({ repeat_until: e.target.value })} />
                            </Field>
                        )}
                    </>
                )}
            </form>
        </Dialog>
    );
}
