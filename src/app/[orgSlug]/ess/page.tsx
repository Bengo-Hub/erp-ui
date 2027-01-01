'use client';

import { CalendarClock, CalendarPlus, ClipboardList, DoorOpen, FilePen, FileText, MessageSquareWarning, Receipt, Timer, Wallet, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

import { ClockInCard } from '@/components/ess/clock-in-card';
import { HeldAssetsCard } from '@/components/hrm/held-assets';
import { MySignatureCard } from '@/components/signature/my-signature-card';
import { Card } from '@/components/ui/base';
import { PageHeader } from '@/components/ui/page-header';
import { StatTile } from '@/components/ui/stat-tile';
import { useMyClearancePoints } from '@/hooks/use-exits';
import { useLeaveBalances } from '@/hooks/use-leave';
import { usePayslips } from '@/hooks/use-payroll';
import { normalizeList } from '@/lib/api/drf';
import { type LeaveBalance } from '@/lib/api/leave';
import { useAuthStore } from '@/store/auth';

interface QuickAction {
    label: string;
    description: string;
    to: string;
    icon: LucideIcon;
}

/** Everybody's own page. Nothing on it needs a permission: the API answers with the person's own records. */
export default function EssDashboardPage() {
    const { orgSlug } = useParams<{ orgSlug: string }>();
    const user = useAuthStore((s) => s.user);
    const name = user?.fullName?.split(' ')[0] || 'there';

    // "mine=true" scopes these to the logged-in employee where the API supports it.
    const { data: balanceData } = useLeaveBalances({ mine: true, year: new Date().getFullYear(), limit: 100 });
    const { data: payslipData } = usePayslips({ mine: true, page_size: 5 });
    const balances = normalizeList<LeaveBalance>(balanceData).results;
    const payslips = normalizeList(payslipData).results;
    const handovers = useMyClearancePoints().data?.length ?? 0;

    const totalLeaveDays = balances.reduce((sum, b) => sum + (Number(b.remaining ?? 0) || 0), 0);

    const actions: QuickAction[] = [
        { label: 'Apply for Leave', description: 'Request time off', to: '/ess/leave', icon: CalendarPlus },
        { label: 'My Leave', description: 'Requests & balances', to: '/ess/leave', icon: CalendarClock },
        { label: 'My Payslips', description: 'Every approved payslip', to: '/ess/payslips', icon: Receipt },
        { label: 'My P9', description: 'The tax card for your yearly return', to: '/ess/p9', icon: FileText },
        { label: 'Attendance', description: 'My attendance records', to: '/hrm/attendance/records', icon: ClipboardList },
        { label: 'Request a correction', description: 'Fix a missed or wrong punch', to: '/hrm/attendance/regularisations', icon: FilePen },
        { label: 'Overtime', description: 'Ask for overtime approval', to: '/hrm/attendance/overtime-requests', icon: Timer },
        { label: 'Timesheets', description: 'My logged hours', to: '/hrm/attendance/timesheets', icon: ClipboardList },
        { label: 'Grievances', description: 'Raise a complaint and follow the answer', to: '/ess/grievances', icon: MessageSquareWarning },
        { label: 'Leaving & Handover', description: handovers ? `${handovers} to sign off` : 'Resign, or sign off a handover', to: '/ess/exit', icon: DoorOpen }
    ];

    return (
        <div className="space-y-6 p-4 sm:p-6">
            <PageHeader title={`Hi, ${name}`} subtitle="Your self-service home" />

            <ClockInCard />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <StatTile label="Leave Balance (days)" value={totalLeaveDays || '—'} icon={CalendarClock} accent="text-green-600" />
                <StatTile label="Recent Payslips" value={payslips.length || '—'} icon={Wallet} accent="text-primary" />
                <StatTile label="Leave Types" value={balances.length || '—'} icon={CalendarPlus} />
            </div>

            <div>
                <h3 className="mb-3 text-sm font-bold text-foreground">Quick actions</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {actions.map((a) => (
                        <Link key={a.label} href={`/${orgSlug}${a.to}`}>
                            <Card className="flex h-full items-start gap-3 p-4 transition-colors hover:bg-accent/5">
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                    <a.icon className="size-5" />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-foreground">{a.label}</p>
                                    <p className="mt-0.5 text-xs text-muted-foreground">{a.description}</p>
                                </div>
                            </Card>
                        </Link>
                    ))}
                </div>
            </div>

            <HeldAssetsCard employeeId="me" title="Company assets in your name" hint="Tell the store if something is missing, broken or no longer with you." hideEmpty />

            <MySignatureCard />
        </div>
    );
}
