'use client';

import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useMe } from '@/hooks/useMe';
import { sendingWords } from '@/lib/sending';

/** The button and the note of a request about `employeeId`; empty is the person who sends it. */
export function useSendingWords(approvePermission: string, employeeId: string | undefined) {
    const { hasPermission } = useAppPermissions();
    const { data: me } = useMe();
    return sendingWords(hasPermission(approvePermission), !employeeId || employeeId === me?.employeeId);
}
