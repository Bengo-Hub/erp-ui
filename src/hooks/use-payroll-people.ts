'use client';

import { useQuery } from '@tanstack/react-query';

import { normalizeList, type ListParams, type Paginated } from '@/lib/api/drf';
import { payrollApi, type PayrollEmployee, type Payslip } from '@/lib/api/payroll';
import { peoplePay, type PersonPay } from '@/lib/people-pay';
import { allRows } from '@/lib/print-sheet';

export type PeoplePayType = 'casual' | 'consultant';

/** A page of the people of one employment type with their pay for a month (YYYY-MM). */
export async function peoplePayApi(type: PeoplePayType, month: string, { page, page_size, department_id, project_id }: ListParams): Promise<Paginated<PersonPay>> {
    const run = { employment_type: type, payment_period: month };
    const [people, slips] = await Promise.all([
        payrollApi.payrollEmployees({ ...run, page, page_size, department_id, project_id }).then((r) => normalizeList<PayrollEmployee>(r)),
        allRows<Payslip>((p) => payrollApi.listRuns({ ...run, ...p }).then((r) => normalizeList(r as Paginated<Payslip> | Payslip[])))
    ]);
    return { data: peoplePay(people.results, slips), total: people.count };
}

export function usePeoplePay(type: PeoplePayType, month: string, params: ListParams) {
    return useQuery({
        // Under the payroll key, so a run that finishes refreshes it.
        queryKey: ['payroll', 'people-pay', type, month, params],
        queryFn: () => peoplePayApi(type, month, params)
    });
}
