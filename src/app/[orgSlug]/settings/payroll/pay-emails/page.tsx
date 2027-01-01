'use client';

import { PayEmailsCard } from '@/components/settings/pay-emails-card';
import { TaxCardsCard } from '@/components/settings/tax-cards-card';
import { PageHeader } from '@/components/ui/page-header';
import { Tabs } from '@/components/ui/tabs';
import { useAppPermissions } from '@/hooks/use-app-permissions';

import { usePayrollSettingsTabs } from '../_tabs';

export default function PayEmailSettingsPage() {
    const { tabs, active, onChange } = usePayrollSettingsTabs('pay-emails');
    const { hasPermission } = useAppPermissions();
    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Payroll Settings" subtitle="When people get their payslip and other papers by email, and what the email says" />
            <Tabs tabs={tabs} active={active} onChange={onChange} />
            <PayEmailsCard scope="tenant" canEdit={hasPermission('hrm.payroll.manage')} />
            <section id="tax-cards" className="scroll-mt-20">
                <TaxCardsCard scope="tenant" canEdit={hasPermission('hrm.payroll.manage')} />
            </section>
        </div>
    );
}
