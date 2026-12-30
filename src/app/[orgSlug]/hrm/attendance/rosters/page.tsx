'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';

import { PermissionGate } from '@/components/auth/permission-gate';
import { Button, Card } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, Pagination, type Column } from '@/components/ui/data-table';
import { PageHeader } from '@/components/ui/page-header';
import { IconButton } from '@/components/ui/tooltip';
import { useDeleteRoster, useRosters } from '@/hooks/use-attendance';
import { type RosterSummary } from '@/lib/api/attendance';
import { normalizeList } from '@/lib/api/drf';
import { PAGE_SIZE } from '@/lib/hrm';
import { repeatText } from '@/lib/roster';
import { formatDate } from '@/lib/utils';

const MANAGE = 'hrm.attendance.manage';

export default function RostersPage() {
    const router = useRouter();
    const base = `/${useParams()?.orgSlug}/hrm/attendance/rosters`;
    const [page, setPage] = useState(1);
    const { data, isLoading, error, refetch } = useRosters({ page, page_size: PAGE_SIZE });
    const { results: rows, count } = normalizeList<RosterSummary>(data);
    const del = useDeleteRoster();
    const [toDelete, setToDelete] = useState<RosterSummary | null>(null);

    const repeats = (r: RosterSummary) => {
        const text = repeatText(r.cycle_days);
        return text[0].toUpperCase() + text.slice(1);
    };
    const columns: Column<RosterSummary>[] = [
        { header: 'Roster', cell: (r) => <span className="font-medium">{r.name}</span> },
        { header: 'Repeats', cell: repeats },
        { header: 'First day', cell: (r) => formatDate(r.start_date) },
        { header: 'People', cell: (r) => r.people },
        {
            header: '',
            className: 'text-right',
            cell: (r) => (
                <PermissionGate permission={MANAGE}>
                    <IconButton
                        label="Delete roster"
                        side="left"
                        onClick={(e) => {
                            e.stopPropagation();
                            setToDelete(r);
                        }}
                    >
                        <Trash2 className="size-4 text-destructive" />
                    </IconButton>
                </PermissionGate>
            )
        }
    ];
    const create = (
        <PermissionGate permission={MANAGE}>
            <Button size="sm" onClick={() => router.push(`${base}/new`)}>
                <Plus className="mr-1.5 size-4" /> New roster
            </Button>
        </PermissionGate>
    );

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Rosters" subtitle="Plans that repeat, with rotating shifts, straight days and days off. Open one to see and change everybody's days." actions={create} />
            <Card>
                <DataTable
                    ariaLabel="Rosters"
                    columns={columns}
                    rows={rows}
                    rowKey={(r) => r.id}
                    isLoading={isLoading}
                    error={error}
                    onRetry={refetch}
                    onRowClick={(r) => router.push(`${base}/${r.id}`)}
                    emptyTitle="No rosters yet"
                    emptyDescription="Make one when people change shifts or get their day off in turns. Everybody else works their usual shift."
                    emptyAction={create}
                />
                {count > PAGE_SIZE && (
                    <div className="border-t border-border">
                        <Pagination page={page} pageSize={PAGE_SIZE} total={count} onPageChange={setPage} />
                    </div>
                )}
            </Card>
            <ConfirmDialog
                open={!!toDelete}
                title={`Delete the roster "${toDelete?.name ?? ''}"?`}
                description="Everybody on it goes back to their usual shift, also for past dates. This cannot be undone."
                confirmLabel="Delete"
                destructive
                loading={del.isPending}
                onCancel={() => setToDelete(null)}
                onConfirm={() => toDelete && del.mutate(toDelete.id, { onSuccess: () => setToDelete(null) })}
            />
        </div>
    );
}
