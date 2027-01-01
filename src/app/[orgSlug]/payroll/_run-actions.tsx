'use client';

import { CheckCircle2, ClipboardCheck, Send, Trash2, Undo2, XCircle } from 'lucide-react';
import { useState } from 'react';

import { PermissionGate } from '@/components/auth/permission-gate';
import { BankFileButton } from '@/components/payroll/bank-file-button';
import { ApproveSignatureDialog } from '@/components/signature/approve-signature-dialog';
import { Badge, Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field, Input } from '@/components/ui/form';
import { useApprovalRequest } from '@/hooks/use-approvals';
import { disburseStop, useDecidePayrollRun, useDeletePayrollRun, useDisbursePayroll, usePayrollRunStatus, useReversePayroll, useRunCoverage, useSubmitPayrollApproval } from '@/hooks/use-payroll';
import { type PayrollRunStatus, type RunTarget } from '@/lib/api/payroll';
import { formatMonth } from '@/lib/format';
import { isSameMonth } from '@/lib/payroll-month';
import { missingText } from '@/lib/run-coverage';
import { useOutletFilterStore } from '@/store/outlet-filter';

type Action = 'submit' | 'approve' | 'reject' | 'disburse' | 'reverse';

const CONFIRM: Record<Action, { title: string; body: string; label: string; destructive?: boolean }> = {
    submit: {
        title: 'Submit payroll for approval?',
        body: 'The run goes to its approvers. It cannot be disbursed until it is approved.',
        label: 'Submit'
    },
    approve: {
        title: 'Approve this payroll?',
        body: 'Approving signs off every payslip in the run so it can be disbursed.',
        label: 'Approve'
    },
    reject: {
        title: 'Reject this payroll?',
        body: 'The payslips go back for correction and must be submitted for approval again.',
        label: 'Reject',
        destructive: true
    },
    disburse: {
        title: 'Disburse net pay?',
        body: 'This posts the payroll to the ledger and sends net pay through Treasury. Disbursing again later only retries payslips that are not paid yet.',
        label: 'Disburse',
        destructive: true
    },
    reverse: {
        title: 'Reverse this payroll?',
        body: 'The ledger posting is reversed and the payslips go back for correction and a new approval. This is only possible while no net pay has been sent.',
        label: 'Reverse',
        destructive: true
    }
};

/** Removes the run for good. The month is typed first, because nothing brings a deleted run back. */
function DeleteRunDialog({ target, payslips, onClose }: { target: RunTarget; payslips: PayrollRunStatus['payslips']; onClose: () => void }) {
    const remove = useDeletePayrollRun();
    const outlet = useOutletFilterStore((s) => s.selectedOutlet);
    const [typed, setTyped] = useState('');
    const month = formatMonth(target.payment_period);
    return (
        <ConfirmDialog
            open
            title={`Delete the payroll of ${month}?`}
            description={
                <>
                    <p>
                        {payslips === 1 ? 'The payslip' : `All ${payslips} payslips`} of {month} {outlet ? `in ${outlet.name}` : 'in every outlet'} {payslips === 1 ? 'is' : 'are'} removed with {payslips === 1 ? 'its' : 'their'} lines. This cannot be undone.
                    </p>
                    <p className="mt-2">Loans, advances and staff purchases get back what the run had taken. Claims, piece work and final pay wait for the next run again.</p>
                </>
            }
            confirmLabel="Delete payroll"
            destructive
            loading={remove.isPending}
            confirmDisabled={!isSameMonth(typed, target.payment_period)}
            onCancel={onClose}
            onConfirm={() => remove.mutate(target, { onSettled: onClose })}
        >
            <Field label={`Type ${month} to go on`} htmlFor="delete-run-month">
                <Input id="delete-run-month" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
            </Field>
        </ConfirmDialog>
    );
}

/**
 * The approve, disburse and reverse steps of one payroll run, driven by the run's status: each
 * action shows only when the API says it is open, behind the permission the API checks.
 */
export function PayrollRunActions({ target }: { target: RunTarget }) {
    const { data: st, isLoading } = usePayrollRunStatus(target);
    const missing = missingText(useRunCoverage(target.payment_period).data);
    const submit = useSubmitPayrollApproval();
    const decide = useDecidePayrollRun();
    const disburse = useDisbursePayroll();
    const reverse = useReversePayroll();
    const [pending, setPending] = useState<Action | null>(null);
    const [deleting, setDeleting] = useState(false);
    // Who decides, and whether that is the person looking: a named approver needs no permission.
    const request = useApprovalRequest(st?.approval_request_status === 'pending' ? st.approval_request_id : null);

    if (isLoading || !st) return <p className="text-sm text-muted-foreground">Loading the run…</p>;
    if (st.payslips === 0) {
        return <p className="text-sm text-muted-foreground">No processed payslips for this period yet.</p>;
    }

    const awaitingDecision = st.approval_request_status === 'pending' && st.pending > 0 && !!st.approval_request_id;
    const waitingFor = request.data?.waiting_for;
    const busy = submit.isPending || decide.isPending || disburse.isPending || reverse.isPending;
    // Why Treasury refused the last disbursement, kept on screen until the next attempt.
    const stop = disburseStop(disburse.data);

    const run = () => {
        if (!pending) return;
        const done = { onSettled: () => setPending(null) };
        switch (pending) {
            case 'submit':
                submit.mutate(target, done);
                break;
            case 'reject':
                if (awaitingDecision) decide.mutate({ requestId: st.approval_request_id!, approve: false }, done);
                else submit.mutate({ ...target, reject: true }, done);
                break;
            case 'approve':
                decide.mutate({ requestId: st.approval_request_id!, approve: true }, done);
                break;
            case 'disburse':
                disburse.mutate(target, done);
                break;
            case 'reverse':
                reverse.mutate(target, done);
                break;
        }
    };

    // Said once more where the run goes up, is signed off or is paid.
    const confirmText = pending && [pending !== 'reject' && pending !== 'reverse' && missing, CONFIRM[pending].body].filter(Boolean).join(' ');

    const counts: [string, number, 'secondary' | 'warning' | 'success' | 'error'][] = [
        ['Draft', st.draft, 'secondary'],
        ['Awaiting approval', st.pending, 'warning'],
        ['Approved', st.approved, 'success'],
        ['Rejected', st.rejected, 'error'],
        ['Posted, not paid', st.posted, 'warning'],
        ['Paid', st.paid, 'success']
    ];

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap justify-center gap-2">
                {counts
                    .filter(([, n]) => n > 0)
                    .map(([label, n, variant]) => (
                        <Badge key={label} variant={variant}>
                            {label}: {n}
                        </Badge>
                    ))}
            </div>
            {awaitingDecision && (
                <p className="text-center text-sm text-muted-foreground">
                    {request.data?.can_decide ? 'This run is waiting for your approval.' : `This run is waiting for approval${waitingFor ? ` by ${waitingFor}` : ''}. They were notified and decide it here or under Approvals.`}
                </p>
            )}
            <div className="flex flex-wrap justify-center gap-2">
                {st.can_submit && (
                    <PermissionGate permission={['hrm.payroll.process']}>
                        <Button variant="outline" onClick={() => setPending('submit')} disabled={busy}>
                            <ClipboardCheck className="mr-1.5 size-4" /> Submit for Approval
                        </Button>
                    </PermissionGate>
                )}
                {awaitingDecision && request.data?.can_decide && (
                    <>
                        <Button onClick={() => setPending('approve')} disabled={busy}>
                            <CheckCircle2 className="mr-1.5 size-4" /> Approve
                        </Button>
                        <Button variant="outline" onClick={() => setPending('reject')} disabled={busy}>
                            <XCircle className="mr-1.5 size-4" /> Reject
                        </Button>
                    </>
                )}
                {st.can_disburse && (
                    <PermissionGate permission={['hrm.payroll.disburse']}>
                        <Button onClick={() => setPending('disburse')} disabled={busy}>
                            <Send className="mr-1.5 size-4" /> {st.posted > 0 ? 'Retry Disbursement' : 'Disburse Payroll'}
                        </Button>
                    </PermissionGate>
                )}
                {st.approved + st.posted > 0 && <BankFileButton source="payroll" month={target.payment_period} />}
                {st.can_reverse && (
                    <PermissionGate permission={['hrm.payroll.disburse']}>
                        <Button variant="outline" onClick={() => setPending('reverse')} disabled={busy}>
                            <Undo2 className="mr-1.5 size-4" /> Reverse
                        </Button>
                    </PermissionGate>
                )}
                {st.can_delete && (
                    <Button variant="outline" onClick={() => setDeleting(true)} disabled={busy}>
                        <Trash2 className="mr-1.5 size-4 text-destructive" /> Delete payroll
                    </Button>
                )}
            </div>
            {stop && !disburse.isPending && (
                <p
                    role="alert"
                    className={`rounded-md border px-3 py-2 text-center text-sm ${stop.level === 'error' ? 'border-destructive/40 bg-destructive/10 text-destructive' : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400'}`}
                >
                    {stop.text}
                </p>
            )}
            {!st.can_submit && !awaitingDecision && !st.can_disburse && st.paid === st.payslips && <p className="text-center text-sm text-muted-foreground">Every payslip in this run is paid.</p>}

            <ApproveSignatureDialog open={pending === 'approve'} title={CONFIRM.approve.title} description={confirmText} confirmLabel={CONFIRM.approve.label} loading={busy} onCancel={() => setPending(null)} onConfirm={run} />
            <ConfirmDialog
                open={!!pending && pending !== 'approve'}
                title={pending ? CONFIRM[pending].title : ''}
                description={confirmText}
                confirmLabel={pending ? CONFIRM[pending].label : ''}
                destructive={pending ? CONFIRM[pending].destructive : false}
                loading={busy}
                onCancel={() => setPending(null)}
                onConfirm={run}
            />
            {deleting && <DeleteRunDialog target={target} payslips={st.payslips} onClose={() => setDeleting(false)} />}
        </div>
    );
}
