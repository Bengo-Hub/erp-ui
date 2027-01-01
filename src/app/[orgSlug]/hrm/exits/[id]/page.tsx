'use client';

import { PdfPreview, useDocumentPreview } from '@bengo-hub/shared-ui-lib/documents';
import { ArrowLeft, Check, FileText, Pencil, UserX, X } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

import { ExitDialog } from '@/components/hrm/exit-dialog';
import { HeldAssetsCard } from '@/components/hrm/held-assets';
import { StatusBadge } from '@/components/hrm/status-badge';
import { Button, Card } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Textarea } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { DetailSkeleton, ErrorState } from '@/components/ui/states';
import { Tabs } from '@/components/ui/tabs';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useHeldAssets } from '@/hooks/use-employees';
import { useExit, useExitStep } from '@/hooks/use-exits';
import { extractApiError } from '@/lib/api/error';
import { EXIT_KIND_LABELS, EXIT_STATUS_LABELS, exitsApi, type ExitDetail } from '@/lib/api/exits';
import { personHint } from '@/lib/api/people';
import { downloadBlob } from '@/lib/download';
import { formatDate, todayISO } from '@/lib/format';

import { ClearanceTab } from './_clearance';
import { ExitDocuments } from './_documents';
import { FinalPayTab } from './_final-pay';
import { InterviewTab } from './_interview';

export default function ExitPage() {
    const { orgSlug, id } = useParams<{ orgSlug: string; id: string }>();
    const router = useRouter();
    const { hasPermission } = useAppPermissions();
    const canManage = hasPermission('hrm.exit.manage');
    const seesPay = hasPermission('hrm.payroll.view');
    const { data: exit, isLoading, error, refetch } = useExit(id);
    const [tab, setTab] = useState('clearance');

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <Button variant="ghost" size="sm" onClick={() => router.push(`/${orgSlug}/hrm/exits`)}>
                <ArrowLeft className="mr-1.5 size-4" /> Back to exits
            </Button>
            {isLoading ? (
                <DetailSkeleton />
            ) : error || !exit ? (
                <ErrorState error={error} onRetry={refetch} />
            ) : (
                <>
                    <Header exit={exit} orgSlug={orgSlug} canManage={canManage} />
                    <Overview exit={exit} />
                    {seesPay && (exit.status === 'open' || exit.status === 'closed') && <ExitDocuments exit={exit} canSend={hasPermission('hrm.payroll.manage')} />}
                    <Tabs
                        tabs={[{ key: 'clearance', label: `Clearance (${exit.clearance_done}/${exit.clearance_total})` }, ...(seesPay ? [{ key: 'pay', label: 'Final pay' }] : []), { key: 'interview', label: 'Exit interview' }]}
                        active={tab}
                        onChange={setTab}
                    />
                    {tab === 'clearance' && (
                        <>
                            <ClearanceTab exit={exit} canManage={canManage} />
                            {exit.status !== 'cancelled' && (
                                <HeldAssetsCard
                                    employeeId={exit.employee.id}
                                    title="Company assets still in their name"
                                    hint="From the asset register in Inventory. A transfer there takes an asset back; what does not come back can be charged on its clearance point."
                                />
                            )}
                        </>
                    )}
                    {tab === 'pay' && seesPay && <FinalPayTab exit={exit} canManage={canManage} />}
                    {tab === 'interview' && <InterviewTab exit={exit} canManage={canManage} />}
                </>
            )}
        </div>
    );
}

function Overview({ exit }: { exit: ExitDetail }) {
    const facts: [string, string][] = [
        ['How it ends', EXIT_KIND_LABELS[exit.kind] ?? exit.kind],
        ['Joined', exit.date_joined ? formatDate(exit.date_joined) : 'Not set'],
        ['Notice given', exit.notice_date ? formatDate(exit.notice_date) : 'None'],
        ['Last working day', formatDate(exit.last_working_day)]
    ];
    return (
        <Card>
            <dl className="grid grid-cols-2 gap-4 p-4 lg:grid-cols-4">
                {facts.map(([label, value]) => (
                    <div key={label}>
                        <dt className="text-xs text-muted-foreground">{label}</dt>
                        <dd className="text-sm font-semibold">{value}</dd>
                    </div>
                ))}
            </dl>
            {(exit.reason || exit.cancel_reason) && (
                <div className="space-y-1 border-t border-border p-4 text-sm">
                    {exit.reason && (
                        <p className="whitespace-pre-wrap">
                            <span className="text-muted-foreground">{exit.requested_by_employee ? 'Their words: ' : 'Reason: '}</span>
                            {exit.reason}
                        </p>
                    )}
                    {exit.cancel_reason && (
                        <p>
                            <span className="text-muted-foreground">Called off: </span>
                            {exit.cancel_reason}
                        </p>
                    )}
                </div>
            )}
        </Card>
    );
}

function Header({ exit, orgSlug, canManage }: { exit: ExitDetail; orgSlug: string; canManage: boolean }) {
    const step = useExitStep(exit.id);
    const [dialog, setDialog] = useState<'edit' | 'accept' | 'cancel' | 'close' | null>(null);
    const shut = () => setDialog(null);
    const { openPreview, previewProps } = useDocumentPreview({ onError: (m) => toast.error(m) });
    const running = exit.status === 'open' || exit.status === 'requested';
    const fileName = (format: 'pdf' | 'docx') => `certificate-of-service-${exit.employee.name.trim().replace(/\s+/g, '-').toLowerCase()}.${format}`;

    const word = () =>
        exitsApi
            .certificate(exit.id, 'docx')
            .then((f) => downloadBlob(f.blob, fileName('docx')))
            .catch((e) => toast.error(extractApiError(e, 'Failed to make the certificate')));

    return (
        <>
            <PageHeader
                title={
                    <span className="flex flex-wrap items-center gap-2">
                        <Link href={`/${orgSlug}/hrm/employees/${exit.employee.id}`} className="hover:underline">
                            {exit.employee.name}
                        </Link>
                        <StatusBadge status={exit.status} labels={EXIT_STATUS_LABELS} />
                    </span>
                }
                subtitle={personHint(exit.employee) || exit.employee.employee_number}
                actions={
                    <>
                        {(exit.status === 'open' || exit.status === 'closed') && (
                            <>
                                <Button size="sm" variant="outline" onClick={() => openPreview(() => exitsApi.certificate(exit.id, 'pdf').then((r) => r.blob), { fileName: fileName('pdf'), title: 'Certificate of service' })}>
                                    <FileText className="mr-1.5 size-4" /> Certificate
                                </Button>
                                <Button size="sm" variant="outline" onClick={word}>
                                    Word
                                </Button>
                            </>
                        )}
                        {canManage && exit.status === 'open' && (
                            <Button size="sm" variant="outline" onClick={() => setDialog('edit')}>
                                <Pencil className="mr-1.5 size-4" /> Change dates
                            </Button>
                        )}
                        {canManage && running && (
                            <Button size="sm" variant="outline" onClick={() => setDialog('cancel')}>
                                <X className="mr-1.5 size-4" /> {exit.status === 'requested' ? 'Decline' : 'Cancel exit'}
                            </Button>
                        )}
                        {canManage && exit.status === 'requested' && (
                            <Button size="sm" onClick={() => setDialog('accept')}>
                                <Check className="mr-1.5 size-4" /> Accept
                            </Button>
                        )}
                        {/* erp-api closes a due exit every hour; this is for who does not want to wait. */}
                        {canManage && exit.status === 'open' && exit.last_working_day < todayISO() && (
                            <Button size="sm" onClick={() => setDialog('close')}>
                                <UserX className="mr-1.5 size-4" /> Mark as left
                            </Button>
                        )}
                    </>
                }
            />
            {dialog === 'edit' && <ExitDialog exit={exit} onClose={shut} />}
            {dialog === 'accept' && <AcceptDialog exit={exit} onClose={shut} />}
            {dialog === 'cancel' && <CancelDialog exit={exit} onClose={shut} />}
            <ConfirmDialog
                open={dialog === 'close'}
                title={`Has ${exit.employee.name} left?`}
                description={<CloseNotes exit={exit} />}
                confirmLabel="Mark as left"
                destructive
                loading={step.isPending}
                onCancel={shut}
                onConfirm={() => step.mutate({ do: 'close' }, { onSettled: shut })}
            />
            <PdfPreview {...previewProps} />
        </>
    );
}

/** What is still open, so nobody closes an exit by surprise. The API refuses it before the last day has passed. */
function CloseNotes({ exit }: { exit: ExitDetail }) {
    const open = exit.clearance_total - exit.clearance_done;
    const held = useHeldAssets(exit.employee.id).data?.data.length ?? 0;
    return (
        <div className="space-y-2">
            <p>They leave active staff with {formatDate(exit.last_working_day)} as their last day and their running contracts end. The record stays. Their login is not closed: do that under Users.</p>
            {open > 0 && <p className="text-destructive">{open === 1 ? 'One clearance point is' : `${open} clearance points are`} still open.</p>}
            {held > 0 && <p className="text-destructive">{held === 1 ? 'One company asset is' : `${held} company assets are`} still in their name.</p>}
            {exit.final_pay_state === 'not_confirmed' && <p className="text-destructive">The final pay is not confirmed. You can still do that afterwards.</p>}
        </div>
    );
}

function AcceptDialog({ exit, onClose }: { exit: ExitDetail; onClose: () => void }) {
    const step = useExitStep(exit.id);
    const [day, setDay] = useState(exit.last_working_day);
    return (
        <Dialog
            open
            onClose={onClose}
            title="Accept the resignation"
            description="Starts the clearance list. The person gets a message."
            footer={
                <>
                    <Button variant="outline" size="sm" onClick={onClose} disabled={step.isPending}>
                        Back
                    </Button>
                    <Button size="sm" disabled={!day || step.isPending} onClick={() => step.mutate({ do: 'accept', last_working_day: day }, { onSuccess: onClose })}>
                        {step.isPending ? 'Saving' : 'Accept'}
                    </Button>
                </>
            }
        >
            <Field label="Last working day" htmlFor="accept-day" required help={`They asked for ${formatDate(exit.last_working_day)}.`}>
                <Input id="accept-day" type="date" value={day} min={exit.notice_date || undefined} onChange={(e) => setDay(e.target.value)} />
            </Field>
        </Dialog>
    );
}

function CancelDialog({ exit, onClose }: { exit: ExitDetail; onClose: () => void }) {
    const step = useExitStep(exit.id);
    const [reason, setReason] = useState('');
    const declining = exit.status === 'requested';
    return (
        <Dialog
            open
            onClose={onClose}
            title={declining ? 'Decline the resignation' : 'Cancel the exit'}
            description={declining ? 'The person reads your reason.' : 'They stay on staff. A final pay that waits for payroll is taken back.'}
            footer={
                <>
                    <Button variant="outline" size="sm" onClick={onClose} disabled={step.isPending}>
                        Back
                    </Button>
                    <Button variant="destructive" size="sm" disabled={!reason.trim() || step.isPending} onClick={() => step.mutate({ do: 'cancel', reason: reason.trim() }, { onSuccess: onClose })}>
                        {step.isPending ? 'Saving' : declining ? 'Decline' : 'Cancel exit'}
                    </Button>
                </>
            }
        >
            <Field label="Reason" htmlFor="cancel-reason" required>
                <Textarea id="cancel-reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
            </Field>
        </Dialog>
    );
}
