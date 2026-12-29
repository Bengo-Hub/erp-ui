'use client';

import { ArrowLeft } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';

import { GrievanceCase } from '@/components/hrm/grievance-case';
import { Button } from '@/components/ui/base';

/** A grievance the signed-in person raised, or was asked to look into. */
export default function MyGrievancePage() {
    const { orgSlug, id } = useParams<{ orgSlug: string; id: string }>();
    const router = useRouter();
    return (
        <div className="space-y-4 p-4 sm:p-6">
            <Button variant="ghost" size="sm" onClick={() => router.push(`/${orgSlug}/ess/grievances`)}>
                <ArrowLeft className="mr-1.5 size-4" /> Back to my grievances
            </Button>
            <GrievanceCase id={id} canAct />
        </div>
    );
}
