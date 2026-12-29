'use client';

import { ArrowLeft } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';

import { GrievanceCase } from '@/components/hrm/grievance-case';
import { Button } from '@/components/ui/base';
import { useAppPermissions } from '@/hooks/use-app-permissions';

export default function GrievancePage() {
    const { orgSlug, id } = useParams<{ orgSlug: string; id: string }>();
    const router = useRouter();
    const { hasPermission } = useAppPermissions();
    return (
        <div className="space-y-4 p-4 sm:p-6">
            <Button variant="ghost" size="sm" onClick={() => router.push(`/${orgSlug}/hrm/grievances`)}>
                <ArrowLeft className="mr-1.5 size-4" /> Back to grievances
            </Button>
            <GrievanceCase id={id} canAct={hasPermission('hrm.grievance.manage')} />
        </div>
    );
}
