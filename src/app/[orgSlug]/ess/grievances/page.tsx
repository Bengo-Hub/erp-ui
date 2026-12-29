'use client';

import { Plus } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';

import { GrievanceTable } from '@/components/hrm/grievance-table';
import { Button, Card } from '@/components/ui/base';
import { Pagination } from '@/components/ui/data-table';
import { PageHeader } from '@/components/ui/page-header';
import { Tabs } from '@/components/ui/tabs';
import { useMyGrievances } from '@/hooks/use-grievances';
import { normalizeList } from '@/lib/api/drf';
import { type Grievance } from '@/lib/api/grievances';
import { PAGE_SIZE } from '@/lib/hrm';

import { RaiseGrievanceDialog } from './_raise-dialog';

/** The signed-in person's grievances, and those they were asked to look into. Needs no HR permission. */
export default function MyGrievancesPage() {
    const { orgSlug } = useParams<{ orgSlug: string }>();
    const router = useRouter();
    const [tab, setTab] = useState<'mine' | 'assigned'>('mine');
    const [page, setPage] = useState(1);
    const [raising, setRaising] = useState(false);
    const assigned = normalizeList<Grievance>(useMyGrievances('assigned', { page: 1, page_size: 1 }).data).count;
    const { data, isLoading, error, refetch } = useMyGrievances(tab, { page, page_size: PAGE_SIZE });
    const { results: rows, count } = normalizeList<Grievance>(data);

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="My grievances"
                subtitle="Raise a problem at work with HR and follow the answer"
                actions={
                    <Button size="sm" onClick={() => setRaising(true)}>
                        <Plus className="mr-1.5 size-4" /> Raise a grievance
                    </Button>
                }
            />
            {assigned > 0 && (
                <Tabs
                    tabs={[
                        { key: 'mine', label: 'Raised by me' },
                        { key: 'assigned', label: `Given to me (${assigned})` }
                    ]}
                    active={tab}
                    onChange={(key) => {
                        setTab(key as typeof tab);
                        setPage(1);
                    }}
                />
            )}
            <Card>
                <GrievanceTable
                    own={tab === 'mine'}
                    rows={rows}
                    onOpen={(g) => router.push(`/${orgSlug}/ess/grievances/${g.id}`)}
                    isLoading={isLoading}
                    error={error}
                    onRetry={refetch}
                    emptyTitle={tab === 'mine' ? 'No grievances' : 'Nothing given to you'}
                    emptyDescription={tab === 'mine' ? 'An anonymous one is not listed here: nothing links it to you.' : undefined}
                />
                {count > PAGE_SIZE && (
                    <div className="border-t border-border">
                        <Pagination page={page} pageSize={PAGE_SIZE} total={count} onPageChange={setPage} />
                    </div>
                )}
            </Card>
            {raising && <RaiseGrievanceDialog onClose={() => setRaising(false)} />}
        </div>
    );
}
