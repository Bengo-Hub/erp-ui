'use client';

import { PeopleOnPayroll } from '@/components/payroll/people-on-payroll';
import { PageHeader } from '@/components/ui/page-header';
import { Tabs } from '@/components/ui/tabs';
import { useAddressTab } from '@/hooks/use-address-tab';

import { CasualPayments } from './_casual-payments';

const TABS = [
    { key: 'people', label: 'Employees' },
    { key: 'payments', label: 'Single payments' }
];

const HOW_PAID = {
    people: 'Casual employees are paid by the monthly payroll run. Approve the run, make the bank file and upload it at your bank.',
    payments: 'Payments outside the payroll run. Approve them, make the bank file and upload it at your bank.'
};

export default function CasualEmployeesPage() {
    const [tab, setTab] = useAddressTab(['people', 'payments']);
    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Casual Employees" subtitle={HOW_PAID[tab]} />
            <Tabs tabs={TABS} active={tab} onChange={setTab} />
            {tab === 'people' ? <PeopleOnPayroll type="casual" /> : <CasualPayments />}
        </div>
    );
}
