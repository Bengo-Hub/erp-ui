'use client';

import { normalizeSearchTerm, useDebouncedValue } from '@bengo-hub/shared-ui-lib/search';
import { AlarmClock, Hourglass, MessageSquareWarning } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';

import { GrievanceTable } from '@/components/hrm/grievance-table';
import { Card } from '@/components/ui/base';
import { Pagination } from '@/components/ui/data-table';
import { Select } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { SearchInput } from '@/components/ui/search-input';
import { StatTile } from '@/components/ui/stat-tile';
import { useGrievances, useGrievanceSummary } from '@/hooks/use-grievances';
import { normalizeList } from '@/lib/api/drf';
import { GRIEVANCE_STATUSES, type Grievance } from '@/lib/api/grievances';
import { PAGE_SIZE } from '@/lib/hrm';

/** Grievances HR works on. One that names the reader, or that the reader raised, is never in this list. */
export default function GrievancesPage() {
    const { orgSlug } = useParams<{ orgSlug: string }>();
    const router = useRouter();
    const [filters, setFilters] = useState({ search: '', status: 'waiting', page: 1 });
    const filter = (patch: Partial<typeof filters>) => setFilters((f) => ({ ...f, page: 1, ...patch }));
    const search = useDebouncedValue(normalizeSearchTerm(filters.search));
    const { data: summary } = useGrievanceSummary();
    const { data, isLoading, error, refetch } = useGrievances({ page: filters.page, page_size: PAGE_SIZE, search: search || undefined, status: filters.status || undefined });
    const { results: rows, count } = normalizeList<Grievance>(data);

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Grievances" subtitle="Complaints staff raised, who looks into them and what was answered" />
            <div className="grid gap-4 sm:grid-cols-3">
                <StatTile label="New" value={summary?.new ?? '-'} icon={MessageSquareWarning} />
                <StatTile label="Waiting for an answer" value={summary?.waiting ?? '-'} icon={Hourglass} accent="text-yellow-600" />
                <StatTile label="Overdue" value={summary?.overdue ?? '-'} icon={AlarmClock} accent="text-red-600" />
            </div>
            <Card>
                <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
                    <SearchInput value={filters.search} onChange={(v) => filter({ search: v })} placeholder="Search by reference or subject" className="min-w-[220px] flex-1" />
                    <Select aria-label="Status" className="w-auto" value={filters.status} onChange={(e) => filter({ status: e.target.value })}>
                        <option value="waiting">Waiting for an answer</option>
                        {GRIEVANCE_STATUSES.map((s) => (
                            <option key={s.value} value={s.value}>
                                {s.label}
                            </option>
                        ))}
                        <option value="">Every status</option>
                    </Select>
                </div>
                <GrievanceTable
                    rows={rows}
                    onOpen={(g) => router.push(`/${orgSlug}/hrm/grievances/${g.id}`)}
                    isLoading={isLoading}
                    error={error}
                    onRetry={refetch}
                    emptyTitle="No grievances"
                    emptyDescription="Staff raise them under My Dashboard, My grievances."
                />
                {count > PAGE_SIZE && (
                    <div className="border-t border-border">
                        <Pagination page={filters.page} pageSize={PAGE_SIZE} total={count} onPageChange={(page) => filter({ page })} />
                    </div>
                )}
            </Card>
        </div>
    );
}
