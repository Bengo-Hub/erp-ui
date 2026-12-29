'use client';

import { Banknote, Check, Copy, Pause, Pencil, Plus, Trash2, Undo2, UserCheck, UserPlus, Users, Wallet } from 'lucide-react';
import { useState } from 'react';

import { PermissionGate } from '@/components/auth/permission-gate';
import { Badge, Button, Card } from '@/components/ui/base';
import { Combobox } from '@/components/ui/combobox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { StatTile } from '@/components/ui/stat-tile';
import { IconButton } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useDepartmentOptions, useJobTitleOptions, useOutletOptions } from '@/hooks/use-option-hooks';
import { useCopyHeadcountYear, useHeadcountPlan, useRemovePosition, useSalaryBudget, useSavePosition, useSetPositionStatus } from '@/hooks/use-workforce';
import { POSITION_STATUS_LABELS, type Position, type PositionInput, type Unplanned } from '@/lib/api/workforce';
import { formatCurrency, formatNumber, todayISO } from '@/lib/format';
import { EMPLOYMENT_TYPES } from '@/lib/hrm';

const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2026, i, 1)).toLocaleDateString('en-KE', { month: 'long', timeZone: 'UTC' }));
const STATUS_VARIANT = { draft: 'warning', approved: 'success', frozen: 'secondary' } as const;

const placeOf = (p: { department?: { name: string }; outlet?: { name: string } }) => [p.department?.name, p.outlet?.name].filter(Boolean).join(', ');

/** The staffing plan of a year: how many people each job needs, against who is on staff today. */
export default function HeadcountPage() {
    const thisYear = Number(todayISO().slice(0, 4));
    const [year, setYear] = useState(thisYear);
    const { hasPermission } = useAppPermissions();
    const canManage = hasPermission('hrm.headcount.manage');
    const { data: plan, isLoading, error, refetch } = useHeadcountPlan(year);
    const setStatus = useSetPositionStatus();
    const remove = useRemovePosition();
    const copy = useCopyHeadcountYear();
    const [editing, setEditing] = useState<Position | 'new' | null>(null);
    const [removing, setRemoving] = useState<Position | null>(null);

    const rows = plan?.positions ?? [];
    const drafts = rows.filter((p) => p.status === 'draft').map((p) => p.id);
    const totals = plan?.totals;

    const columns: Column<Position>[] = [
        {
            header: 'Job',
            cell: (p) => (
                <div>
                    <p className="font-medium">{p.job_title.name}</p>
                    <p className="text-xs text-muted-foreground">{placeOf(p) || 'Whole company'}</p>
                </div>
            )
        },
        { header: 'Planned', className: 'tabular-nums', cell: (p) => p.planned },
        { header: 'On staff', className: 'tabular-nums', cell: (p) => p.filled },
        {
            header: 'To hire',
            cell: (p) => {
                if (p.filled > p.planned) return <Badge variant="error">{p.filled - p.planned} too many</Badge>;
                if (p.filled === p.planned) return <Badge variant="success">Filled</Badge>;
                return (
                    <span className="tabular-nums">
                        {p.open}
                        {p.recruiting > 0 && <span className="block text-xs text-muted-foreground">{p.recruiting} being recruited</span>}
                    </span>
                );
            }
        },
        { header: 'From', cell: (p) => MONTHS[p.start_month - 1] },
        {
            header: 'Cost in the year',
            headerClassName: 'text-right',
            className: 'text-right tabular-nums',
            cell: (p) => (
                <span>
                    {formatCurrency(p.year_cost)}
                    <span className="block text-xs text-muted-foreground">{formatCurrency(p.monthly_cost)} each a month</span>
                </span>
            )
        },
        {
            header: 'Status',
            cell: (p) => (
                <span title={p.note || undefined}>
                    <Badge variant={STATUS_VARIANT[p.status]}>{POSITION_STATUS_LABELS[p.status]}</Badge>
                </span>
            )
        }
    ];
    if (canManage)
        columns.push({
            header: '',
            className: 'text-right',
            cell: (p) => (
                <div className="flex justify-end">
                    {p.status === 'draft' && (
                        <IconButton label="Approve" onClick={() => setStatus.mutate({ ids: [p.id], status: 'approved' })}>
                            <Check className="size-4 text-green-600" />
                        </IconButton>
                    )}
                    {p.status === 'frozen' ? (
                        <IconButton label="Release" onClick={() => setStatus.mutate({ ids: [p.id], status: 'draft' })}>
                            <Undo2 className="size-4" />
                        </IconButton>
                    ) : (
                        <>
                            <IconButton label="Put on hold" onClick={() => setStatus.mutate({ ids: [p.id], status: 'frozen' })}>
                                <Pause className="size-4" />
                            </IconButton>
                            <IconButton label="Change" onClick={() => setEditing(p)}>
                                <Pencil className="size-4" />
                            </IconButton>
                        </>
                    )}
                    <IconButton label="Remove" onClick={() => setRemoving(p)}>
                        <Trash2 className="size-4 text-destructive" />
                    </IconButton>
                </div>
            )
        });

    const unplanned: Column<Unplanned>[] = [
        { header: 'Job', cell: (u) => u.job_title?.name ?? 'No job title set' },
        { header: 'Where', cell: (u) => placeOf(u) || '-' },
        { header: 'People', className: 'tabular-nums', cell: (u) => u.people }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Staffing plan"
                subtitle="How many people each job needs, who is on staff today and what it costs"
                actions={
                    <>
                        <Select aria-label="Year" className="w-auto" value={year} onChange={(e) => setYear(Number(e.target.value))}>
                            {[thisYear - 1, thisYear, thisYear + 1, thisYear + 2].map((y) => (
                                <option key={y} value={y}>
                                    {y}
                                </option>
                            ))}
                        </Select>
                        <PermissionGate permission="hrm.headcount.manage">
                            {drafts.length > 0 && (
                                <Button size="sm" variant="outline" disabled={setStatus.isPending} onClick={() => setStatus.mutate({ ids: drafts, status: 'approved' })}>
                                    <Check className="mr-1.5 size-4" /> Approve {drafts.length === 1 ? 'the draft' : `${drafts.length} drafts`}
                                </Button>
                            )}
                            <Button size="sm" onClick={() => setEditing('new')}>
                                <Plus className="mr-1.5 size-4" /> Add a job
                            </Button>
                        </PermissionGate>
                    </>
                }
            />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                <StatTile label="Planned" value={formatNumber(totals?.planned ?? 0)} icon={Users} />
                <StatTile label="On staff today" value={formatNumber(totals?.filled ?? 0)} icon={UserCheck} hint={totals?.surplus ? `${totals.surplus} more than planned or outside the plan` : undefined} accent="text-green-600" />
                <StatTile label="Still to hire" value={formatNumber(totals?.open ?? 0)} icon={UserPlus} accent="text-yellow-600" />
                <StatTile label={`Cost in ${year}`} value={formatCurrency(totals?.year_cost ?? 0, undefined, 0)} icon={Banknote} hint="A line on hold costs only who is in it" />
                <SalaryBudgetTile year={year} cost={Number(totals?.year_cost ?? 0)} />
            </div>
            <Card>
                <DataTable
                    ariaLabel="Staffing plan"
                    columns={columns}
                    rows={rows}
                    rowKey={(p) => p.id}
                    isLoading={isLoading}
                    error={error}
                    onRetry={refetch}
                    emptyTitle={`No plan for ${year}`}
                    emptyDescription={canManage ? 'Add the jobs you need, or start from last year.' : undefined}
                    emptyAction={
                        canManage ? (
                            <Button size="sm" variant="outline" disabled={copy.isPending} onClick={() => copy.mutate({ from: year - 1, to: year })}>
                                <Copy className="mr-1.5 size-4" /> Copy {year - 1}
                            </Button>
                        ) : undefined
                    }
                />
            </Card>
            {!!plan?.unplanned.length && (
                <Card>
                    <div className="border-b border-border p-4">
                        <h3 className="text-sm font-bold text-foreground">On staff, not in the plan</h3>
                        <p className="text-xs text-muted-foreground">People whose job, department or branch no line covers.</p>
                    </div>
                    <DataTable ariaLabel="People outside the plan" columns={unplanned} rows={plan.unplanned} rowKey={(u) => [u.job_title?.id, u.department?.id, u.outlet?.id].join('-')} />
                </Card>
            )}
            {editing && <PositionDialog year={year} position={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
            <ConfirmDialog
                open={!!removing}
                title={`Remove ${removing?.job_title.name} from the plan?`}
                description="Nobody loses their job by this: only the line of the plan goes."
                confirmLabel="Remove"
                destructive
                loading={remove.isPending}
                onCancel={() => setRemoving(null)}
                onConfirm={() => removing && remove.mutate(removing.id, { onSettled: () => setRemoving(null) })}
            />
        </div>
    );
}

/** The approved salary budget of the year, and whether the plan fits in it. */
function SalaryBudgetTile({ year, cost }: { year: number; cost: number }) {
    const { data: budget, isLoading, isError } = useSalaryBudget(year);
    const left = (budget ?? 0) - cost;
    const money = (n: number) => formatCurrency(n, undefined, 0);

    let hint = left < 0 ? `The plan costs ${money(-left)} more` : `${money(left)} left after the plan`;
    if (isError) hint = 'Cannot be read right now';
    else if (isLoading) hint = 'Loading';
    else if (!budget) hint = 'No approved budget has a salary line for this year';
    return <StatTile label={`Salary budget ${year}`} value={budget ? money(budget) : '-'} icon={Wallet} hint={hint} accent={budget && left < 0 ? 'text-destructive' : 'text-green-600'} />;
}

function PositionDialog({ year, position, onClose }: { year: number; position?: Position; onClose: () => void }) {
    const save = useSavePosition();
    const titles = useJobTitleOptions('id');
    const departments = useDepartmentOptions();
    const outlets = useOutletOptions();
    const [form, setForm] = useState({
        job_title_id: position?.job_title.id ?? '',
        department_id: position?.department?.id ?? '',
        outlet_id: position?.outlet?.id ?? '',
        employment_type: position?.employment_type ?? '',
        planned: String(position?.planned ?? 1),
        monthly_cost: position?.monthly_cost ?? '',
        start_month: position?.start_month ?? 1,
        note: position?.note ?? ''
    });
    const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

    const submit = () => {
        const input: PositionInput = {
            ...form,
            year,
            department_id: form.department_id || null,
            outlet_id: form.outlet_id || null,
            planned: Number(form.planned) || 0,
            monthly_cost: form.monthly_cost || '0',
            note: form.note.trim()
        };
        save.mutate({ id: position?.id, input }, { onSuccess: onClose });
    };

    return (
        <Dialog
            open
            onClose={onClose}
            title={position ? 'Change the line' : `Add a job to ${year}`}
            description={position?.status === 'approved' ? 'A changed line goes back to draft and needs a new approval.' : undefined}
            maxWidth="max-w-xl"
            footer={
                <>
                    <Button variant="outline" size="sm" onClick={onClose} disabled={save.isPending}>
                        Back
                    </Button>
                    <Button size="sm" onClick={submit} disabled={!form.job_title_id || save.isPending}>
                        {save.isPending ? 'Saving' : 'Save'}
                    </Button>
                </>
            }
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Job title" htmlFor="hc-title" required className="sm:col-span-2">
                    <Combobox id="hc-title" value={form.job_title_id} valueLabel={position?.job_title.name} options={titles.options} loading={titles.isLoading} onChange={(job_title_id) => set({ job_title_id })} placeholder="Choose" />
                </Field>
                <Field label="Department" htmlFor="hc-department" help="Empty: any department.">
                    <Combobox id="hc-department" clearable value={form.department_id} valueLabel={position?.department?.name} options={departments.options} loading={departments.isLoading} onChange={(department_id) => set({ department_id })} placeholder="Any" />
                </Field>
                <Field label="Branch" htmlFor="hc-outlet" help="Empty: any branch.">
                    <Combobox id="hc-outlet" clearable value={form.outlet_id} valueLabel={position?.outlet?.name} options={outlets.options} loading={outlets.isLoading} onChange={(outlet_id) => set({ outlet_id })} placeholder="Any" />
                </Field>
                <Field label="People needed" htmlFor="hc-planned" required>
                    <Input id="hc-planned" type="number" min={0} value={form.planned} onChange={(e) => set({ planned: e.target.value })} />
                </Field>
                <Field label="Cost of one person a month" htmlFor="hc-cost" help="Salary plus what you pay on top of it.">
                    <Input id="hc-cost" type="number" min={0} step="0.01" value={form.monthly_cost} onChange={(e) => set({ monthly_cost: e.target.value })} />
                </Field>
                <Field label="Needed from" htmlFor="hc-start" help="The cost of the year counts from this month.">
                    <Select id="hc-start" value={form.start_month} onChange={(e) => set({ start_month: Number(e.target.value) })}>
                        {MONTHS.map((m, i) => (
                            <option key={m} value={i + 1}>
                                {m}
                            </option>
                        ))}
                    </Select>
                </Field>
                <Field label="Kind of employment" htmlFor="hc-type">
                    <Select id="hc-type" value={form.employment_type} onChange={(e) => set({ employment_type: e.target.value })}>
                        <option value="">Any</option>
                        {EMPLOYMENT_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                                {t.label}
                            </option>
                        ))}
                    </Select>
                </Field>
                <Field label="Note" htmlFor="hc-note" className="sm:col-span-2">
                    <Textarea id="hc-note" maxLength={500} value={form.note} onChange={(e) => set({ note: e.target.value })} />
                </Field>
            </div>
        </Dialog>
    );
}
