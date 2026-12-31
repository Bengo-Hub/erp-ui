'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/base';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/form';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { usePlatformComponent, useSavePayComponent } from '@/hooks/use-payroll-settings';
import { type ComponentCategory, type PayrollComponent } from '@/lib/api/payroll-settings';
import {
    calculationsFor,
    componentBody,
    componentFormOf,
    componentProblem,
    EMPLOYER_PARTS,
    isManaged,
    PERCENT_BASES,
    taxTreatmentsFor,
    UNIT_TYPES,
    usesPercentage,
    workedOutBy,
    type Calculation,
    type ComponentForm,
    type EmployerPart
} from '@/lib/pay-component';

const FORM = 'pay-component-form';
export const COMPONENT_NOUN: Record<ComponentCategory, string> = { Earnings: 'earning', Deductions: 'deduction', Benefits: 'benefit' };

interface Choice {
    value: string;
    label: string;
}

const options = (choices: Choice[]) =>
    choices.map((c) => (
        <option key={c.value} value={c.value}>
            {c.label}
        </option>
    ));

/**
 * Adds an earning, a deduction or a benefit, or changes one. A platform owner says whether the change is
 * for this company or the default for all companies. Mount it for one component at a time (key).
 */
export function PayComponentDialog({ category, component, onClose }: { category: ComponentCategory; component?: PayrollComponent; onClose: () => void }) {
    const { isPlatformOwner } = useAppPermissions();
    const [forAll, setForAll] = useState(false);
    // What was typed, over the values of the component.
    const [typed, setTyped] = useState<Partial<ComponentForm>>({});
    const platform = usePlatformComponent(component?.id, forAll);
    const save = useSavePayComponent();

    // For all companies the form shows the platform's own values, not what this company made of them.
    const source = forAll && component ? platform.data : component;
    const ready = !component || !!source;
    const saved = componentFormOf(source, category);
    const form: ComponentForm = { ...saved, ...typed };
    const change = (patch: Partial<ComponentForm>) => setTyped((t) => ({ ...t, ...patch }));

    const noun = COMPONENT_NOUN[category];
    const managed = isManaged(component);
    // Who gets it, and whether it is on, is up to each company.
    const toSave: ComponentForm = forAll ? { ...form, applies_to: saved.applies_to, is_active: saved.is_active } : form;
    const problem = ready ? componentProblem(toSave) : null;
    const taxes = taxTreatmentsFor(category);

    const submit = () => {
        const data = componentBody(toSave, component ? saved : null, category);
        if (!Object.keys(data).length) return onClose();
        save.mutate({ id: component?.id, data, forAll }, { onSuccess: onClose });
    };

    return (
        <Dialog
            open
            onClose={onClose}
            title={component ? `Edit ${component.name}` : `Add ${noun}`}
            description={managed && component ? `${workedOutBy(component)}, so only the name can change.` : undefined}
            maxWidth="max-w-2xl"
            footer={
                <>
                    {problem && <p className="mr-auto self-center text-sm text-muted-foreground">{problem}</p>}
                    <Button variant="outline" size="sm" onClick={onClose} disabled={save.isPending}>
                        Cancel
                    </Button>
                    <Button size="sm" type="submit" form={FORM} disabled={save.isPending || !ready || !!problem}>
                        {save.isPending ? 'Saving…' : forAll ? 'Save for all companies' : 'Save'}
                    </Button>
                </>
            }
        >
            <form
                id={FORM}
                onSubmit={(e) => {
                    e.preventDefault();
                    if (ready && !problem) submit();
                }}
                className="grid gap-4 sm:grid-cols-2"
            >
                {isPlatformOwner && (!component || component.is_platform) && (
                    <Field
                        label={component ? 'Change it for' : 'Add it for'}
                        htmlFor="component-scope"
                        help={forAll ? 'Every company sees this, except where a company has set its own values.' : undefined}
                        className="sm:col-span-2"
                    >
                        <Select
                            id="component-scope"
                            value={forAll ? 'all' : 'company'}
                            onChange={(e) => {
                                setForAll(e.target.value === 'all');
                                if (component) setTyped({});
                            }}
                        >
                            <option value="company">This company only</option>
                            <option value="all">All companies, as the default</option>
                        </Select>
                    </Field>
                )}

                {!ready ? (
                    <div className="sm:col-span-2">{platform.error ? <ErrorState error={platform.error} onRetry={platform.refetch} /> : <LoadingState />}</div>
                ) : (
                    <>
                        <Field label="Name" htmlFor="component-name" required help="Printed on the payslip" className="sm:col-span-2">
                            <Input id="component-name" value={form.name} onChange={(e) => change({ name: e.target.value })} />
                        </Field>
                        {!managed && (
                            <>
                                <ValueFields category={category} form={form} change={change} />
                                {category === 'Deductions' && <EmployerFields form={form} change={change} />}
                                {usesPercentage(form) && (
                                    <Field label="Percentage of" htmlFor="component-base">
                                        <Select id="component-base" value={form.percent_of} onChange={(e) => change({ percent_of: e.target.value })}>
                                            {options(PERCENT_BASES)}
                                        </Select>
                                    </Field>
                                )}

                                {taxes.length > 0 && (
                                    <Field label="Tax" htmlFor="component-tax">
                                        <Select id="component-tax" value={form.taxable_status} onChange={(e) => change({ taxable_status: e.target.value })}>
                                            {options(taxes)}
                                        </Select>
                                    </Field>
                                )}
                                {category === 'Deductions' && (
                                    <Field label="Registration number" htmlFor="component-registration" help="The company's number at the scheme or SACCO">
                                        <Input id="component-registration" value={form.registration_no} onChange={(e) => change({ registration_no: e.target.value })} />
                                    </Field>
                                )}
                                {category === 'Benefits' && (
                                    <SwitchField id="component-noncash" checked={form.non_cash} onChange={(non_cash) => change({ non_cash })} label="Not paid in cash" help="Such as a house or a car: it is taxed, but not added to the net pay" />
                                )}

                                {!forAll && (
                                    <Field label="Who gets it" htmlFor="component-people" help={form.applies_to === 'everyone' ? everyoneHelp(source) : "Give it to people on their own page, under Earnings and deductions"} className="sm:col-span-2">
                                        <Select id="component-people" value={form.applies_to} onChange={(e) => change({ applies_to: e.target.value })}>
                                            <option value="chosen">Only chosen people</option>
                                            <option value="everyone">Everyone on the payroll</option>
                                        </Select>
                                    </Field>
                                )}
                                <Field label="First month" htmlFor="component-from" help="Leave empty when it has always applied">
                                    <Input id="component-from" type="month" value={form.effective_from} onChange={(e) => change({ effective_from: e.target.value })} />
                                </Field>
                                <Field label="Last month" htmlFor="component-to" help="Leave empty when it goes on">
                                    <Input id="component-to" type="month" min={form.effective_from} value={form.effective_to} onChange={(e) => change({ effective_to: e.target.value })} />
                                </Field>
                                <Field label="Description" htmlFor="component-description" className="sm:col-span-2">
                                    <Textarea id="component-description" rows={2} value={form.description} onChange={(e) => change({ description: e.target.value })} />
                                </Field>
                                {!forAll && <SwitchField id="component-active" checked={form.is_active} onChange={(is_active) => change({ is_active })} label="Switched on" help="Payroll leaves it out while it is off" />}
                            </>
                        )}
                    </>
                )}
            </form>
        </Dialog>
    );
}

const everyoneHelp = (c?: PayrollComponent) => `New employees get it by themselves. To leave somebody out, open their own page.${c?.reference_label ? ` Their ${c.reference_label} is entered there too.` : ''}`;

interface PartProps {
    form: ComponentForm;
    change: (patch: Partial<ComponentForm>) => void;
}

/** How the amount is worked out, with only the fields of that way. */
function ValueFields({ category, form, change }: PartProps & { category: ComponentCategory }) {
    const ways = calculationsFor(category);
    const perPerson = form.applies_to === 'everyone' ? undefined : 'Leave empty when it differs from person to person';
    return (
        <>
            {ways.length > 1 && (
                <Field label="Way of calculation" htmlFor="component-calculation">
                    <Select id="component-calculation" value={form.calculation} onChange={(e) => change({ calculation: e.target.value as Calculation })}>
                        {options(ways)}
                    </Select>
                </Field>
            )}
            {form.calculation === 'amount' && (
                <Field label={category === 'Benefits' ? 'Value a month' : 'Amount a month'} htmlFor="component-amount" help={perPerson}>
                    <Money id="component-amount" value={form.amount} onChange={(amount) => change({ amount })} />
                </Field>
            )}
            {form.calculation === 'percentage' && (
                <Field label="Percentage (%)" htmlFor="component-percentage" required>
                    <Money id="component-percentage" max={100} value={form.percentage} onChange={(percentage) => change({ percentage })} />
                </Field>
            )}
            {form.calculation === 'units' && (
                <>
                    <Field label="Paid for each" htmlFor="component-unit">
                        <Select id="component-unit" value={form.unit_type} onChange={(e) => change({ unit_type: e.target.value })}>
                            {options(UNIT_TYPES)}
                        </Select>
                    </Field>
                    <Field label="Rate" htmlFor="component-rate" required>
                        <Money id="component-rate" value={form.unit_rate} onChange={(unit_rate) => change({ unit_rate })} />
                    </Field>
                    <Field label="How many a month" htmlFor="component-quantity" help={perPerson}>
                        <Money id="component-quantity" value={form.quantity} onChange={(quantity) => change({ quantity })} />
                    </Field>
                </>
            )}
        </>
    );
}

/** What the employer pays on top, such as a pension the company also pays into. */
function EmployerFields({ form, change }: PartProps) {
    return (
        <>
            <Field label="The employer's part" htmlFor="component-employer">
                <Select id="component-employer" value={form.employer} onChange={(e) => change({ employer: e.target.value as EmployerPart })}>
                    {options(EMPLOYER_PARTS)}
                </Select>
            </Field>
            {form.employer === 'amount' && (
                <Field label="Employer's amount a month" htmlFor="component-employer-amount" required>
                    <Money id="component-employer-amount" value={form.employer_amount} onChange={(employer_amount) => change({ employer_amount })} />
                </Field>
            )}
            {form.employer === 'percentage' && (
                <Field label="Employer's percentage (%)" htmlFor="component-employer-percentage" required>
                    <Money id="component-employer-percentage" max={100} value={form.employer_percentage} onChange={(employer_percentage) => change({ employer_percentage })} />
                </Field>
            )}
        </>
    );
}

function Money({ id, value, max, onChange }: { id: string; value: string; max?: number; onChange: (value: string) => void }) {
    return <Input id={id} type="number" min="0" max={max} step="0.01" value={value} onChange={(e) => onChange(e.target.value)} />;
}

function SwitchField({ id, label, help, checked, onChange }: { id: string; label: string; help: string; checked: boolean; onChange: (checked: boolean) => void }) {
    return (
        <div className="flex items-start gap-3 sm:pt-6">
            <Switch id={id} checked={checked} onChange={onChange} />
            <label htmlFor={id} className="text-sm">
                {label}
                <span className="block text-xs text-muted-foreground">{help}</span>
            </label>
        </div>
    );
}
