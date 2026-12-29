'use client';

import { GrievanceSettingsCard } from '@/components/settings/hr-defaults';
import { PageHeader } from '@/components/ui/page-header';
import { Tabs } from '@/components/ui/tabs';
import { useAppPermissions } from '@/hooks/use-app-permissions';

import { useHrmSettingsTabs } from '../_tabs';

export default function GrievanceSettingsPage() {
    const { tabs, active, onChange } = useHrmSettingsTabs('grievances');
    const { hasPermission } = useAppPermissions();
    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="HR Settings" subtitle="How grievances are sorted and how fast they are answered" />
            <Tabs tabs={tabs} active={active} onChange={onChange} />
            <GrievanceSettingsCard scope="tenant" canEdit={hasPermission('hrm.grievance.manage')} />
        </div>
    );
}
