'use client';

import { ArrowLeft } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button, Card } from '@/components/ui/base';
import { PageHeader } from '@/components/ui/page-header';
import { useSaveClaim } from '@/hooks/use-payroll';
import { claimBody, claimFormOf, claimProblem } from '@/lib/claim';
import { todayISO } from '@/lib/format';

import { ClaimFields } from '../_claim-header-form';

export default function NewClaimPage() {
    const router = useRouter();
    const list = `/${useParams()?.orgSlug as string}/payroll/claims`;
    const save = useSaveClaim();
    const [form, setForm] = useState(() => claimFormOf(null, todayISO()));
    const problem = claimProblem(form);

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <Button variant="ghost" size="sm" onClick={() => router.push(list)}>
                <ArrowLeft className="mr-1.5 size-4" /> Back to claims
            </Button>
            <PageHeader title="Add an Expense Claim" subtitle="After saving, add the expenses or trips and the receipt." />

            <Card className="p-4 sm:p-6">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        // The claim's own page takes the expenses, trips and the receipt.
                        if (!problem) save.mutate({ data: claimBody(form, true) }, { onSuccess: (claim) => router.push(`${list}/${claim.id}`) });
                    }}
                >
                    <ClaimFields form={form} change={(patch) => setForm((old) => ({ ...old, ...patch }))} />
                    <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
                        {problem && <p className="mr-auto text-sm text-muted-foreground">{problem}</p>}
                        <Button type="button" variant="outline" size="sm" onClick={() => router.push(list)}>
                            Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={save.isPending || !!problem}>
                            {save.isPending ? 'Saving…' : 'Save and continue'}
                        </Button>
                    </div>
                </form>
            </Card>
        </div>
    );
}
