'use client';

import { AttendancePayCard } from '@/components/payroll/attendance-pay-card';
import { BankFileTemplatesEditor } from '@/components/payroll/bank-file-templates';
import { AttendanceSettingsBoard } from '@/components/settings/attendance-settings';
import { ExitChecklistCard, FinalPayRatesCard, GrievanceSettingsCard, OnboardingChecklistCard } from '@/components/settings/hr-defaults';
import { LeaveDaysCard } from '@/components/settings/leave-days-card';
import { PayEmailsCard } from '@/components/settings/pay-emails-card';
import { TaxCardsCard } from '@/components/settings/tax-cards-card';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/states';
import { useAppPermissions } from '@/hooks/use-app-permissions';

/** The HR values every organisation inherits until it changes its own. */
export default function PlatformHrPage() {
    const { isPlatformOwner } = useAppPermissions();
    if (!isPlatformOwner) {
        return (
            <div className="p-4 sm:p-6">
                <EmptyState title="Platform owners only" description="These defaults are kept by the platform owner. Your organisation's own values are under HR Settings and Payroll Settings." />
            </div>
        );
    }
    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Platform HR defaults" subtitle="Defaults every organisation inherits until it customises its own" />
            <AttendanceSettingsBoard scope="platform" canEdit title="Attendance rules" />
            <LeaveDaysCard scope="platform" canEdit />
            <OnboardingChecklistCard scope="platform" canEdit />
            <ExitChecklistCard scope="platform" canEdit />
            <GrievanceSettingsCard scope="platform" canEdit />
            <AttendancePayCard scope="platform" canEdit />
            <FinalPayRatesCard scope="platform" canEdit />
            <PayEmailsCard scope="platform" canEdit />
            <TaxCardsCard scope="platform" canEdit />
            <section className="space-y-4 pt-4">
                <h2 className="text-lg font-semibold">Bank payment file templates</h2>
                <BankFileTemplatesEditor scope="platform" />
            </section>
        </div>
    );
}
