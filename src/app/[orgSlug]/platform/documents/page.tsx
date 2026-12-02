'use client';

import { DocumentSettingsManager } from '@/components/documents/document-settings-manager';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/states';
import { useAppPermissions } from '@/hooks/use-app-permissions';

/** The platform defaults every organisation inherits: officer pay, sharing and document templates. */
export default function PlatformDocumentsPage() {
    const { isPlatformOwner } = useAppPermissions();
    if (!isPlatformOwner) {
        return (
            <div className="p-4 sm:p-6">
                <EmptyState title="Platform owners only" description="Platform document defaults are kept by the platform owner. Your organisation's copies are under Settings, Documents." />
            </div>
        );
    }
    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Platform documents" subtitle="Defaults every organisation inherits until it customises its own" />
            <DocumentSettingsManager scope="platform" canEdit />
        </div>
    );
}
