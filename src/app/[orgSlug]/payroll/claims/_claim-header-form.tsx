'use client';

import { useState } from 'react';

import { PersonPicker } from '@/components/hrm/person-picker';
import { Combobox } from '@/components/ui/combobox';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/form';
import { useCostCenterOptions, useProjectOptions } from '@/hooks/use-option-hooks';
import { type Claim } from '@/lib/api/payroll';
import { CLAIM_TYPES, claimPayment, claimTotal, type ClaimForm } from '@/lib/claim';
import { formatMoney } from '@/lib/utils';

/** The fields of a claim. The employee and the type of a saved claim stay; an approved one is locked. */
export function ClaimFields({ form, change, claim, locked }: { form: ClaimForm; change: (patch: Partial<ClaimForm>) => void; claim?: Claim; locked?: boolean }) {
    const projects = useProjectOptions();
    const costCenters = useCostCenterOptions();
    const [name, setName] = useState(claim?.employee_name ?? '');
    const isPerDiem = form.claim_type === 'per_diem';
    const hasExpenses = form.claim_type === 'reimbursement' || form.claim_type === 'other';
    const type = CLAIM_TYPES.find((t) => t.value === form.claim_type);

    return (
        <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Employee" htmlFor="claim-employee" required>
                <PersonPicker
                    id="claim-employee"
                    value={form.employee_id}
                    valueLabel={name}
                    onChange={(employee_id, chosen) => {
                        change({ employee_id });
                        setName(chosen);
                    }}
                    disabled={!!claim}
                />
            </Field>
            <Field label="Type" htmlFor="claim-type" required help={claim ? undefined : type?.next}>
                <Select id="claim-type" value={form.claim_type} disabled={!!claim} onChange={(e) => change({ claim_type: e.target.value })}>
                    {CLAIM_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                            {t.label}
                        </option>
                    ))}
                </Select>
            </Field>

            {isPerDiem && (
                <>
                    <Field label="Days" htmlFor="claim-days" required={!claim}>
                        <Input id="claim-days" type="number" min="0" step="0.5" value={form.days} disabled={locked} onChange={(e) => change({ days: e.target.value })} />
                    </Field>
                    <Field label="Rate per day" htmlFor="claim-rate" required={!claim}>
                        <Input id="claim-rate" type="number" min="0" step="0.01" value={form.rate} disabled={locked} onChange={(e) => change({ rate: e.target.value })} />
                    </Field>
                </>
            )}

            <Field label="Date" htmlFor="claim-date" required help="Payroll pays the claim in this month or later.">
                <Input id="claim-date" type="date" value={form.date} disabled={locked} onChange={(e) => change({ date: e.target.value })} />
            </Field>
            {(claim || isPerDiem) && (
                <Field label="Total">
                    <div className="flex h-10 items-center rounded-lg border border-input bg-muted px-3 text-sm font-semibold">{formatMoney(claimTotal(form, claim?.amount))}</div>
                </Field>
            )}
            {hasExpenses && (
                <Field label="Category" htmlFor="claim-category">
                    <Input id="claim-category" value={form.category} disabled={locked} placeholder="For example travel or meals" onChange={(e) => change({ category: e.target.value })} />
                </Field>
            )}
            <Field label="Project" htmlFor="claim-project">
                <Combobox id="claim-project" value={form.project_id} disabled={locked} onChange={(project_id) => change({ project_id })} options={projects.options} loading={projects.isLoading} placeholder="No project" />
            </Field>
            <Field label="Cost centre" htmlFor="claim-cost-centre">
                <Combobox
                    id="claim-cost-centre"
                    value={form.cost_center_id}
                    disabled={locked}
                    onChange={(cost_center_id) => change({ cost_center_id })}
                    options={costCenters.options}
                    loading={costCenters.isLoading}
                    placeholder="No cost centre"
                />
            </Field>
            <Field label="Taxable" htmlFor="claim-taxable" className="sm:col-span-2" help={claimPayment(form)}>
                <Switch id="claim-taxable" checked={form.taxable} disabled={locked} onChange={(taxable) => change({ taxable })} />
            </Field>
            <Field label="Description" htmlFor="claim-description" className="sm:col-span-2">
                <Textarea id="claim-description" rows={3} value={form.description} disabled={locked} onChange={(e) => change({ description: e.target.value })} />
            </Field>
        </div>
    );
}
