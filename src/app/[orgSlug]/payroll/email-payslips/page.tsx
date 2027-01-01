'use client';

import { Clock, Settings } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Select } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { TabPanel, Tabs } from '@/components/ui/tabs';
import { useAddressTab } from '@/hooks/use-address-tab';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useFilters } from '@/hooks/use-filters';
import { useInheritedValue } from '@/hooks/use-inherited-setting';
import { usePayEmailRecipients, usePayEmailSummary, useSendWaitingPayEmails } from '@/hooks/use-pay-emails';
import { useCompanyZone } from '@/hooks/use-settings';
import { extractApiError } from '@/lib/api/error';
import { formatMonth, todayISO } from '@/lib/format';
import { kindsIn, MONTHLY_KINDS } from '@/lib/pay-email-kinds';
import { PAY_EMAILS_PATH, type PayEmailSettings } from '@/lib/pay-email-settings';
import { isOpen, PAY_EMAIL_STATUSES, waitingText } from '@/lib/pay-emails';
import { lastPayrollMonth, payrollMonths } from '@/lib/payroll-month';
import { cn } from '@/lib/utils';

import { HistoryTab } from './_history';
import { SendTab } from './_send';

const TABS = ['send', 'history'] as const;
const PANEL = 'pay-emails';
/** These numbers always show. The other statuses only when there is an email with one. */
const USUAL = ['scheduled', 'sent', 'failed'];

const linkClass = 'inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

/** A number that filters the list below it. */
function Tile({ label, count, on, onClick }: { label: string; count?: number; on: boolean; onClick: () => void }) {
    return (
        <button
            type="button"
            aria-pressed={on}
            onClick={onClick}
            className={cn(
                'min-w-28 flex-1 rounded-xl border bg-card px-4 py-3 text-left shadow-sm transition-colors hover:bg-accent/5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring sm:flex-none',
                on ? 'border-primary ring-1 ring-primary' : 'border-border'
            )}
        >
            <span className="block text-xl font-bold tabular-nums text-foreground">{count ?? '…'}</span>
            <span className="block text-xs text-muted-foreground">{label}</span>
        </button>
    );
}

/** Payslips, vouchers, casual payments and exit documents by email: who still needs theirs, and what became of every email. */
export default function EmailPayslipsPage() {
    const { orgSlug } = useParams<{ orgSlug: string }>();
    const { hasPermission } = useAppPermissions();
    const canManage = hasPermission('hrm.payroll.manage');
    const zone = useCompanyZone();

    const [tab, openTab] = useAddressTab(TABS, ['month']);
    const start = lastPayrollMonth(todayISO());
    const { values, set } = useFilters({ month: start, status: '', state: '' });
    // The history can show every month at once, a sending is always about one.
    const month = tab === 'send' ? values.month || start : values.month;
    const months = payrollMonths(todayISO(), 1);
    if (month && !months.some((m) => m.value === month)) months.push({ value: month, label: formatMonth(month) });

    const setting = useInheritedValue<PayEmailSettings>(PAY_EMAILS_PATH);
    const summary = usePayEmailSummary(month);
    const people = usePayEmailRecipients(month, {}, !!month);
    const counts = summary.data?.counts;
    const notice = summary.data ? waitingText(summary.data, { now: summary.dataUpdatedAt, zone, onFinanceApproval: !!setting.data?.value.on_finance_approval }) : '';

    const [releasing, setReleasing] = useState(false);
    const sendWaiting = useSendWaitingPayEmails();

    /** Opens a tab with one filter on, or takes the filter off again. */
    const filter = (to: (typeof TABS)[number], patch: { status: string } | { state: string }, on: boolean) => {
        if (tab !== to) openTab(to);
        set(on ? { status: '', state: '' } : patch);
    };

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Email Pay Slips"
                subtitle="Payslips, vouchers, casual payments and exit documents: who still needs theirs, and what became of every email."
                actions={
                    <>
                        <Select aria-label="Payroll month" className="w-44" value={month} onChange={(e) => set({ month: e.target.value })}>
                            {tab === 'history' && <option value="">Every month</option>}
                            {months.map((m) => (
                                <option key={m.value} value={m.value}>
                                    {m.label}
                                </option>
                            ))}
                        </Select>
                        {canManage && (
                            <Link href={`/${orgSlug}/settings/payroll/pay-emails`} className={linkClass}>
                                <Settings className="size-4" aria-hidden /> Settings
                            </Link>
                        )}
                    </>
                }
            />

            {summary.error ? (
                <p role="alert" className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
                    {extractApiError(summary.error, 'The numbers could not be loaded.')}
                    <Button size="sm" variant="outline" onClick={() => void summary.refetch()}>
                        Try again
                    </Button>
                </p>
            ) : (
                <div role="group" aria-label={`Emails ${month ? `of ${formatMonth(month)}` : 'of every month'} by status`} className="flex flex-wrap gap-2">
                    {month && (
                        <Tile
                            label="Not sent yet"
                            count={people.data?.data.filter(isOpen).length}
                            on={tab === 'send' && values.state === 'not_sent'}
                            onClick={() => filter('send', { state: 'not_sent' }, tab === 'send' && values.state === 'not_sent')}
                        />
                    )}
                    {PAY_EMAIL_STATUSES.map(({ value, label }) => {
                        const on = tab === 'history' && values.status === value;
                        return (
                            (USUAL.includes(value) || !!counts?.[value] || on) && (
                                <Tile key={value} label={label} count={counts && (counts[value] ?? 0)} on={on} onClick={() => filter('history', { status: value }, on)} />
                            )
                        );
                    })}
                </div>
            )}

            <div role="status">
                {notice && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
                        <Clock className="size-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
                        <p className="min-w-0 flex-1 text-foreground">{notice}</p>
                        {canManage &&
                            (month ? (
                                <Button size="sm" onClick={() => setReleasing(true)}>
                                    Send now
                                </Button>
                            ) : (
                                <span className="text-xs text-muted-foreground">Choose a month to send them now.</span>
                            ))}
                        {canManage && (
                            <Link href={`/${orgSlug}/settings/payroll/pay-emails`} className={linkClass}>
                                Settings
                            </Link>
                        )}
                    </div>
                )}
            </div>

            <Tabs
                panel={PANEL}
                label="Emails about pay"
                tabs={[
                    { key: 'send', label: 'Send' },
                    { key: 'history', label: 'History' }
                ]}
                active={tab}
                onChange={openTab}
            />
            <TabPanel panel={PANEL} active={tab}>
                {tab === 'send' ? (
                    <SendTab month={month} setting={setting} canManage={canManage} />
                ) : (
                    <HistoryTab month={month} kinds={setting.data ? kindsIn(setting.data.value) : MONTHLY_KINDS} canManage={canManage} />
                )}
            </TabPanel>

            <ConfirmDialog
                open={releasing}
                title={`Send the waiting emails of ${formatMonth(month)} now?`}
                description={`${notice} After this they all go out at once.`}
                confirmLabel="Send now"
                loading={sendWaiting.isPending}
                onCancel={() => setReleasing(false)}
                onConfirm={() => sendWaiting.mutate(month, { onSettled: () => setReleasing(false) })}
            />
        </div>
    );
}
