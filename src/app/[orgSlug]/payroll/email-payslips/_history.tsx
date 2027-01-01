'use client';

import { CircleStop, Send } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { IconButton } from '@/components/ui/tooltip';
import { useFilters } from '@/hooks/use-filters';
import { useDepartmentOptions } from '@/hooks/use-option-hooks';
import { usePayEmailHistory, useResendPayEmail, useStopPayEmail } from '@/hooks/use-pay-emails';
import { useCompanyZone } from '@/hooks/use-settings';
import { type PayEmailEntry, type PayEmailKind, payEmailsApi } from '@/lib/api/pay-emails';
import { type FilterField } from '@/lib/filters';
import { formatDateTime, formatMonth } from '@/lib/format';
import { EMPLOYMENT_TYPES } from '@/lib/hrm';
import { kindLabel, kindOptions } from '@/lib/pay-email-kinds';
import { historyQuery, PAY_EMAIL_STATUSES, PAY_EMAIL_TRIGGERS, statusOf, triggerLabel } from '@/lib/pay-emails';
import { type PrintColumn } from '@/lib/print-sheet';

/** When it went out, or when it goes out. */
const timeOf = (e: PayEmailEntry) => e.sent_at ?? e.scheduled_at;
const subjectOf = (e: PayEmailEntry) => e.subject || 'Wording of the company';

/** Every email about pay with what became of it, of one month or of all of them. */
export function HistoryTab({ month, kinds, canManage }: { month: string; kinds: PayEmailKind[]; canManage: boolean }) {
    const zone = useCompanyZone();
    const { options: departments } = useDepartmentOptions();
    const filters = useFilters({ search: '', kind: '', status: '', trigger: '', from: '', to: '', department_id: '', employment_type: '' });
    const fields: FilterField[] = [
        { kind: 'search', key: 'search', label: 'Search name, address or subject' },
        { kind: 'choice', key: 'status', label: 'Status', options: PAY_EMAIL_STATUSES },
        { kind: 'choice', key: 'kind', label: 'What they get', options: kindOptions(kinds) },
        { kind: 'choice', key: 'trigger', label: 'Sent', options: PAY_EMAIL_TRIGGERS, anyLabel: 'By hand or automatic' },
        { kind: 'period', label: 'Date' },
        { kind: 'choice', key: 'employment_type', label: 'Employment type', options: EMPLOYMENT_TYPES },
        { kind: 'choice', key: 'department_id', label: 'Department', options: departments }
    ];
    const query = usePayEmailHistory(historyQuery(month, filters.list));

    const [asking, setAsking] = useState<{ what: 'stop' | 'resend'; email: PayEmailEntry } | null>(null);
    const stop = useStopPayEmail();
    const resend = useResendPayEmail();
    const done = { onSettled: () => setAsking(null) };
    const about = asking ? `The ${kindLabel(asking.email.kind).toLowerCase()} of ${asking.email.name} for ${formatMonth(asking.email.payment_period)}` : '';

    const columns: Column<PayEmailEntry>[] = [
        {
            header: 'When',
            className: 'whitespace-nowrap',
            cell: (e) => (
                <>
                    {formatDateTime(timeOf(e), zone)}
                    {e.status === 'scheduled' && <span className="block text-xs text-muted-foreground">Goes out then</span>}
                </>
            )
        },
        {
            header: 'Person',
            cell: (e) => (
                <>
                    <span className="font-medium">{e.name}</span>
                    <span className="block text-xs text-muted-foreground">{e.employee_number}</span>
                </>
            )
        },
        { header: 'Email address', className: 'break-all', cell: (e) => e.email || <span className="font-medium text-destructive">No address</span> },
        {
            header: 'What they get',
            cell: (e) => (
                <>
                    {kindLabel(e.kind)}
                    {!month && e.payment_period && <span className="block text-xs text-muted-foreground">{formatMonth(e.payment_period)}</span>}
                </>
            )
        },
        { header: 'Subject', className: 'max-w-64', cell: (e) => <span className={e.subject ? undefined : 'text-muted-foreground'}>{subjectOf(e)}</span> },
        {
            header: 'Status',
            cell: (e) => (
                <>
                    <Badge variant={statusOf(e.status).variant} className="whitespace-nowrap">
                        {statusOf(e.status).label}
                    </Badge>
                    {e.reason && <span className="mt-1 block max-w-56 text-xs text-muted-foreground">{e.reason}</span>}
                </>
            )
        },
        { header: 'Sent by', cell: triggerLabel },
        ...(canManage
            ? [
                  {
                      header: '',
                      className: 'text-right',
                      cell: (e: PayEmailEntry) => (
                          <div className="flex justify-end gap-1">
                              {e.can_cancel && (
                                  <IconButton label="Stop" aria-label={`Stop the email to ${e.name}`} side="left" onClick={() => setAsking({ what: 'stop', email: e })}>
                                      <CircleStop className="size-4 text-destructive" />
                                  </IconButton>
                              )}
                              {e.can_resend && (
                                  <IconButton label="Send again" aria-label={`Send the email to ${e.name} again`} side="left" onClick={() => setAsking({ what: 'resend', email: e })}>
                                      <Send className="size-4" />
                                  </IconButton>
                              )}
                          </div>
                      )
                  }
              ]
            : [])
    ];

    const print: PrintColumn<PayEmailEntry>[] = [
        { header: 'When', text: (e) => formatDateTime(timeOf(e), zone), width: 1.1 },
        { header: 'Name', text: (e) => e.name, width: 1.4 },
        { header: 'Number', text: (e) => e.employee_number, width: 0.7 },
        { header: 'Email address', text: (e) => e.email || 'No address', width: 1.6 },
        { header: 'What they get', text: (e) => kindLabel(e.kind), width: 1.1 },
        { header: 'Month', text: (e) => formatMonth(e.payment_period), width: 0.9 },
        { header: 'Subject', text: subjectOf, width: 1.5 },
        { header: 'Status', text: (e) => statusOf(e.status).label, width: 0.8 },
        { header: 'Reason', text: (e) => e.reason, width: 1.2 },
        { header: 'Sent by', text: triggerLabel }
    ];

    return (
        <>
            <FilteredTable
                filters={filters}
                fields={fields}
                noun="email"
                query={query}
                print={{ title: month ? `Emails about pay, ${formatMonth(month)}` : 'Emails about pay', columns: print, load: (params) => payEmailsApi.history(historyQuery(month, params)) }}
                columns={columns}
                rowKey={(e) => e.id}
                ariaLabel="Emails about pay"
                emptyTitle={month ? `No emails for ${formatMonth(month)} yet` : 'No emails yet'}
                emptyDescription="Emails show here once they are scheduled, by hand or by themselves after an approval."
            />
            <ConfirmDialog
                open={asking?.what === 'stop'}
                title="Stop this email?"
                description={`${about} does not go out. You can still send it later.`}
                confirmLabel="Stop it"
                cancelLabel="Keep it"
                destructive
                loading={stop.isPending}
                onCancel={() => setAsking(null)}
                onConfirm={() => asking && stop.mutate(asking.email.id, done)}
            />
            <ConfirmDialog
                open={asking?.what === 'resend'}
                title="Send this email again?"
                description={`${about} goes out once more, to the address on record now.`}
                confirmLabel="Send again"
                loading={resend.isPending}
                onCancel={() => setAsking(null)}
                onConfirm={() => asking && resend.mutate(asking.email.id, done)}
            />
        </>
    );
}
