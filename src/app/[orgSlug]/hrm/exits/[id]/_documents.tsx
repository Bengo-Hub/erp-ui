'use client';

import { Mail } from 'lucide-react';
import { useState } from 'react';

import { AddressCell } from '@/components/pay-emails/address-cell';
import { LastEmail } from '@/components/pay-emails/last-email';
import { SendPayEmailsDialog } from '@/components/pay-emails/send-dialog';
import { Button, Card } from '@/components/ui/base';
import { Skeleton } from '@/components/ui/states';
import { usePayEmailRecipients, usePayEmailSummary } from '@/hooks/use-pay-emails';
import { useCompanyZone } from '@/hooks/use-settings';
import { type ExitDetail } from '@/lib/api/exits';
import { alreadyHas } from '@/lib/pay-emails';

const KIND = 'exit_documents';

/** The certificate of service and the final payslip by email, with what became of the last one. */
export function ExitDocuments({ exit, canSend }: { exit: ExitDetail; canSend: boolean }) {
    const zone = useCompanyZone();
    const month = exit.last_working_day.slice(0, 7);
    // Looks again while an email is on its way, and has the row below read again when something changed.
    usePayEmailSummary(month);
    const { data, isLoading } = usePayEmailRecipients(month, { kind: KIND });
    // Not in the list when another outlet is chosen in the top bar. The API then answers for what is missing here.
    const row = data?.data.find((r) => r.id === exit.id);
    const [sending, setSending] = useState(false);

    return (
        <Card className="flex flex-wrap items-start gap-x-8 gap-y-3 p-4">
            <div className="min-w-56 flex-1">
                <h2 className="text-sm font-semibold text-foreground">Documents by email</h2>
                <p className="text-xs text-muted-foreground">The certificate of service and, once it is approved, the final payslip.</p>
            </div>
            {isLoading ? (
                <Skeleton className="h-8 w-40" />
            ) : (
                row && (
                    <>
                        <div className="text-sm">
                            <AddressCell row={row} canManage={canSend} />
                        </div>
                        <div>
                            <LastEmail row={row} zone={zone} />
                        </div>
                    </>
                )
            )}
            {canSend && (
                <Button size="sm" disabled={isLoading || row?.ready === false} onClick={() => setSending(true)}>
                    <Mail className="mr-1.5 size-4" aria-hidden /> {row && alreadyHas(row) ? 'Send again' : 'Send documents'}
                </Button>
            )}
            {sending && <SendPayEmailsDialog chosen={[row ?? { kind: KIND, id: exit.id, name: exit.employee.name }]} onClose={() => setSending(false)} />}
        </Card>
    );
}
