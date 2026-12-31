'use client';

import { PeopleOnPayroll } from '@/components/payroll/people-on-payroll';
import { PageHeader } from '@/components/ui/page-header';
import { Tabs } from '@/components/ui/tabs';
import { useAddressTab } from '@/hooks/use-address-tab';

import { ConsultantVouchers } from './_vouchers';

const TABS = [
    { key: 'people', label: 'Consultants' },
    { key: 'vouchers', label: 'Payment vouchers' }
];

const HOW_PAID = {
    people: 'Consultants are paid by the monthly payroll run, with withholding tax only. Approve the run, make the bank file and upload it at your bank.',
    vouchers: 'Fees paid outside the payroll run, with withholding tax only. Approving a voucher puts it in finance and pays it.'
};

export default function ConsultantsPage() {
    const [tab, setTab] = useAddressTab(['people', 'vouchers']);
    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Consultants" subtitle={HOW_PAID[tab]} />
            <Tabs tabs={TABS} active={tab} onChange={setTab} />
            {tab === 'people' ? <PeopleOnPayroll type="consultant" /> : <ConsultantVouchers />}
        </div>
    );
}
