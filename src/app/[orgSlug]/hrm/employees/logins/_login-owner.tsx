'use client';

import { Link2Off } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { PersonPicker } from '@/components/hrm/person-picker';
import { Button } from '@/components/ui/base';
import { IconButton } from '@/components/ui/tooltip';
import { useLinkLogin, useSyncStaff } from '@/hooks/use-employees';
import { type StaffLogin } from '@/lib/api/employees';
import { loginHint } from '@/lib/staff-logins';

/** The person of a login, or the choice who it is: somebody on the staff list, or somebody new. */
export function LoginOwner({ login, orgSlug, onTakeOff }: { login: StaffLogin; orgSlug: string; onTakeOff: () => void }) {
    const { employee, suggested } = login;
    const guess = suggested && !suggested.has_login ? suggested : undefined;
    const [person, setPerson] = useState({ id: guess?.id ?? '', name: guess?.name ?? '' });
    const link = useLinkLogin();
    const add = useSyncStaff();
    const busy = link.isPending || add.isPending;

    if (employee) {
        return (
            <div className="flex items-center justify-between gap-2">
                <Link href={`/${orgSlug}/hrm/employees/${employee.id}`} className="font-medium text-foreground hover:underline">
                    {employee.name}
                    <span className="block text-xs font-normal text-muted-foreground">{employee.employee_number}</span>
                </Link>
                <IconButton label="Take this login off" aria-label={`Take the login off ${employee.name}`} side="left" onClick={onTakeOff}>
                    <Link2Off className="size-4" />
                </IconButton>
            </div>
        );
    }
    return (
        <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">{loginHint(login)}</p>
            <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-52 flex-1">
                    <PersonPicker value={person.id} valueLabel={person.name} onChange={(id, name) => setPerson({ id, name })} placeholder="Choose the person" disabled={busy} clearable />
                </div>
                <Button size="sm" disabled={!person.id || busy} onClick={() => link.mutate({ employeeId: person.id, userId: login.user_id })}>
                    {link.isPending ? 'Linking' : 'Link'}
                </Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => add.mutate([login.user_id])}>
                    {add.isPending ? 'Adding' : 'Add as new employee'}
                </Button>
            </div>
        </div>
    );
}
