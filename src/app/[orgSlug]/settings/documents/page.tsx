'use client';

import { DocumentSettingsManager } from '@/components/documents/document-settings-manager';
import { PageHeader } from '@/components/ui/page-header';
import { useAppPermissions } from '@/hooks/use-app-permissions';

import { SettingsTabs } from '../_tabs';

/** Officer pay policy, share-link default and contract/legal templates, inherited from the platform. */
export default function DocumentSettingsPage() {
    const { hasPermission } = useAppPermissions();
    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Settings" subtitle="Pay policy, contract and legal templates, sharing" />
            <SettingsTabs active="documents" />
            <DocumentSettingsManager scope="tenant" canEdit={hasPermission('business.manage')} />
        </div>
    );
}
