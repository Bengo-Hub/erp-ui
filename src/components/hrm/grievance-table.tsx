'use client';

import { Badge } from '@/components/ui/base';
import { DataTable, type Column } from '@/components/ui/data-table';
import { GRIEVANCE_STATUSES, type Grievance, type GrievanceStatus } from '@/lib/api/grievances';
import { formatDate } from '@/lib/utils';

const VARIANT = { new: 'default', in_review: 'warning', resolved: 'success', appealed: 'error', closed: 'secondary', withdrawn: 'outline' } as const;

export function GrievanceBadge({ status, overdue }: { status: GrievanceStatus; overdue?: boolean }) {
    return (
        <span className="inline-flex flex-wrap gap-1">
            <Badge variant={VARIANT[status]}>{GRIEVANCE_STATUSES.find((s) => s.value === status)?.label ?? status}</Badge>
            {overdue && <Badge variant="error">Overdue</Badge>}
        </span>
    );
}

/** Grievances in a list. `own` leaves out who raised it, for the person's own list. */
export function GrievanceTable({
    rows,
    own,
    onOpen,
    isLoading,
    error,
    onRetry,
    emptyTitle,
    emptyDescription
}: {
    rows: Grievance[];
    own?: boolean;
    onOpen: (g: Grievance) => void;
    isLoading?: boolean;
    error?: unknown;
    onRetry?: () => void;
    emptyTitle: string;
    emptyDescription?: string;
}) {
    const columns: Column<Grievance>[] = [
        {
            header: 'Grievance',
            cell: (g) => (
                <div>
                    <p className="font-medium">{g.subject}</p>
                    <p className="text-xs text-muted-foreground">
                        {g.reference}, {g.category}
                    </p>
                </div>
            )
        },
        ...(own ? [] : [{ header: 'Raised by', cell: (g: Grievance) => (g.anonymous ? 'Anonymous' : (g.raised_by?.name ?? '-')) }]),
        { header: 'Raised on', cell: (g) => formatDate(g.created_at) },
        { header: 'Looks into it', cell: (g) => g.handler?.name ?? 'Nobody yet' },
        { header: 'Answer by', cell: (g) => (g.due_date ? formatDate(g.due_date) : '-') },
        { header: 'Status', cell: (g) => <GrievanceBadge status={g.status} overdue={g.overdue} /> }
    ];
    return <DataTable ariaLabel="Grievances" columns={columns} rows={rows} rowKey={(g) => g.id} isLoading={isLoading} error={error} onRetry={onRetry} onRowClick={onOpen} emptyTitle={emptyTitle} emptyDescription={emptyDescription} />;
}
