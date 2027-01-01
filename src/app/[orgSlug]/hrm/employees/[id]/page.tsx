'use client';

import { ArrowLeft, DoorOpen, Pencil, UserCheck } from 'lucide-react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { PermissionGate } from '@/components/auth/permission-gate';
import { ExitDialog } from '@/components/hrm/exit-dialog';
import { Badge, Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { PageHeader } from '@/components/ui/page-header';
import { DetailSkeleton, ErrorState } from '@/components/ui/states';
import { Tabs } from '@/components/ui/tabs';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useEmployee, useReinstateEmployee } from '@/hooks/use-employees';
import { useRunningExit } from '@/hooks/use-exits';
import { employeeName } from '@/lib/hrm';
import { formatDate } from '@/lib/utils';

import { EmployeeFormDialog } from '../_employee-form-dialog';
import { GovernanceBadges } from '../_governance-badges';
import { BankTab } from './_bank-tab';
import { ContractTab } from './_contract-tab';
import { DisciplinaryTab } from './_disciplinary-tab';
import { DocumentsTab } from './_documents-tab';
import { EducationTab } from './_education-tab';
import { EmploymentTab } from './_employment-tab';
import { KinTab } from './_kin-tab';
import { OverviewTab } from './_overview-tab';
import { PayComponentsTab } from './_pay-components-tab';
import { PaySummary } from './_pay-summary';
import { SalaryTab } from './_salary-tab';

// The same codes as erp-api: pay needs payroll rights, the private file its own right.
const PAY = ['hrm.payroll.view', 'hrm.payroll.manage'];
const PRIVATE = ['hrm.employee.view_private', 'hrm.employee.manage'];

const TABS: { key: string; label: string; permissions?: string[] }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'salary', label: 'Salary', permissions: PAY },
    { key: 'pay-components', label: 'Earnings and deductions', permissions: PAY },
    { key: 'bank', label: 'Bank', permissions: PRIVATE },
    { key: 'kin', label: 'Next of Kin', permissions: PRIVATE },
    { key: 'education', label: 'Education', permissions: PRIVATE },
    { key: 'employment', label: 'Employment', permissions: PRIVATE },
    { key: 'disciplinary', label: 'Disciplinary', permissions: PRIVATE },
    { key: 'documents', label: 'Documents', permissions: PRIVATE },
    { key: 'contract', label: 'Contract', permissions: PRIVATE }
];

export default function EmployeeProfilePage() {
    const params = useParams();
    const router = useRouter();
    const orgSlug = params?.orgSlug as string;
    // Employee ids are UUID strings in erp-api — keep as-is (do not Number()).
    const id = params?.id as string;
    // The address may name the tab: ?tab=bank.
    const asked = useSearchParams().get('tab');
    const [tab, setTab] = useState(() => (TABS.some((t) => t.key === asked) ? asked! : 'overview'));
    const [editOpen, setEditOpen] = useState(false);
    const [exitOpen, setExitOpen] = useState(false);
    const [confirmReinstate, setConfirmReinstate] = useState(false);

    const { hasPermission, hasAnyPermission } = useAppPermissions();
    const { data: employee, isLoading, error, refetch } = useEmployee(id);
    const running = useRunningExit(id, hasPermission('hrm.exit.view')).data;
    const reinstate = useReinstateEmployee();
    const tabs = TABS.filter((t) => !t.permissions || hasAnyPermission(t.permissions));
    const openExit = (exitId: string) => router.push(`/${orgSlug}/hrm/exits/${exitId}`);

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <Button variant="ghost" size="sm" onClick={() => router.push(`/${orgSlug}/hrm/employees`)}>
                <ArrowLeft className="mr-1.5 size-4" /> Back to employees
            </Button>

            {isLoading ? (
                <DetailSkeleton />
            ) : error || !employee ? (
                <ErrorState error={error} onRetry={refetch} />
            ) : (
                <>
                    <PageHeader
                        title={
                            <span className="flex items-center gap-2">
                                {employeeName(employee)}
                                {employee.employee_number && <Badge variant="outline">{employee.employee_number}</Badge>}
                                <GovernanceBadges employee={employee} />
                            </span>
                        }
                        subtitle={employee.email}
                        actions={
                            <>
                                <PermissionGate permission="hrm.employee.manage">
                                    <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
                                        <Pencil className="mr-1.5 size-4" /> Edit
                                    </Button>
                                    {employee.terminated && (
                                        <Button size="sm" variant="outline" onClick={() => setConfirmReinstate(true)}>
                                            <UserCheck className="mr-1.5 size-4" /> Reinstate
                                        </Button>
                                    )}
                                </PermissionGate>
                                {!employee.terminated && !running && (
                                    <PermissionGate permission="hrm.exit.manage">
                                        <Button size="sm" variant="outline" onClick={() => setExitOpen(true)}>
                                            <DoorOpen className="mr-1.5 size-4" /> Start exit
                                        </Button>
                                    </PermissionGate>
                                )}
                            </>
                        }
                    />
                    {employee.terminated ? (
                        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                            This employee has left
                            {typeof employee.terminated_at === 'string' ? `, last day ${formatDate(employee.terminated_at)}` : ''}.
                        </div>
                    ) : running ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-yellow-500/30 bg-yellow-500/5 p-3 text-sm">
                            <span>
                                {running.status === 'requested' ? 'Asked to resign' : 'Is leaving'}, last day {formatDate(running.last_working_day)}.
                            </span>
                            <Button size="sm" variant="outline" onClick={() => openExit(running.id)}>
                                Open exit
                            </Button>
                        </div>
                    ) : null}
                    <ConfirmDialog
                        open={confirmReinstate}
                        title="Reinstate this employee?"
                        description="They return to active staff, their exit date is cleared and the contracts that ended with the exit run again. Check in payroll what the final pay already paid out."
                        confirmLabel="Reinstate"
                        loading={reinstate.isPending}
                        onCancel={() => setConfirmReinstate(false)}
                        onConfirm={() => reinstate.mutate(employee.id, { onSettled: () => setConfirmReinstate(false) })}
                    />
                    {exitOpen && <ExitDialog person={{ id, name: employeeName(employee) }} onClose={() => setExitOpen(false)} onDone={(x) => openExit(x.id)} />}

                    <Tabs tabs={tabs} active={tab} onChange={setTab} />

                    {tab === 'overview' && <OverviewTab employee={employee} />}
                    {tab === 'salary' && <SalaryTab employeeId={id} />}
                    {tab === 'pay-components' && (
                        <div className="space-y-4">
                            <PaySummary employeeId={id} />
                            <PayComponentsTab employeeId={id} staffNumber={employee.employee_number ?? ''} />
                        </div>
                    )}
                    {tab === 'bank' && <BankTab employeeId={id} />}
                    {tab === 'kin' && <KinTab employeeId={id} />}
                    {tab === 'education' && <EducationTab employeeId={id} />}
                    {tab === 'employment' && <EmploymentTab employeeId={id} />}
                    {tab === 'disciplinary' && <DisciplinaryTab employeeId={id} />}
                    {tab === 'documents' && <DocumentsTab employeeId={id} />}
                    {tab === 'contract' && <ContractTab employeeId={id} employmentType={employee.employment_type} />}

                    <EmployeeFormDialog open={editOpen} employee={employee} onClose={() => setEditOpen(false)} />
                </>
            )}
        </div>
    );
}
