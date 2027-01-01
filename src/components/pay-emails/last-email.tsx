import { Badge } from '@/components/ui/base';
import { type PayEmailRecipient } from '@/lib/api/pay-emails';
import { lastEmailOf } from '@/lib/pay-emails';

/** Where the email about a paper stands, with the time and the reason below it. */
export function LastEmail({ row, zone }: { row: Pick<PayEmailRecipient, 'last_email' | 'ready' | 'not_ready'>; zone: string }) {
    const { label, variant, time, reason } = lastEmailOf(row, zone);
    return (
        <>
            <Badge variant={variant} className="whitespace-nowrap">
                {label}
            </Badge>
            {time && <span className="mt-1 block text-xs text-muted-foreground">{time}</span>}
            {reason && <span className="mt-1 block max-w-56 text-xs text-muted-foreground">{reason}</span>}
        </>
    );
}
