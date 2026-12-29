'use client';

import { normalizeSearchTerm, useDebouncedValue } from '@bengo-hub/shared-ui-lib/search';
import { CalendarClock, DoorOpen, MailQuestion, Plus } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';

import { PermissionGate } from '@/components/auth/permission-gate';
import { ExitDialog } from '@/components/hrm/exit-dialog';
import { StatusBadge } from '@/components/hrm/status-badge';
import { Badge, Button, Card } from '@/components/ui/base';
import { DataTable, Pagination, type Column } from '@/components/ui/data-table';
import { Select } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { SearchInput } from '@/components/ui/search-input';
import { StatTile } from '@/components/ui/stat-tile';
import { useExits, useExitSummary } from '@/hooks/use-exits';
import { normalizeList } from '@/lib/api/drf';
import { EXIT_KIND_LABELS, EXIT_KINDS, EXIT_STATUS_LABELS, FINAL_PAY_LABELS, type ExitRow } from '@/lib/api/exits';
import { personHint } from '@/lib/api/people';
import { PAGE_SIZE } from '@/lib/hrm';
import { formatDate } from '@/lib/utils';

/** Everybody who is leaving or has left: notice, clearance, last pay and certificate. */
export default function ExitsPage() {
    const { orgSlug } = useParams<{ orgSlug: string }>();
    const router = useRouter();
    const [filters, setFilters] = useState({ search: '', status: '', kind: '', page: 1 });
    const filter = (patch: Partial<typeof filters>) => setFilters((f) => ({ ...f, page: 1, ...patch }));
    const search = useDebouncedValue(normalizeSearchTerm(filters.search));
    const [starting, setStarting] = useState(false);

    const { data: summary } = useExitSummary();
    const { data, isLoading, error, refetch } = useExits({
        page: filters.page,
        page_size: PAGE_SIZE,
        search: search || undefined,
        status: filters.status || undefined,
        kind: filters.kind || undefined
    });
    const { results: rows, count } = normalizeList<ExitRow>(data);
    const open = (id: string) => router.push(`/${orgSlug}/hrm/exits/${id}`);

    const columns: Column<ExitRow>[] = [
        {
            header: 'Employee',
            cell: (x) => (
                <div>
                    <p className="font-medium">{x.employee.name}</p>
                    <p className="text-xs text-muted-foreground">{personHint(x.employee) || x.employee.employee_number}</p>
                </div>
            )
        },
        { header: 'How it ends', cell: (x) => EXIT_KIND_LABELS[x.kind] ?? x.kind },
        { header: 'Last day', cell: (x) => formatDate(x.last_working_day) },
        {
            header: 'Clearance',
            cell: (x) =>
                x.clearance_total ? (
                    <span className={x.clearance_done === x.clearance_total ? 'text-green-600' : undefined}>
                        {x.clearance_done} of {x.clearance_total}
                    </span>
                ) : (
                    '-'
                )
        },
        { header: 'Final pay', cell: (x) => (x.status === 'requested' || x.status === 'cancelled' ? '-' : <Badge variant={x.final_pay_state === 'not_confirmed' ? 'warning' : 'success'}>{FINAL_PAY_LABELS[x.final_pay_state]}</Badge>) },
        { header: 'Status', cell: (x) => <StatusBadge status={x.status} labels={EXIT_STATUS_LABELS} /> }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Exits"
                subtitle="People who are leaving: notice, handover, last pay and certificate of service"
                actions={
                    <PermissionGate permission="hrm.exit.manage">
                        <Button size="sm" onClick={() => setStarting(true)}>
                            <Plus className="mr-1.5 size-4" /> Start exit
                        </Button>
                    </PermissionGate>
                }
            />
            <div className="grid gap-4 sm:grid-cols-3">
                <StatTile label="Resignations to answer" value={summary?.requested ?? '-'} icon={MailQuestion} accent="text-yellow-600" />
                <StatTile label="Exits in progress" value={summary?.open ?? '-'} icon={DoorOpen} />
                <StatTile label="Leaving this month" value={summary?.leaving_this_month ?? '-'} icon={CalendarClock} />
            </div>
            <Card>
                <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
                    <SearchInput value={filters.search} onChange={(v) => filter({ search: v })} placeholder="Search by name or staff number" className="min-w-[220px] flex-1" />
                    <Select aria-label="Status" className="w-auto" value={filters.status} onChange={(e) => filter({ status: e.target.value })}>
                        <option value="">Every status</option>
                        {Object.entries(EXIT_STATUS_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </Select>
                    <Select aria-label="How it ends" className="w-auto" value={filters.kind} onChange={(e) => filter({ kind: e.target.value })}>
                        <option value="">Every reason</option>
                        {EXIT_KINDS.map((k) => (
                            <option key={k.value} value={k.value}>
                                {k.label}
                            </option>
                        ))}
                    </Select>
                </div>
                <DataTable
                    ariaLabel="Exits"
                    columns={columns}
                    rows={rows}
                    rowKey={(x) => x.id}
                    isLoading={isLoading}
                    error={error}
                    onRetry={refetch}
                    onRowClick={(x) => open(x.id)}
                    emptyTitle="No exits"
                    emptyDescription="Start one when somebody resigns, retires or is let go."
                />
                {count > PAGE_SIZE && (
                    <div className="border-t border-border">
                        <Pagination page={filters.page} pageSize={PAGE_SIZE} total={count} onPageChange={(page) => filter({ page })} />
                    </div>
                )}
            </Card>
            {starting && <ExitDialog onClose={() => setStarting(false)} onDone={(x) => open(x.id)} />}
        </div>
    );
}
