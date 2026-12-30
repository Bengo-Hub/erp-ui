'use client';

import { AttendanceSettingsCard } from '@/components/settings/attendance-settings';
import { PageHeader } from '@/components/ui/page-header';
import { useAppPermissions } from '@/hooks/use-app-permissions';

/** The company's attendance rules. What it does not change follows the platform. */
export default function AttendanceSettingsPage() {
    const { hasPermission } = useAppPermissions();
    return (
        <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
            <PageHeader title="Attendance settings" subtitle="Clock-in, absence and overtime rules" />
            <AttendanceSettingsCard scope="tenant" canEdit={hasPermission('hrm.attendance.manage')} />
        </div>
    );
}
