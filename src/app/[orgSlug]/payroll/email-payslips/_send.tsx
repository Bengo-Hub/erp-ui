'use client';

import { type UseQueryResult } from '@tanstack/react-query';
import { CalendarClock, Eye, HandHelping, Mail, PenLine } from 'lucide-react';
import { useRef, useState } from 'react';

import { SendPayEmailsDialog } from '@/components/pay-emails/send-dialog';
import { Badge, Button, Card } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { IconButton } from '@/components/ui/tooltip';
import { useFilters } from '@/hooks/use-filters';
import { useDepartmentOptions } from '@/hooks/use-option-hooks';
import { useHandOverPapers, usePayEmailRecipients } from '@/hooks/use-pay-emails';
import { useCompanyZone } from '@/hooks/use-settings';
import { type InheritedRecord } from '@/lib/api/inherited';
import { payEmailsApi, type PayEmailRecipient } from '@/lib/api/pay-emails';
import { type FilterField } from '@/lib/filters';
import { formatCurrency, formatDateTime, formatMonth } from '@/lib/format';
import { EMPLOYMENT_TYPES, PAGE_SIZE } from '@/lib/hrm';
import { type EmailWording, isYearly, kindLabel, kindOptions, MONTHLY_KINDS, papersText, readable, sortedKinds, textsIn } from '@/lib/pay-email-kinds';
import { type PayEmailSettings, textProblem } from '@/lib/pay-email-settings';
import { matchingRecipients, paperNote, RECIPIENT_STATES, refKey, statusOf } from '@/lib/pay-emails';
import { type PrintColumn } from '@/lib/print-sheet';

import { AddressCell } from './_address-cell';
import { TextPanel } from './_text-panel';

const right = { className: 'text-right whitespace-nowrap', headerClassName: 'text-right' };
/** Exit documents have no amount. */
const amountOf = (r: PayEmailRecipient) => (Number(r.amount) ? formatCurrency(r.amount, r.currency) : '');
const aboutPerson = (r: PayEmailRecipient) => [r.employee_number, r.employment_type && readable(r.employment_type)].filter(Boolean).join(', ');

/** Status, time and reason of the last email, as lines. */
function lastEmail({ last_email: last, ready, not_ready }: PayEmailRecipient, zone: string) {
    const open = { label: 'Not sent yet', time: '', reason: '' };
    if (!last) return ready ? open : { ...open, label: 'Not ready', reason: not_ready || 'It has to be approved first.' };
    const time = formatDateTime(last.status === 'scheduled' ? last.scheduled_at : (last.sent_at ?? last.updated_at), zone);
    return { label: statusOf(last.status).label, time: last.status === 'scheduled' ? `Goes out ${time}` : time, reason: last.reason || (ready ? '' : not_ready) || '' };
}

/** Everybody who was paid in a month, to send them their papers. */
export function SendTab({ month, setting, canManage }: { month: string; setting: UseQueryResult<InheritedRecord<PayEmailSettings>>; canManage: boolean }) {
    const zone = useCompanyZone();
    const { options: departments } = useDepartmentOptions();
    const filters = useFilters({ search: '', kind: '', employment_type: '', department_id: '', state: '' });
    const { department_id } = filters.params;
    const { data, isLoading, error, refetch } = usePayEmailRecipients(month, department_id ? { department_id } : {});
    const rows = data?.data ?? [];
    const found = matchingRecipients(rows, filters.values);
    const fields: FilterField[] = [
        { kind: 'search', key: 'search', label: 'Search name, number, address or work' },
        { kind: 'choice', key: 'kind', label: 'What they get', options: kindOptions(sortedKinds([...MONTHLY_KINDS, ...rows.map((r) => r.kind)])) },
        { kind: 'choice', key: 'employment_type', label: 'Employment type', options: EMPLOYMENT_TYPES },
        { kind: 'choice', key: 'department_id', label: 'Department', options: departments },
        { kind: 'choice', key: 'state', label: 'Show', options: RECIPIENT_STATES, anyLabel: 'Everybody' }
    ];

    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
    // Only what the filters leave is sent, on every page of the list.
    const ready = found.filter((r) => r.ready);
    const chosen = ready.filter((r) => selected.has(refKey(r)));
    const allChosen = ready.length > 0 && chosen.length === ready.length;
    const clear = () => setSelected(new Set());
    const toggle = (key: string) =>
        setSelected((now) => {
            const next = new Set(now);
            if (!next.delete(key)) next.add(key);
            return next;
        });

    const [text, setText] = useState<EmailWording>({ subject: '', message: '' });
    const [shown, setShown] = useState('');
    const [personKey, setPersonKey] = useState('');
    const person = rows.find((r) => refKey(r) === personKey) ?? null;
    const panel = useRef<HTMLDivElement>(null);
    const goToPanel = () => {
        panel.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
        panel.current?.focus({ preventScroll: true });
    };
    const texts = setting.data ? textsIn(setting.data.value).filter((t) => !isYearly(t.kind)) : [];

    const [sending, setSending] = useState<'now' | 'later' | null>(null);
    const [handingOver, setHandingOver] = useState(false);
    const handOver = useHandOverPapers();
    const textStops = !!textProblem(text, true);

    const columns: Column<PayEmailRecipient>[] = [
        ...(canManage
            ? [
                  {
                      header: (
                          <input
                              type="checkbox"
                              className="size-4 accent-primary"
                              aria-label={`Select everybody in this list who can get an email (${ready.length})`}
                              disabled={!ready.length}
                              checked={allChosen}
                              ref={(box) => {
                                  if (box) box.indeterminate = chosen.length > 0 && !allChosen;
                              }}
                              onChange={() => (allChosen ? clear() : setSelected(new Set(ready.map(refKey))))}
                          />
                      ),
                      headerClassName: 'w-10',
                      cell: (r: PayEmailRecipient) => (
                          <input
                              type="checkbox"
                              className="size-4 accent-primary"
                              aria-label={r.ready ? `Select the ${kindLabel(r.kind).toLowerCase()} of ${r.name}` : `The ${kindLabel(r.kind).toLowerCase()} of ${r.name} is not ready. ${r.not_ready ?? ''}`}
                              disabled={!r.ready}
                              checked={r.ready && selected.has(refKey(r))}
                              onChange={() => toggle(refKey(r))}
                          />
                      )
                  }
              ]
            : []),
        {
            header: 'Person',
            cell: (r) => (
                <>
                    <span className="font-medium">{r.name}</span>
                    <span className="block text-xs text-muted-foreground">{aboutPerson(r)}</span>
                </>
            )
        },
        {
            header: 'What they get',
            cell: (r) => (
                <>
                    {kindLabel(r.kind)}
                    {paperNote(r) && <span className="block text-xs text-muted-foreground">{paperNote(r)}</span>}
                </>
            )
        },
        { header: 'Email address', cell: (r) => <AddressCell row={r} canManage={canManage} /> },
        { header: 'Amount', ...right, cell: amountOf },
        {
            header: 'Last email',
            cell: (r) => {
                const last = lastEmail(r, zone);
                return (
                    <>
                        <Badge variant={r.last_email ? statusOf(r.last_email.status).variant : 'outline'} className="whitespace-nowrap">
                            {last.label}
                        </Badge>
                        {last.time && <span className="mt-1 block text-xs text-muted-foreground">{last.time}</span>}
                        {last.reason && <span className="mt-1 block max-w-56 text-xs text-muted-foreground">{last.reason}</span>}
                    </>
                );
            }
        },
        {
            header: '',
            ...right,
            cell: (r) => (
                <IconButton
                    label="Preview this email"
                    aria-label={`Preview the email to ${r.name}`}
                    side="left"
                    onClick={() => {
                        setPersonKey(refKey(r));
                        goToPanel();
                    }}
                >
                    <Eye className="size-4" />
                </IconButton>
            )
        }
    ];

    const print: PrintColumn<PayEmailRecipient>[] = [
        { header: 'Name', text: (r) => r.name, width: 1.5 },
        { header: 'Number', text: (r) => r.employee_number, width: 0.7 },
        { header: 'What they get', text: (r) => [kindLabel(r.kind), paperNote(r)].filter(Boolean).join(', '), width: 1.3 },
        { header: 'Email address', text: (r) => r.email || 'No address', width: 1.6 },
        { header: 'Amount', text: (r) => (Number(r.amount) ? r.amount : ''), number: true },
        { header: 'Last email', text: (r) => lastEmail(r, zone).label, width: 0.8 },
        { header: 'Time', text: (r) => lastEmail(r, zone).time },
        { header: 'Reason', text: (r) => lastEmail(r, zone).reason, width: 1.3 }
    ];

    return (
        <div className="grid items-start gap-4 2xl:grid-cols-[minmax(0,1fr)_26rem]">
            <div className="min-w-0 space-y-3">
                <FilteredTable
                    filters={filters}
                    fields={fields}
                    noun="paper"
                    // The API gives everybody at once, so the pages are made here.
                    query={{ data: data && { results: found.slice((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE), count: found.length }, isLoading, error, refetch }}
                    print={{
                        title: `Emails about pay, ${formatMonth(month)}`,
                        columns: print,
                        load: async () => matchingRecipients((await payEmailsApi.recipients({ payment_period: month, ...(department_id && { department_id }) })).data, filters.values)
                    }}
                    actions={
                        <Button size="sm" variant="outline" className="2xl:hidden" onClick={goToPanel}>
                            <PenLine className="mr-1.5 size-4" aria-hidden /> Text and preview
                        </Button>
                    }
                    columns={columns}
                    rowKey={refKey}
                    ariaLabel={`People paid in ${formatMonth(month)}`}
                    emptyTitle={`Nobody was paid in ${formatMonth(month)}`}
                    emptyDescription="Payslips, vouchers and casual payments show here once they are made, and the documents of people who left once their exit is recorded."
                />
                {chosen.length > 0 && (
                    <div role="region" aria-label="Chosen papers" className="sticky bottom-3 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 shadow-lg">
                        <p aria-live="polite" className="mr-auto text-sm font-medium text-foreground">
                            {papersText(chosen)} chosen
                        </p>
                        <Button size="sm" disabled={textStops} onClick={() => setSending('now')}>
                            <Mail className="mr-1.5 size-4" aria-hidden /> Send now
                        </Button>
                        <Button size="sm" variant="outline" disabled={textStops} onClick={() => setSending('later')}>
                            <CalendarClock className="mr-1.5 size-4" aria-hidden /> Schedule
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setHandingOver(true)}>
                            <HandHelping className="mr-1.5 size-4" aria-hidden /> Mark as handed over
                        </Button>
                        <Button size="sm" variant="ghost" onClick={clear}>
                            Clear
                        </Button>
                        {textStops && (
                            <p role="status" className="w-full text-xs text-destructive">
                                The text you wrote is too long. Shorten it before you send.
                            </p>
                        )}
                    </div>
                )}
            </div>

            <div ref={panel} tabIndex={-1} role="region" aria-label="Text and preview" className="scroll-mt-4 rounded-xl outline-none 2xl:sticky 2xl:top-4 2xl:max-h-[calc(100vh-6rem)] 2xl:overflow-y-auto">
                {setting.data && texts.length > 0 ? (
                    <TextPanel
                        texts={texts}
                        setting={setting.data.value}
                        shown={shown}
                        onShow={(key) => {
                            setPersonKey('');
                            setShown(key);
                        }}
                        person={person}
                        text={text}
                        onText={setText}
                        canManage={canManage}
                    />
                ) : (
                    <Card>{setting.error ? <ErrorState error={setting.error} onRetry={setting.refetch} /> : <LoadingState />}</Card>
                )}
            </div>

            {sending && (
                <SendPayEmailsDialog
                    chosen={chosen}
                    text={text}
                    later={sending === 'later'}
                    onClose={(sent) => {
                        setSending(null);
                        if (sent) clear();
                    }}
                />
            )}
            <ConfirmDialog
                open={handingOver}
                title={`Mark ${papersText(chosen)} as handed over?`}
                description="For people who got theirs another way, for example on paper. No email goes out by itself for them any more."
                confirmLabel="Mark as handed over"
                loading={handOver.isPending}
                onCancel={() => setHandingOver(false)}
                onConfirm={() => handOver.mutate(chosen, { onSuccess: clear, onSettled: () => setHandingOver(false) })}
            />
        </div>
    );
}
