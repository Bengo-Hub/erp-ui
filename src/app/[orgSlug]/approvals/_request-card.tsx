'use client';

import { ExternalLink } from 'lucide-react';
import Link from 'next/link';

import { ApprovalActions } from '@/components/hrm/approval-actions';
import { StatusBadge } from '@/components/hrm/status-badge';
import { Card, CardContent } from '@/components/ui/base';
import { ErrorState, Skeleton } from '@/components/ui/states';
import { useApprovalRequest, useDecideApproval } from '@/hooks/use-approvals';
import { moduleLabel, type ApprovalStep } from '@/lib/api/approvals';
import { formatDateTime } from '@/lib/format';

const STEP_LABELS: Record<string, string> = { pending: 'Waiting', approved: 'Approved', rejected: 'Rejected', skipped: 'Skipped', escalated: 'Passed on' };

const whoDecides = (s: ApprovalStep) => s.decided_by || s.approver || 'Anybody with the right to approve';

/** One request with its steps and, for the person it waits for, the decision. */
export function RequestCard({ id, orgSlug, statusLabels }: { id: string; orgSlug: string; statusLabels: Record<string, string> }) {
    const { data: r, isLoading, error, refetch } = useApprovalRequest(id);
    const decide = useDecideApproval();

    if (isLoading) return <Skeleton className="h-36 w-full" />;
    if (error || !r) return <ErrorState error={error ?? new Error('This request no longer exists.')} onRetry={refetch} />;

    const facts = [r.submitted_by && `Sent by ${r.submitted_by}`, formatDateTime(r.created_at), r.employee && `about ${r.employee}`].filter(Boolean).join(', ');
    return (
        <Card>
            <CardContent className="space-y-4 py-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{moduleLabel(r.module)}</p>
                        <h2 className="text-lg font-bold text-foreground">{r.object_reference || moduleLabel(r.module)}</h2>
                        <p className="text-sm text-muted-foreground">{facts}</p>
                    </div>
                    <StatusBadge status={r.status} labels={statusLabels} />
                </div>

                <ol className="space-y-2">
                    {r.steps.map((s) => (
                        <li key={s.sequence} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                            <StatusBadge status={s.status} labels={STEP_LABELS} />
                            <span className="font-medium text-foreground">{s.name}</span>
                            <span className="text-muted-foreground">
                                {whoDecides(s)}
                                {s.decided_at && `, ${formatDateTime(s.decided_at)}`}
                            </span>
                            {s.comment && <span className="basis-full text-muted-foreground">{s.comment}</span>}
                        </li>
                    ))}
                </ol>

                <div className="flex flex-wrap items-center gap-3">
                    <ApprovalActions pending={r.can_decide} onApprove={() => decide.mutate({ id: r.id, approve: true })} onReject={(comment) => decide.mutate({ id: r.id, approve: false, comment })} approving={decide.isPending} rejecting={decide.isPending} />
                    {r.page && (
                        <Link href={`/${orgSlug}${r.page}`} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                            <ExternalLink className="size-3.5" aria-hidden /> Look at it first
                        </Link>
                    )}
                    {r.status === 'pending' && !r.can_decide && <p className="text-sm text-muted-foreground">Waiting for {r.waiting_for || 'somebody with the right to approve'}.</p>}
                </div>
            </CardContent>
        </Card>
    );
}
