'use client';

import { useEffect, useState } from 'react';

import { PersonPicker } from '@/components/hrm/person-picker';
import { Button } from '@/components/ui/base';
import { Combobox } from '@/components/ui/combobox';
import { DataTable } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select, Switch } from '@/components/ui/form';
import { useLoanSchedule, useLoanTypes, useSaveLoan } from '@/hooks/use-payroll-settings';
import { normalizeList } from '@/lib/api/drf';
import { extractApiError } from '@/lib/api/error';
import { type InterestMethod, type InterestPeriod, type Loan, type LoanInput, type LoanType } from '@/lib/api/payroll-settings';
import { isoDay } from '@/lib/date-range';
import { formatMoney } from '@/lib/utils';

export const INTEREST_METHODS: { value: InterestMethod; label: string }[] = [
    { value: 'none', label: 'No interest' },
    { value: 'flat', label: 'On the full amount lent (flat)' },
    { value: 'reducing', label: 'On what is still owed (reducing balance)' }
];

export const INTEREST_PERIODS: { value: InterestPeriod; label: string }[] = [
    { value: 'year', label: 'a year' },
    { value: 'month', label: 'a month' },
    { value: 'once', label: 'once, for the whole loan' }
];

const FORM = 'loan-form';

interface LoanForm {
    employee: string;
    employeeName: string;
    type: string;
    amount: string;
    months: string;
    first: string; // YYYY-MM
    method: InterestMethod;
    rate: string;
    period: InterestPeriod;
    fringe: boolean;
    /** Empty = the installment worked out from the terms. */
    installment: string;
}

const trim = (n?: string) => (n && Number(n) ? String(Number(n)) : '');

function formOf(loan: Loan | null, employeeName: string): LoanForm {
    if (!loan)
        return { employee: '', employeeName: '', type: '', amount: '', months: '', first: isoDay().slice(0, 7), method: 'none', rate: '', period: 'year', fringe: false, installment: '' };
    return {
        employee: String(loan.employee_id ?? loan.employee ?? ''),
        employeeName,
        type: loan.loan_type_id ?? '',
        amount: trim(loan.principal_amount),
        months: String(loan.no_of_installments || loan.installments || ''),
        first: (loan.start_date ?? '').slice(0, 7),
        method: loan.interest_method ?? 'none',
        rate: trim(loan.interest_rate),
        period: loan.interest_period ?? 'year',
        fringe: loan.fringe_benefit ?? false,
        installment: loan.own_installment ? trim(loan.monthly_installment) : ''
    };
}

/** What the API gets. Once payroll recovered from the loan only the type and the installment may change. */
function inputOf(f: LoanForm, locked: boolean): LoanInput {
    if (locked) return { loan_type_id: f.type, monthly_installment: f.installment };
    return {
        employee_id: f.employee,
        loan_type_id: f.type,
        principal_amount: f.amount,
        no_of_installments: Number(f.months) || 0,
        monthly_installment: f.installment,
        interest_method: f.method,
        interest_rate: f.method === 'none' ? '0' : f.rate,
        interest_period: f.period,
        fringe_benefit: f.fringe,
        start_date: f.first ? `${f.first}-01` : ''
    };
}

/**
 * Issue a loan or correct one. A new loan starts with the usual terms of its type. The panel shows
 * what the terms cost before anything is saved: the installment, the interest and how it is worked out.
 * Mount it for one loan at a time (key), so the form starts from that loan.
 */
export function LoanDialog({ loan, employeeName = '', onClose }: { loan: Loan | null; employeeName?: string; onClose: () => void }) {
    const [f, setForm] = useState(() => formOf(loan, employeeName));
    const change = (patch: Partial<LoanForm>) => setForm((old) => ({ ...old, ...patch }));
    const locked = !!loan?.locked;
    const save = useSaveLoan();

    const { data: typeData, isLoading: typesLoading } = useLoanTypes({ limit: 200 });
    const types = normalizeList<LoanType>(typeData).results;
    const choices = types.filter((t) => t.is_active !== false || t.id === f.type).map((t) => ({ value: t.id, label: t.title }));

    const pickType = (id: string) => {
        const t = types.find((x) => x.id === id);
        if (loan || !t) return change({ type: id });
        change({
            type: id,
            method: t.interest_method ?? 'none',
            rate: trim(t.interest_rate),
            period: t.interest_period ?? 'year',
            months: t.installments ? String(t.installments) : f.months,
            fringe: t.fringe_benefit ?? false
        });
    };

    const missing = !f.employee
        ? 'Choose the employee.'
        : !f.type
          ? 'Choose the loan type.'
          : !locked && !(Number(f.amount) > 0)
            ? 'Enter the loan amount.'
            : !locked && !(Number(f.months) > 0)
              ? 'Enter the number of monthly payments.'
              : !locked && !f.first
                ? 'Choose the first month payroll takes an installment.'
                : !locked && f.method !== 'none' && !(Number(f.rate) > 0)
                  ? 'Enter the interest rate, or choose no interest.'
                  : '';

    // The schedule follows the form, a moment after the last key.
    const input = inputOf(f, false);
    const wanted = JSON.stringify(input);
    const [asked, setAsked] = useState('');
    useEffect(() => {
        const t = setTimeout(() => setAsked(wanted), 400);
        return () => clearTimeout(t);
    }, [wanted]);
    const schedule = useLoanSchedule(!missing && !locked && asked === wanted ? input : null);
    const [showMonths, setShowMonths] = useState(false);

    const submit = () => save.mutate({ id: loan?.id, data: inputOf(f, locked) }, { onSuccess: onClose });

    return (
        <Dialog
            open
            onClose={onClose}
            title={loan ? 'Edit loan' : 'Issue a loan'}
            description={locked ? 'Payroll has already recovered from this loan. The employee, the amount and the interest stay; the type and the monthly installment can change.' : undefined}
            maxWidth="max-w-2xl"
            footer={
                <>
                    {missing && <p className="mr-auto self-center text-sm text-muted-foreground">{missing}</p>}
                    <Button variant="outline" size="sm" onClick={onClose} disabled={save.isPending}>
                        Cancel
                    </Button>
                    <Button size="sm" type="submit" form={FORM} disabled={save.isPending || !!missing}>
                        {save.isPending ? 'Saving…' : loan ? 'Save changes' : 'Issue loan'}
                    </Button>
                </>
            }
        >
            <form
                id={FORM}
                onSubmit={(e) => {
                    e.preventDefault();
                    if (!missing) submit();
                }}
                className="grid gap-4 sm:grid-cols-2"
            >
                <Field label="Employee" htmlFor="loan-employee" required help={loan?.on_payslip && !locked ? 'This loan is on a payslip, so it cannot move to another employee.' : undefined}>
                    <PersonPicker id="loan-employee" value={f.employee} valueLabel={f.employeeName} onChange={(employee, name) => change({ employee, employeeName: name })} disabled={locked || loan?.on_payslip} />
                </Field>
                <Field label="Loan type" htmlFor="loan-type" required help={choices.length || typesLoading ? undefined : 'Add loan types under Settings, Payroll, Loans.'}>
                    <Combobox id="loan-type" value={f.type} onChange={pickType} options={choices} loading={typesLoading} placeholder="Choose the loan type" />
                </Field>

                {!locked && (
                    <>
                        <Field label="Amount lent" htmlFor="loan-amount" required>
                            <Input id="loan-amount" type="number" step="0.01" min="0" value={f.amount} onChange={(e) => change({ amount: e.target.value })} />
                        </Field>
                        <Field label="Monthly payments" htmlFor="loan-months" required help="In how many months it is paid back">
                            <Input id="loan-months" type="number" min="1" step="1" value={f.months} onChange={(e) => change({ months: e.target.value })} />
                        </Field>
                        <Field label="First month on payroll" htmlFor="loan-first" required help="Payroll takes the first installment in this month">
                            <Input id="loan-first" type="month" value={f.first} onChange={(e) => change({ first: e.target.value })} />
                        </Field>
                        <Field label="Interest" htmlFor="loan-method">
                            <Select id="loan-method" value={f.method} onChange={(e) => change({ method: e.target.value as InterestMethod, period: e.target.value === 'reducing' && f.period === 'once' ? 'month' : f.period })}>
                                {INTEREST_METHODS.map((m) => (
                                    <option key={m.value} value={m.value}>
                                        {m.label}
                                    </option>
                                ))}
                            </Select>
                        </Field>
                        {f.method !== 'none' && (
                            <>
                                <Field label="Interest rate (%)" htmlFor="loan-rate" required>
                                    <Input id="loan-rate" type="number" step="0.01" min="0" value={f.rate} onChange={(e) => change({ rate: e.target.value })} />
                                </Field>
                                <Field label="The rate is charged" htmlFor="loan-period">
                                    <Select id="loan-period" value={f.period} onChange={(e) => change({ period: e.target.value as InterestPeriod })}>
                                        {INTEREST_PERIODS.filter((p) => f.method === 'flat' || p.value !== 'once').map((p) => (
                                            <option key={p.value} value={p.value}>
                                                {p.label}
                                            </option>
                                        ))}
                                    </Select>
                                </Field>
                            </>
                        )}
                    </>
                )}

                <Field label="Own monthly installment" htmlFor="loan-installment" help="Leave empty to use the installment worked out below">
                    <Input id="loan-installment" type="number" step="0.01" min="0" value={f.installment} onChange={(e) => change({ installment: e.target.value })} />
                </Field>
                {!locked && (
                    <div className="flex items-start gap-3 sm:pt-6">
                        <Switch id="loan-fringe" checked={f.fringe} onChange={(fringe) => change({ fringe })} />
                        <label htmlFor="loan-fringe" className="text-sm">
                            Fringe benefit tax applies
                            <span className="block text-xs text-muted-foreground">Off unless the company pays this tax on cheap staff loans</span>
                        </label>
                    </div>
                )}
            </form>

            {!locked && !missing && (
                <div className="mt-4 rounded-lg border border-border bg-muted/30 p-4" aria-live="polite">
                    {schedule.error ? (
                        <p className="text-sm text-destructive">{scheduleError(schedule.error)}</p>
                    ) : !schedule.data ? (
                        <p className="text-sm text-muted-foreground">Working out the installment…</p>
                    ) : (
                        <>
                            <dl className="grid gap-3 sm:grid-cols-3">
                                <Figure label="Monthly installment" value={schedule.data.installment} strong />
                                <Figure label="Interest in all" value={schedule.data.total_interest} />
                                <Figure label="To repay in all" value={schedule.data.total_to_repay} />
                            </dl>
                            <p className="mt-3 text-sm text-muted-foreground">{schedule.data.formula}</p>
                            {schedule.data.rows.length > 1 && (
                                <button type="button" className="mt-2 text-sm font-medium text-primary hover:underline" aria-expanded={showMonths} onClick={() => setShowMonths(!showMonths)}>
                                    {showMonths ? 'Hide the months' : `Show all ${schedule.data.rows.length} months`}
                                </button>
                            )}
                            {showMonths && (
                                <div className="mt-3 max-h-64 overflow-y-auto rounded-md border border-border bg-background">
                                    <DataTable
                                        ariaLabel="Repayment by month"
                                        rows={schedule.data.rows}
                                        rowKey={(r) => r.number}
                                        columns={[
                                            { header: 'Month', cell: (r) => r.number },
                                            { header: 'Payment', className: 'text-right', headerClassName: 'text-right', cell: (r) => formatMoney(r.payment) },
                                            { header: 'Interest', className: 'text-right', headerClassName: 'text-right', cell: (r) => formatMoney(r.interest) },
                                            { header: 'Still owed', className: 'text-right', headerClassName: 'text-right', cell: (r) => formatMoney(r.balance) }
                                        ]}
                                    />
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}
        </Dialog>
    );
}

function scheduleError(e: unknown): string {
    const said = extractApiError(e, 'The installment could not be worked out');
    return `${said[0].toUpperCase()}${said.slice(1)}${said.endsWith('.') ? '' : '.'}`;
}

function Figure({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
    return (
        <div>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className={strong ? 'text-lg font-bold text-primary' : 'text-lg font-semibold'}>{formatMoney(value)}</dd>
        </div>
    );
}
