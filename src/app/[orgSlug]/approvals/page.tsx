'use client';

import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';

import { ApprovalActions } from '@/components/hrm/approval-actions';
import { StatusBadge } from '@/components/hrm/status-badge';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { PageHeader } from '@/components/ui/page-header';
import { Tabs } from '@/components/ui/tabs';
import { useApprovalRequests, useDecideApproval } from '@/hooks/use-approvals';
import { useFilters } from '@/hooks/use-filters';
import { APPROVAL_MODULES, moduleLabel, type ApprovalRequest } from '@/lib/api/approvals';
import { type FilterField } from '@/lib/filters';
import { formatDateTime } from '@/lib/format';

import { RequestCard } from './_request-card';

/** What each status is called here. */
const STATUS_LABELS: Record<string, string> = { pending: 'Waiting', approved: 'Approved', rejected: 'Rejected', cancelled: 'Withdrawn' };

const FIELDS: FilterField[] = [
    { kind: 'choice', key: 'module', label: 'Kind', options: APPROVAL_MODULES.map((m) => ({ value: m.value, label: m.label })) },
    { kind: 'choice', key: 'status', label: 'Status', options: Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })) }
];

/**
 * Everything put up for approval, whatever it is about. The notices link here with `?request=<id>`,
 * which shows that request on top. The API decides who sees and who decides what: somebody named as an
 * approver needs no permission.
 */
export default function ApprovalsPage() {
    const orgSlug = useParams()?.orgSlug as string;
    const asked = useSearchParams().get('request');
    const filters = useFilters({ mine: 'true', module: '', status: '' });
    const mine = filters.values.mine === 'true';
    const query = useApprovalRequests(filters.list);
    const decide = useDecideApproval();

    const columns: Column<ApprovalRequest>[] = [
        {
            header: 'What',
            cell: (r) => (
                <span className="block min-w-40">
                    <span className="font-medium">{r.object_reference || moduleLabel(r.module)}</span>
                    <span className="block text-xs text-muted-foreground">{[moduleLabel(r.module), r.employee].filter(Boolean).join(', ')}</span>
                </span>
            )
        },
        { header: 'Sent by', cell: (r) => r.submitted_by || '—' },
        { header: 'Sent on', cell: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span> },
        {
            header: 'Status',
            cell: (r) => (
                <>
                    <StatusBadge status={r.status} labels={STATUS_LABELS} />
                    {r.status === 'pending' && r.waiting_for && <span className="mt-1 block text-xs text-muted-foreground">for {r.waiting_for}</span>}
                </>
            )
        },
        {
            header: '',
            className: 'text-right',
            cell: (r) => (
                <div className="flex items-center justify-end gap-2">
                    {r.page && (
                        <Link href={`/${orgSlug}${r.page}`} className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-primary hover:underline">
                            <ExternalLink className="size-3.5" aria-hidden /> Look at it
                        </Link>
                    )}
                    <ApprovalActions
                        size="sm"
                        pending={r.can_decide}
                        onApprove={() => decide.mutate({ id: r.id, approve: true })}
                        onReject={(comment) => decide.mutate({ id: r.id, approve: false, comment })}
                        approving={decide.isPending}
                        rejecting={decide.isPending}
                    />
                </div>
            )
        }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Approvals" subtitle="What waits for your decision, and what was decided" />

            {asked && <RequestCard id={asked} orgSlug={orgSlug} statusLabels={STATUS_LABELS} />}

            <FilteredTable
                header={
                    <div className="border-b border-border px-4 pt-2">
                        <Tabs
                            tabs={[
                                { key: 'true', label: 'Waiting for me' },
                                { key: 'all', label: 'All requests' }
                            ]}
                            active={mine ? 'true' : 'all'}
                            onChange={(tab) => filters.set({ mine: tab, status: '' })}
                        />
                    </div>
                }
                filters={filters}
                fields={mine ? FIELDS.slice(0, 1) : FIELDS}
                noun="request"
                query={query}
                columns={columns}
                rowKey={(r) => r.id}
                emptyTitle={mine ? 'Nothing waits for you' : 'No approval requests'}
                emptyDescription={mine ? 'You get an e-mail when something needs your approval.' : 'Payroll, leave and other requests appear here once they are sent for approval.'}
            />
        </div>
    );
}
