'use client';

import { Calculator } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';

import { Badge, Button } from '@/components/ui/base';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useFilters } from '@/hooks/use-filters';
import { useDepartmentOptions, useProjectOptions } from '@/hooks/use-option-hooks';
import { peoplePayApi, usePeoplePay, type PeoplePayType } from '@/hooks/use-payroll-people';
import { type FilterField } from '@/lib/filters';
import { formatMonth, todayISO } from '@/lib/format';
import { payrollMonths } from '@/lib/payroll-month';
import { deducted, type PersonPay } from '@/lib/people-pay';
import { type PrintColumn } from '@/lib/print-sheet';
import { formatMoney } from '@/lib/utils';

const VARIANT: Record<PersonPay['state'], 'success' | 'secondary' | 'warning'> = { payslip: 'success', expected: 'secondary', left_out: 'warning' };
const WORDS: Record<PeoplePayType, { noun: string; title: string }> = { casual: { noun: 'casual employee', title: 'Casual employees' }, consultant: { noun: 'consultant', title: 'Consultants' } };
const right = { className: 'text-right', headerClassName: 'text-right' };
const money = (value?: number) => (value === undefined ? '' : formatMoney(value));

const PRINT: PrintColumn<PersonPay>[] = [
    { header: 'Name', text: (p) => p.name, width: 1.6 },
    { header: 'Staff number', text: (p) => p.number, width: 0.8 },
    { header: 'Pay', text: (p) => p.gross?.toFixed(2), number: true },
    { header: 'Taken off', text: (p) => deducted(p)?.toFixed(2), number: true },
    { header: 'Net pay', text: (p) => p.net?.toFixed(2), number: true },
    { header: 'Status', text: (p) => p.note, width: 1.8 }
];

/**
 * Everybody of one employment type with their pay for a month. The amounts come from the one payroll
 * run, which also makes their payslips; nothing is worked out on this page.
 */
export function PeopleOnPayroll({ type }: { type: PeoplePayType }) {
    const orgSlug = useParams()?.orgSlug as string;
    const router = useRouter();
    const { hasPermission } = useAppPermissions();
    const { options: departments } = useDepartmentOptions();
    const { options: projects } = useProjectOptions();

    const filters = useFilters({ month: '', department_id: '', project_id: '' });
    const thisMonth = todayISO().slice(0, 7);
    const month = filters.values.month || thisMonth;
    const fields: FilterField[] = [
        { kind: 'choice', key: 'month', label: 'Month', anyLabel: formatMonth(thisMonth), options: payrollMonths(todayISO()).filter((m) => m.value !== thisMonth) },
        { kind: 'choice', key: 'department_id', label: 'Department', options: departments },
        { kind: 'choice', key: 'project_id', label: 'Project', options: projects }
    ];
    const query = usePeoplePay(type, month, filters.list);
    const { noun, title } = WORDS[type];

    const columns: Column<PersonPay>[] = [
        {
            header: 'Name',
            cell: (p) => (
                <>
                    <Link href={`/${orgSlug}/hrm/employees/${p.id}`} className="font-medium text-primary hover:underline">
                        {p.name || 'No name recorded'}
                    </Link>
                    {p.number && <span className="block text-xs text-muted-foreground">{p.number}</span>}
                </>
            )
        },
        { header: 'Pay', ...right, cell: (p) => money(p.gross) },
        { header: 'Taken off', ...right, cell: (p) => money(deducted(p)) },
        { header: 'Net pay', className: 'text-right font-semibold', headerClassName: 'text-right', cell: (p) => money(p.net) },
        {
            header: 'Status',
            cell: (p) =>
                p.state === 'left_out' ? (
                    <>
                        <Badge variant={VARIANT.left_out}>Not paid by the run</Badge>
                        <span className="mt-1 block text-xs text-muted-foreground">{p.note}</span>
                    </>
                ) : (
                    <Badge variant={VARIANT[p.state]}>{p.note}</Badge>
                )
        }
    ];

    return (
        <FilteredTable
            filters={filters}
            fields={fields}
            noun={noun}
            query={query}
            print={{ title: `${title}, ${formatMonth(month)}`, columns: PRINT, load: (params) => peoplePayApi(type, month, params) }}
            actions={
                hasPermission('hrm.payroll.process') && (
                    <Button size="sm" onClick={() => router.push(`/${orgSlug}/payroll/process?month=${month}&type=${type}`)}>
                        <Calculator className="mr-1.5 size-4" /> Run payroll for {formatMonth(month)}
                    </Button>
                )
            }
            columns={columns}
            rowKey={(p) => p.id}
            emptyTitle={`No ${noun}s`}
            emptyDescription={`Employees with the employment type ${type === 'casual' ? 'Casual' : 'Consultant'} are listed here with their pay.`}
        />
    );
}
