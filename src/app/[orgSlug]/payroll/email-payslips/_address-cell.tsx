'use client';

import { Check, Pencil, TriangleAlert, X } from 'lucide-react';
import { useRef, useState } from 'react';

import { Button } from '@/components/ui/base';
import { Input } from '@/components/ui/form';
import { useSavePayEmailAddress } from '@/hooks/use-pay-emails';
import { type PayEmailRecipient } from '@/lib/api/pay-emails';

/** Where the email goes. A missing or wrong address is put right here: Enter saves it, Escape leaves it. */
export function AddressCell({ row, canManage }: { row: PayEmailRecipient; canManage: boolean }) {
    const [typed, setTyped] = useState<string | null>(null);
    const save = useSavePayEmailAddress();
    const cell = useRef<HTMLDivElement>(null);

    const close = () => {
        setTyped(null);
        // Back to the button that opened the field.
        requestAnimationFrame(() => cell.current?.querySelector('button')?.focus());
    };

    if (typed !== null) {
        return (
            <form
                className="min-w-60"
                onSubmit={(e) => {
                    e.preventDefault();
                    save.mutate({ kind: row.kind, id: row.id, email: typed.trim() }, { onSuccess: close });
                }}
                onKeyDown={(e) => e.key === 'Escape' && close()}
            >
                <div className="flex items-center gap-1">
                    <Input type="email" required autoFocus aria-label={`Email address of ${row.name}`} className="h-9 py-1" value={typed} onChange={(e) => setTyped(e.target.value)} />
                    <Button type="submit" size="icon" variant="ghost" aria-label="Save the address" disabled={save.isPending || !typed.trim()}>
                        <Check className="size-4 text-green-600" aria-hidden />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" aria-label="Keep the address as it was" onClick={close}>
                        <X className="size-4" aria-hidden />
                    </Button>
                </div>
                {row.employee_id && <p className="mt-1 text-xs text-muted-foreground">Also saved on the staff record.</p>}
            </form>
        );
    }

    return (
        <div ref={cell} className="flex items-center gap-1">
            {row.email ? (
                <span className="break-all">{row.email}</span>
            ) : (
                <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-destructive">
                    <TriangleAlert className="size-4" aria-hidden /> No address
                </span>
            )}
            {canManage && (
                <Button variant="ghost" size={row.email ? 'icon' : 'sm'} aria-label={`${row.email ? 'Change' : 'Add'} the email address of ${row.name}`} onClick={() => setTyped(row.email)}>
                    {row.email ? <Pencil className="size-3.5" aria-hidden /> : 'Add'}
                </Button>
            )}
        </div>
    );
}
