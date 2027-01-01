'use client';

import { UserRoundPlus } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { CountTile } from '@/components/ui/count-tile';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { PageHeader } from '@/components/ui/page-header';
import { useLinkLogin, useStaffLogins, useSyncStaff } from '@/hooks/use-employees';
import { useFilters } from '@/hooks/use-filters';
import { type StaffLogin } from '@/lib/api/employees';
import { type FilterField } from '@/lib/filters';
import { PAGE_SIZE } from '@/lib/hrm';
import { type PrintColumn } from '@/lib/print-sheet';
import { countLogins, filterLogins, loginHint, LOGIN_STATES, rolesText } from '@/lib/staff-logins';

import { LoginOwner } from './_login-owner';

const FIELDS: FilterField[] = [
    { kind: 'search', key: 'search', label: 'Search name, email or staff number' },
    { kind: 'choice', key: 'state', label: 'Login', options: LOGIN_STATES }
];

const PRINT: PrintColumn<StaffLogin>[] = [
    { header: 'Login', text: (l) => l.name, width: 1.4 },
    { header: 'Email', text: (l) => l.email, width: 1.8 },
    { header: 'Roles', text: (l) => rolesText(l.roles), width: 1.4 },
    { header: 'Belongs to', text: (l) => l.employee?.name ?? loginHint(l), width: 1.8 },
    { header: 'Staff number', text: (l) => l.employee?.employee_number, width: 1.2 }
];

/** Which staff login belongs to whom. One person has one record, so a login that may be somebody on the list waits here. */
export default function StaffLoginsPage() {
    const { orgSlug } = useParams<{ orgSlug: string }>();
    const filters = useFilters({ search: '', state: '' });
    const { state } = filters.values;
    const { data, isLoading, error, refetch } = useStaffLogins();
    const counts = data && countLogins(data.data);
    const rows = filterLogins(data?.data ?? [], filters.values);

    const sync = useSyncStaff();
    const unlink = useLinkLogin();
    const [takeOff, setTakeOff] = useState<StaffLogin | null>(null);

    const columns: Column<StaffLogin>[] = [
        {
            header: 'Login',
            cell: (l) => (
                <>
                    <span className="font-medium text-foreground">{l.name || l.email}</span>
                    {l.name && <span className="block text-xs text-muted-foreground">{l.email}</span>}
                </>
            )
        },
        { header: 'Roles', cell: (l) => rolesText(l.roles) },
        { header: 'Belongs to', headerClassName: 'w-1/2', cell: (l) => <LoginOwner login={l} orgSlug={orgSlug} onTakeOff={() => setTakeOff(l)} /> }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Staff Logins"
                subtitle="A login with a staff record shows that person their payslips, leave and clock-ins, and the till knows their staff number."
                actions={
                    !!counts?.open && (
                        <Button size="sm" disabled={sync.isPending} onClick={() => sync.mutate([])}>
                            <UserRoundPlus className="mr-1.5 size-4" aria-hidden /> {sync.isPending ? 'Adding' : 'Add everybody new'}
                        </Button>
                    )
                }
            />

            <div role="group" aria-label="Staff logins" className="flex flex-wrap gap-2">
                {LOGIN_STATES.map(({ value, label }) => (
                    <CountTile key={value} label={label} count={counts?.[value]} on={state === value} onClick={() => filters.set({ state: state === value ? '' : value })} />
                ))}
            </div>

            <FilteredTable
                filters={filters}
                fields={FIELDS}
                noun="login"
                // The API gives every login at once, so the pages are made here.
                query={{ data: data && { results: rows.slice((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE), count: rows.length }, isLoading, error, refetch }}
                print={{ title: 'Staff logins', columns: PRINT, load: async () => rows }}
                columns={columns}
                // A login that gets or loses its record starts afresh.
                rowKey={(l) => `${l.user_id} ${l.employee?.id ?? ''}`}
                ariaLabel="Staff logins"
                emptyTitle="No staff logins yet"
                emptyDescription="A login shows here once somebody is invited to the company with a staff role."
            />

            <ConfirmDialog
                open={!!takeOff}
                title="Take this login off?"
                description={`${takeOff?.employee?.name ?? 'This person'} can still sign in with ${takeOff?.email ?? 'it'}, but no longer sees their own payslips, leave and clock-ins. The staff record stays as it is.`}
                confirmLabel="Take off"
                loading={unlink.isPending}
                onCancel={() => setTakeOff(null)}
                onConfirm={() => takeOff?.employee && unlink.mutate({ employeeId: takeOff.employee.id, userId: null }, { onSettled: () => setTakeOff(null) })}
            />
        </div>
    );
}
