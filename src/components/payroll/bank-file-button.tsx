'use client';

import { FileDown } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';

import { PermissionGate } from '@/components/auth/permission-gate';
import { Button } from '@/components/ui/base';
import { type BankFileSource } from '@/lib/api/bank-files';
import { bankFilePath } from '@/lib/bank-files';

/** Opens the bank payment files page with these payments chosen. */
export function BankFileButton({ source, month, size }: { source: BankFileSource; month?: string; size?: 'sm' }) {
    const router = useRouter();
    const orgSlug = useParams()?.orgSlug as string;
    return (
        <PermissionGate permission="hrm.payroll.manage">
            <Button variant="outline" size={size} onClick={() => router.push(bankFilePath(orgSlug, source, month))}>
                <FileDown className="mr-1.5 size-4" /> Bank File
            </Button>
        </PermissionGate>
    );
}
