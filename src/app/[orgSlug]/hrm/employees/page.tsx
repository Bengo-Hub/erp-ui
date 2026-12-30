'use client';

import { Eye, ListOrdered, Pencil, Plus, Trash2, Upload, UserRoundCheck, Users } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';

import { PermissionGate } from '@/components/auth/permission-gate';
import { Badge, Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { PageHeader } from '@/components/ui/page-header';
import { IconButton } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useDeleteEmployee, useEmployees, useRenumberEmployees, useSyncStaff } from '@/hooks/use-employees';
import { useFilters } from '@/hooks/use-filters';
import { PEOPLE, usePeopleFields } from '@/hooks/use-people-fields';
import { employeesApi, type Employee } from '@/lib/api/employees';
import { type FilterField } from '@/lib/filters';
import { employeeName, relationLabel } from '@/lib/hrm';
import { type PrintColumn } from '@/lib/print-sheet';

import { EmployeeFormDialog } from './_employee-form-dialog';
import { GovernanceBadges } from './_governance-badges';
import { ImportEmployeesDialog } from './_import-dialog';

const STATUSES = [
    { value: 'active', label: 'Working here' },
    { value: 'terminated', label: 'Left' }
];

const PRINT_COLUMNS: PrintColumn<Employee>[] = [
    { header: 'Staff number', text: (e) => e.employee_number, width: 1.2 },
    { header: 'Name', text: employeeName, width: 1.8 },
    { header: 'Job title', text: (e) => relationLabel(e.job_title, e.job_title_name), width: 1.5 },
    { header: 'Department', text: (e) => relationLabel(e.department, e.department_name), width: 1.2 },
    { header: 'Reports to', text: (e) => e.reports_to_name, width: 1.5 },
    { header: 'Type', text: (e) => e.employment_type },
    { header: 'Phone', text: (e) => e.phone_number, width: 1.2 }
];

export default function EmployeesPage() {
    const params = useParams();
    const router = useRouter();
    const orgSlug = params?.orgSlug as string;

    const [importOpen, setImportOpen] = useState(false);
    const [confirmRenumber, setConfirmRenumber] = useState(false);
    const syncStaff = useSyncStaff();
    const renumber = useRenumberEmployees();
    // Renumbering rewrites every staff number, so only admins see it.
    const { isAdminTier } = useAppPermissions();
    const [formOpen, setFormOpen] = useState(false);
    const [editEmployee, setEditEmployee] = useState<Employee | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
    const del = useDeleteEmployee();

    const filters = useFilters({ ...PEOPLE, employment_status: 'active' });
    const fields: FilterField[] = [...usePeopleFields(), { kind: 'choice', key: 'employment_status', label: 'Status', options: STATUSES, anyLabel: 'Current and left' }];
    const query = useEmployees(filters.list);

    const columns: Column<Employee>[] = [
        {
            header: 'Employee',
            cell: (e) => (
                <div className="flex flex-col">
                    <span className="font-medium text-foreground">{employeeName(e)}</span>
                    <span className="text-xs text-muted-foreground">{e.employee_number || e.email || '—'}</span>
                </div>
            )
        },
        {
            header: 'Job Title',
            cell: (e) => relationLabel(e.job_title, e.job_title_name)
        },
        {
            header: 'Department',
            cell: (e) => relationLabel(e.department, e.department_name)
        },
        {
            header: 'Type',
            cell: (e) => <span className="capitalize">{e.employment_type || '—'}</span>
        },
        {
            header: 'Status',
            cell: (e) => {
                const active = e.is_active ?? e.employment_status !== 'terminated';
                return (
                    <div className="flex flex-wrap items-center gap-1">
                        <Badge variant={active ? 'success' : 'secondary'}>{e.employment_status || (active ? 'Active' : 'Inactive')}</Badge>
                        <GovernanceBadges employee={e} />
                    </div>
                );
            }
        },
        {
            header: 'Actions',
            headerClassName: 'text-right',
            className: 'text-right',
            cell: (e) => (
                <div className="flex items-center justify-end gap-1" onClick={(ev) => ev.stopPropagation()}>
                    <IconButton label="View" onClick={() => router.push(`/${orgSlug}/hrm/employees/${e.id}`)}>
                        <Eye className="size-4" />
                    </IconButton>
                    <PermissionGate permission="change_employee">
                        <IconButton label="Edit" onClick={() => setEditEmployee(e)}>
                            <Pencil className="size-4" />
                        </IconButton>
                    </PermissionGate>
                    <PermissionGate permission="delete_employee">
                        <IconButton label="Delete" onClick={() => setDeleteTarget(e)}>
                            <Trash2 className="size-4 text-destructive" />
                        </IconButton>
                    </PermissionGate>
                </div>
            )
        }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Employees"
                subtitle="Directory of all staff across your outlets"
                actions={
                    <>
                        {isAdminTier && (
                            <Button variant="outline" size="sm" onClick={() => setConfirmRenumber(true)}>
                                <ListOrdered className="mr-1.5 size-4" /> Renumber staff
                            </Button>
                        )}
                        <PermissionGate permission="hrm.employee.manage">
                            <Button variant="outline" size="sm" disabled={syncStaff.isPending} onClick={() => syncStaff.mutate()}>
                                <UserRoundCheck className="mr-1.5 size-4" /> {syncStaff.isPending ? 'Bringing in staff' : 'Bring in staff logins'}
                            </Button>
                        </PermissionGate>
                        <PermissionGate permission="add_employee">
                            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
                                <Upload className="mr-1.5 size-4" /> Import
                            </Button>
                        </PermissionGate>
                        <PermissionGate permission="add_employee">
                            <Button size="sm" onClick={() => setFormOpen(true)}>
                                <Plus className="mr-1.5 size-4" /> Add Employee
                            </Button>
                        </PermissionGate>
                    </>
                }
            />

            <FilteredTable
                filters={filters}
                fields={fields}
                noun="employee"
                query={query}
                print={{ title: 'Staff list', columns: PRINT_COLUMNS, load: employeesApi.list }}
                columns={columns}
                rowKey={(e) => e.id}
                emptyTitle="No employees yet"
                emptyDescription="Add your first employee, or import a list."
                emptyAction={
                    <PermissionGate permission="add_employee">
                        <Button size="sm" onClick={() => setFormOpen(true)}>
                            <Users className="mr-1.5 size-4" /> Add Employee
                        </Button>
                    </PermissionGate>
                }
                onRowClick={(e) => router.push(`/${orgSlug}/hrm/employees/${e.id}`)}
            />

            <ImportEmployeesDialog open={importOpen} onClose={() => setImportOpen(false)} />
            <ConfirmDialog
                open={confirmRenumber}
                title="Renumber every employee?"
                description="Every employee gets a new staff number in your organisation's numbering format, issued in order. Anything printed or shared with the old numbers will no longer match, so tell staff afterwards. This cannot be undone."
                confirmLabel="Renumber staff"
                destructive
                loading={renumber.isPending}
                onCancel={() => setConfirmRenumber(false)}
                onConfirm={() => renumber.mutate(undefined, { onSettled: () => setConfirmRenumber(false) })}
            />
            <EmployeeFormDialog open={formOpen} onClose={() => setFormOpen(false)} onCreated={(id) => router.push(`/${orgSlug}/hrm/employees/${id}`)} />
            <EmployeeFormDialog open={!!editEmployee} employee={editEmployee} onClose={() => setEditEmployee(null)} />
            <ConfirmDialog
                open={!!deleteTarget}
                title="Delete employee?"
                description={`Remove ${deleteTarget ? employeeName(deleteTarget) : 'this employee'}? This cannot be undone.`}
                confirmLabel="Delete"
                loading={del.isPending}
                onCancel={() => setDeleteTarget(null)}
                onConfirm={() => {
                    if (!deleteTarget) return;
                    del.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
                }}
            />

            <p className="text-center text-xs text-muted-foreground">
                Need to manage org structure?{' '}
                <Link href={`/${orgSlug}/settings/hrm/departments`} className="text-primary hover:underline">
                    Departments, job titles & groups
                </Link>
            </p>
        </div>
    );
}
