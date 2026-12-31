'use client';

import { useState } from 'react';

import { PersonPicker } from '@/components/hrm/person-picker';
import { Button } from '@/components/ui/base';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Textarea } from '@/components/ui/form';
import { useSavePayRecord } from '@/hooks/use-payroll';
import { useMe } from '@/hooks/useMe';
import { type PayRecord, type PayRecordKind } from '@/lib/api/payroll';
import { todayISO } from '@/lib/format';
import { PAY_RECORD_KINDS, payRecordBody, payRecordFormOf, payRecordProblem, payRecordSaving, type PayRecordForm } from '@/lib/pay-records';
import { formatMoney } from '@/lib/utils';

const FORM = 'pay-record-form';

/**
 * Add or correct a salary advance or a loss. Mount it for one record at a time (key), so the form
 * starts from that record.
 */
export function PayRecordDialog({ kind, record, onClose }: { kind: PayRecordKind; record: PayRecord | null; onClose: () => void }) {
    const { noun, dateLabel } = PAY_RECORD_KINDS[kind];
    const [form, setForm] = useState(() => payRecordFormOf(record, todayISO()));
    const [name, setName] = useState(record?.employee_name ?? '');
    const change = (patch: Partial<PayRecordForm>) => setForm((old) => ({ ...old, ...patch }));
    const { data: me } = useMe();
    const save = useSavePayRecord(kind);

    const repaid = Number(record?.amount_repaid) || 0;
    const problem = payRecordProblem(form, repaid);
    const saving = payRecordSaving(!record, !!form.employee_id && form.employee_id === me?.employeeId);
    const months = Number(form.months);

    return (
        <Dialog
            open
            onClose={onClose}
            title={`${record ? 'Edit' : 'Add'} ${noun}`}
            maxWidth="max-w-xl"
            footer={
                <>
                    <p className="mr-auto self-center text-sm text-muted-foreground">{problem ?? saving.note}</p>
                    <Button variant="outline" size="sm" onClick={onClose} disabled={save.isPending}>
                        Cancel
                    </Button>
                    <Button size="sm" type="submit" form={FORM} disabled={save.isPending || !!problem}>
                        {save.isPending ? 'Saving…' : saving.button}
                    </Button>
                </>
            }
        >
            <form
                id={FORM}
                onSubmit={(e) => {
                    e.preventDefault();
                    if (!problem) save.mutate({ id: record?.id, data: payRecordBody(form) }, { onSuccess: onClose });
                }}
                className="grid gap-4 sm:grid-cols-2"
            >
                <Field label="Employee" htmlFor="record-employee" required className="sm:col-span-2" help={record ? 'The employee cannot be changed. For somebody else, add a new record.' : undefined}>
                    <PersonPicker
                        id="record-employee"
                        value={form.employee_id}
                        valueLabel={name}
                        onChange={(employee_id, chosen) => {
                            change({ employee_id });
                            setName(chosen);
                        }}
                        disabled={!!record}
                    />
                </Field>
                <Field label="Amount" htmlFor="record-amount" required help={repaid > 0 ? `Payroll has already recovered ${formatMoney(repaid)}` : undefined}>
                    <Input id="record-amount" type="number" step="0.01" min="0" value={form.amount} onChange={(e) => change({ amount: e.target.value })} />
                </Field>
                <Field label={dateLabel} htmlFor="record-date" required help="Payroll starts to take it back in this month">
                    <Input id="record-date" type="date" value={form.date} onChange={(e) => change({ date: e.target.value })} />
                </Field>
                <Field label="Take it back in how many months" htmlFor="record-months" required help={!problem && months > 1 ? `About ${formatMoney(Number(form.amount) / months)} a month` : '1 takes the whole amount at once'}>
                    <Input id="record-months" type="number" min="1" step="1" value={form.months} onChange={(e) => change({ months: e.target.value })} />
                </Field>
                <Field label="Reason" htmlFor="record-reason" className="sm:col-span-2" help="The employee sees it on the payslip">
                    <Textarea id="record-reason" rows={2} value={form.reason} onChange={(e) => change({ reason: e.target.value })} />
                </Field>
            </form>
        </Dialog>
    );
}
