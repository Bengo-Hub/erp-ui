'use client';

import { useState } from 'react';

import { PersonPicker } from '@/components/hrm/person-picker';
import { Button } from '@/components/ui/base';
import { Combobox } from '@/components/ui/combobox';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form';
import { useCostCenterOptions, useProjectOptions } from '@/hooks/use-option-hooks';
import { useSaveProjectAllocation } from '@/hooks/use-payroll';
import { type ProjectAllocation } from '@/lib/api/payroll';
import { allocationBody, allocationFormOf, allocationProblem, type AllocationForm, type AllocationRow, type ShareWay } from '@/lib/project-allocation';

const FORM = 'allocation-form';

/** Charges a part of somebody's pay to a project, or changes that part. Mount it for one row at a time (key). */
export function AllocationDialog({ row, all, onClose }: { row?: AllocationRow; all: ProjectAllocation[]; onClose: () => void }) {
    const projects = useProjectOptions();
    const costCentres = useCostCenterOptions();
    const save = useSaveProjectAllocation();
    const [form, setForm] = useState<AllocationForm>(() => allocationFormOf(row));
    const [name, setName] = useState(row?.employee_name ?? '');
    const change = (patch: Partial<AllocationForm>) => setForm((f) => ({ ...f, ...patch }));
    const problem = allocationProblem(form, all, row?.id);
    const project = projects.options.find((p) => p.value === form.project_id)?.label ?? row?.project ?? '';

    return (
        <Dialog
            open
            onClose={onClose}
            title={row ? 'Edit project share' : 'Add project share'}
            description={row ? 'For another employee, another project or another way of sharing, delete this one and add a new one.' : 'The rest of the pay stays with the department of the employee.'}
            maxWidth="max-w-xl"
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
                    if (!problem) save.mutate({ id: row?.id, data: allocationBody(form, project, !row) }, { onSuccess: onClose });
                }}
                className="grid gap-4 sm:grid-cols-2"
            >
                <Field label="Employee" htmlFor="allocation-employee" required>
                    <PersonPicker
                        id="allocation-employee"
                        value={form.employee_id}
                        valueLabel={name}
                        onChange={(employee_id, chosen) => {
                            change({ employee_id });
                            setName(chosen);
                        }}
                        disabled={!!row}
                    />
                </Field>
                <Field label="Project" htmlFor="allocation-project" required>
                    <Combobox id="allocation-project" value={form.project_id} valueLabel={project} onChange={(project_id) => change({ project_id })} options={projects.options} loading={projects.isLoading} placeholder="Choose a project" disabled={!!row} />
                </Field>
                <Field label="Share" htmlFor="allocation-way">
                    <Select id="allocation-way" value={form.way} disabled={!!row} onChange={(e) => change({ way: e.target.value as ShareWay })}>
                        <option value="percent">Percentage of gross pay</option>
                        <option value="fixed">Fixed amount a month</option>
                    </Select>
                </Field>
                {form.way === 'percent' ? (
                    <Field label="Percentage" htmlFor="allocation-percent" required>
                        <Input id="allocation-percent" type="number" min="0" max="100" step="0.01" value={form.percent} onChange={(e) => change({ percent: e.target.value })} />
                    </Field>
                ) : (
                    <Field label="Amount" htmlFor="allocation-amount" required help="Taken before the percentages of other projects.">
                        <Input id="allocation-amount" type="number" min="0" step="0.01" value={form.amount} onChange={(e) => change({ amount: e.target.value })} />
                    </Field>
                )}
                <Field label="Cost centre" htmlFor="allocation-cost-centre" className="sm:col-span-2">
                    <Combobox
                        id="allocation-cost-centre"
                        value={form.cost_center_id}
                        onChange={(cost_center_id) => change({ cost_center_id })}
                        options={costCentres.options}
                        loading={costCentres.isLoading}
                        placeholder="The one of the employee's department"
                    />
                </Field>
            </form>
        </Dialog>
    );
}
