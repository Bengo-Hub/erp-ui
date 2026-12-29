'use client';

import { PermissionGate } from '@/components/auth/permission-gate';
import { ExitChecklistCard, OnboardingChecklistCard } from '@/components/settings/hr-defaults';
import { PageHeader } from '@/components/ui/page-header';
import { Tabs } from '@/components/ui/tabs';
import { useAppPermissions } from '@/hooks/use-app-permissions';

import { useHrmSettingsTabs } from '../_tabs';

export default function ChecklistsPage() {
    const { tabs, active, onChange } = useHrmSettingsTabs('checklists');
    const { hasPermission } = useAppPermissions();
    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="HR Settings" subtitle="Checklists for people who join and people who leave" />
            <Tabs tabs={tabs} active={active} onChange={onChange} />
            <PermissionGate permission="hrm.recruitment.view">
                <OnboardingChecklistCard scope="tenant" canEdit={hasPermission('hrm.recruitment.manage')} />
            </PermissionGate>
            <PermissionGate permission="hrm.exit.view">
                <ExitChecklistCard scope="tenant" canEdit={hasPermission('hrm.exit.manage')} />
            </PermissionGate>
        </div>
    );
}
