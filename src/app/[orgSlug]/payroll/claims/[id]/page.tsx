'use client';

import { ArrowLeft, CheckCircle2, Paperclip, Save, Upload } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useRef, useState } from 'react';

import { Badge, Button, Card } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { PageHeader } from '@/components/ui/page-header';
import { DetailSkeleton, ErrorState } from '@/components/ui/states';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useApproveClaim, useClaim, useSaveClaim, useUploadClaimAttachment } from '@/hooks/use-payroll';
import { useMe } from '@/hooks/useMe';
import { type Claim } from '@/lib/api/payroll';
import { canApproveClaim, canChangeClaim, claimBody, claimFormOf, claimPayment, claimProblem, claimSource, claimStatusLabel, claimTypeLabel, isOwnClaim } from '@/lib/claim';
import { formatMoney } from '@/lib/utils';

import { ClaimFields } from '../_claim-header-form';
import { ClaimItemsTable, MileageTable } from '../_detail-tables';

export default function ClaimDetailPage() {
    const params = useParams();
    const router = useRouter();
    const { data: claim, isLoading, error, refetch } = useClaim((params?.id as string) ?? '');

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <Button variant="ghost" size="sm" onClick={() => router.push(`/${params?.orgSlug as string}/payroll/claims`)}>
                <ArrowLeft className="mr-1.5 size-4" /> Back to claims
            </Button>
            {isLoading ? <DetailSkeleton /> : error || !claim ? <ErrorState error={error} onRetry={refetch} /> : <ClaimEditor key={claim.id} claim={claim} />}
        </div>
    );
}

/** Mounted once per claim, so what is typed stays when a new line brings a new total. */
function ClaimEditor({ claim }: { claim: Claim }) {
    const { hasPermission } = useAppPermissions();
    const canManage = hasPermission('hrm.payroll.manage');
    const locked = !canManage || !canChangeClaim(claim);
    const { data: me } = useMe();
    const mine = isOwnClaim(claim, me?.employeeId);

    const [form, setForm] = useState(() => claimFormOf(claim, ''));
    const [saved, setSaved] = useState(form);
    const changed = JSON.stringify(form) !== JSON.stringify(saved);
    const problem = claimProblem(form, claim.amount);
    const [approving, setApproving] = useState(false);
    const save = useSaveClaim();
    const approve = useApproveClaim();

    return (
        <>
            <PageHeader
                title={`${claimTypeLabel(claim.claim_type)} Claim`}
                subtitle={[claim.employee_name, claimSource(claim)].filter(Boolean).join('. ')}
                actions={
                    <>
                        <Badge variant={canChangeClaim(claim) ? 'warning' : 'success'}>{claimStatusLabel(claim)}</Badge>
                        {canManage && canApproveClaim(claim, me?.employeeId) && (
                            <Button size="sm" disabled={changed} onClick={() => setApproving(true)}>
                                <CheckCircle2 className="mr-1.5 size-4" /> Approve
                            </Button>
                        )}
                    </>
                }
            />

            <Card className="p-4 sm:p-6">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (!problem) save.mutate({ id: claim.id, data: claimBody(form, false) }, { onSuccess: () => setSaved(form) });
                    }}
                >
                    <ClaimFields form={form} change={(patch) => setForm((old) => ({ ...old, ...patch }))} claim={claim} locked={locked} />
                    {!locked && (
                        <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
                            <p className="mr-auto text-sm text-muted-foreground">{problem ?? (mine ? 'This is your own claim, so somebody else has to approve it.' : changed ? 'Save your changes before you approve the claim.' : '')}</p>
                            <Button type="submit" size="sm" disabled={save.isPending || !changed || !!problem}>
                                <Save className="mr-1.5 size-4" /> {save.isPending ? 'Saving…' : 'Save changes'}
                            </Button>
                        </div>
                    )}
                </form>
            </Card>

            {claim.claim_type === 'mileage' && <MileageTable claimId={claim.id} locked={locked} />}
            {(claim.claim_type === 'reimbursement' || claim.claim_type === 'other') && <ClaimItemsTable claimId={claim.id} locked={locked} />}
            <Receipt claim={claim} locked={locked} />

            <ConfirmDialog
                open={approving}
                title="Approve this claim?"
                description={`${formatMoney(claim.amount)} for ${claim.employee_name || 'this employee'}. ${claimPayment(claim)} The claim cannot change after this.`}
                confirmLabel="Approve"
                loading={approve.isPending}
                onCancel={() => setApproving(false)}
                onConfirm={() => approve.mutate({ id: claim.id }, { onSettled: () => setApproving(false) })}
            />
        </>
    );
}

function Receipt({ claim, locked }: { claim: Claim; locked: boolean }) {
    const upload = useUploadClaimAttachment(claim.id);
    const fileRef = useRef<HTMLInputElement>(null);

    return (
        <Card className="p-4 sm:p-6">
            <h3 className="mb-3 text-sm font-bold text-foreground">Receipt</h3>
            <div className="flex flex-wrap items-center gap-3 text-sm">
                {claim.attachment_url ? (
                    <a href={claim.attachment_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-primary hover:underline">
                        <Paperclip className="size-4" /> Open the receipt
                    </a>
                ) : (
                    <span className="text-muted-foreground">No receipt yet</span>
                )}
                {!locked && (
                    <>
                        <input
                            ref={fileRef}
                            type="file"
                            accept="image/*,application/pdf"
                            aria-label="Receipt file"
                            className="hidden"
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) upload.mutate(file);
                                e.target.value = '';
                            }}
                        />
                        <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()} disabled={upload.isPending}>
                            <Upload className="mr-1.5 size-4" /> {upload.isPending ? 'Uploading…' : claim.attachment_url ? 'Replace it' : 'Upload a receipt'}
                        </Button>
                    </>
                )}
            </div>
        </Card>
    );
}
