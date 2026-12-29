'use client';

import { Pencil, Plus, ShieldAlert, ShieldCheck, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { PermissionGate } from '@/components/auth/permission-gate';
import { PersonPicker } from '@/components/hrm/person-picker';
import { Badge, Button, Card } from '@/components/ui/base';
import { Combobox } from '@/components/ui/combobox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { StatTile } from '@/components/ui/stat-tile';
import { IconButton } from '@/components/ui/tooltip';
import { useDepartmentOptions, useJobTitleOptions } from '@/hooks/use-option-hooks';
import { useKeyJobs, useRemoveKeyJob, useSaveKeyJob } from '@/hooks/use-workforce';
import { LEVELS, READINESS, type KeyJob, type Level, type Readiness } from '@/lib/api/workforce';
import { formatDate, todayISO } from '@/lib/format';

const levelLabel = (l: Level) => LEVELS.find((x) => x.value === l)?.label ?? l;
const readyLabel = (r: Readiness) => READINESS.find((x) => x.value === r)?.label ?? r;

/** Jobs the company cannot leave empty, and who could take them over. */
export default function SuccessionPage() {
    const { data: jobs = [], isLoading, error, refetch } = useKeyJobs();
    const remove = useRemoveKeyJob();
    const [editing, setEditing] = useState<KeyJob | 'new' | null>(null);
    const [removing, setRemoving] = useState<KeyJob | null>(null);
    const today = todayISO();

    const columns: Column<KeyJob>[] = [
        {
            header: 'Key job',
            cell: (j) => (
                <div>
                    <p className="font-medium">{j.job_title.name}</p>
                    {j.department && <p className="text-xs text-muted-foreground">{j.department.name}</p>}
                </div>
            )
        },
        {
            header: 'In the job',
            cell: (j) => (
                <div>
                    {j.incumbent?.name ?? 'Nobody'}
                    {j.leaving_on && <p className="text-xs text-destructive">Leaves {formatDate(j.leaving_on)}</p>}
                </div>
            )
        },
        {
            header: 'Risk and impact',
            cell: (j) => (
                <Badge variant={j.priority >= 6 ? 'error' : j.priority >= 3 ? 'warning' : 'secondary'}>
                    {levelLabel(j.risk)} / {levelLabel(j.impact)}
                </Badge>
            )
        },
        {
            header: 'Could take over',
            cell: (j) =>
                j.candidates.length ? (
                    <ul className="space-y-0.5 text-xs">
                        {j.candidates.map((c) => (
                            <li key={c.person.id} title={c.note || undefined} className={c.left ? 'text-muted-foreground line-through' : undefined}>
                                <span className="font-medium">{c.person.name}</span>, {c.left ? 'has left' : readyLabel(c.readiness).toLowerCase()}
                            </li>
                        ))}
                    </ul>
                ) : (
                    'Nobody named'
                )
        },
        { header: 'Covered', cell: (j) => (j.covered ? <Badge variant="success">Ready now</Badge> : <Badge variant="error">Not covered</Badge>) },
        { header: 'Look at again', cell: (j) => (j.review_on ? <span className={j.review_on < today ? 'text-destructive' : undefined}>{formatDate(j.review_on)}</span> : '-') },
        {
            header: '',
            className: 'text-right',
            cell: (j) => (
                <PermissionGate permission="hrm.succession.manage">
                    <div className="flex justify-end">
                        <IconButton label="Change" onClick={() => setEditing(j)}>
                            <Pencil className="size-4" />
                        </IconButton>
                        <IconButton label="Remove" onClick={() => setRemoving(j)}>
                            <Trash2 className="size-4 text-destructive" />
                        </IconButton>
                    </div>
                </PermissionGate>
            )
        }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Succession"
                subtitle="Jobs you cannot leave empty, and who could take them over"
                actions={
                    <PermissionGate permission="hrm.succession.manage">
                        <Button size="sm" onClick={() => setEditing('new')}>
                            <Plus className="mr-1.5 size-4" /> Add a key job
                        </Button>
                    </PermissionGate>
                }
            />
            <div className="grid gap-4 sm:grid-cols-3">
                <StatTile label="Key jobs" value={jobs.length} icon={Star} />
                <StatTile label="Somebody is ready now" value={jobs.filter((j) => j.covered).length} icon={ShieldCheck} accent="text-green-600" />
                <StatTile label="Not covered" value={jobs.filter((j) => !j.covered).length} icon={ShieldAlert} accent="text-red-600" />
            </div>
            <Card>
                <DataTable
                    ariaLabel="Key jobs"
                    columns={columns}
                    rows={jobs}
                    rowKey={(j) => j.id}
                    isLoading={isLoading}
                    error={error}
                    onRetry={refetch}
                    emptyTitle="No key jobs yet"
                    emptyDescription="Start with the jobs that would stop the business if the person left tomorrow."
                />
            </Card>
            {editing && <KeyJobDialog job={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
            <ConfirmDialog
                open={!!removing}
                title={`Remove ${removing?.job_title.name}?`}
                description="The job and its candidates leave the succession plan. Staff records do not change."
                confirmLabel="Remove"
                destructive
                loading={remove.isPending}
                onCancel={() => setRemoving(null)}
                onConfirm={() => removing && remove.mutate(removing.id, { onSettled: () => setRemoving(null) })}
            />
        </div>
    );
}

interface Candidate {
    id: string;
    name: string;
    readiness: Readiness;
    note: string;
}

function LevelField({ id, label, help, value, onChange }: { id: string; label: string; help: string; value: Level; onChange: (l: Level) => void }) {
    return (
        <Field label={label} htmlFor={id} help={help}>
            <Select id={id} value={value} onChange={(e) => onChange(e.target.value as Level)}>
                {LEVELS.map((l) => (
                    <option key={l.value} value={l.value}>
                        {l.label}
                    </option>
                ))}
            </Select>
        </Field>
    );
}

function KeyJobDialog({ job, onClose }: { job?: KeyJob; onClose: () => void }) {
    const save = useSaveKeyJob();
    const titles = useJobTitleOptions('id');
    const departments = useDepartmentOptions();
    const [form, setForm] = useState({
        job_title_id: job?.job_title.id ?? '',
        department_id: job?.department?.id ?? '',
        risk: job?.risk ?? ('medium' as Level),
        impact: job?.impact ?? ('medium' as Level),
        note: job?.note ?? '',
        review_on: job?.review_on ?? ''
    });
    const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
    const [incumbent, setIncumbent] = useState({ id: job?.incumbent?.id ?? '', name: job?.incumbent?.name ?? '' });
    const [candidates, setCandidates] = useState<Candidate[]>((job?.candidates ?? []).map((c) => ({ id: c.person.id, name: c.person.name, readiness: c.readiness, note: c.note ?? '' })));
    const change = (i: number, patch: Partial<Candidate>) => setCandidates((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)));

    const submit = () =>
        save.mutate(
            {
                id: job?.id,
                input: {
                    ...form,
                    department_id: form.department_id || null,
                    incumbent_id: incumbent.id || null,
                    note: form.note.trim(),
                    candidates: candidates.filter((c) => c.id).map((c) => ({ employee_id: c.id, readiness: c.readiness, note: c.note.trim() || undefined }))
                }
            },
            { onSuccess: onClose }
        );

    return (
        <Dialog
            open
            onClose={onClose}
            title={job ? 'Change the key job' : 'Add a key job'}
            maxWidth="max-w-2xl"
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
                <Field label="Job title" htmlFor="kj-title" required>
                    <Combobox id="kj-title" value={form.job_title_id} valueLabel={job?.job_title.name} options={titles.options} loading={titles.isLoading} onChange={(job_title_id) => set({ job_title_id })} placeholder="Choose" />
                </Field>
                <Field label="Department" htmlFor="kj-department">
                    <Combobox id="kj-department" clearable value={form.department_id} valueLabel={job?.department?.name} options={departments.options} loading={departments.isLoading} onChange={(department_id) => set({ department_id })} placeholder="Any" />
                </Field>
                <Field label="Who does it now" htmlFor="kj-incumbent">
                    <PersonPicker id="kj-incumbent" clearable value={incumbent.id} valueLabel={incumbent.name} onChange={(id, name) => setIncumbent({ id, name })} />
                </Field>
                <Field label="Look at it again on" htmlFor="kj-review">
                    <Input id="kj-review" type="date" value={form.review_on} onChange={(e) => set({ review_on: e.target.value })} />
                </Field>
                <LevelField id="kj-risk" label="Risk that they leave" help="Pay, age, offers from others." value={form.risk} onChange={(risk) => set({ risk })} />
                <LevelField id="kj-impact" label="Impact if the job is empty" help="How much would stop." value={form.impact} onChange={(impact) => set({ impact })} />
                <div className="space-y-2 sm:col-span-2">
                    <p className="text-xs font-semibold">Who could take over</p>
                    {candidates.map((c, i) => (
                        <div key={i} className="grid gap-2 rounded-lg border border-border p-2 sm:grid-cols-[1fr_11rem_2.5rem]">
                            <PersonPicker value={c.id} valueLabel={c.name} onChange={(id, name) => change(i, { id, name })} />
                            <Select aria-label="When they would be ready" value={c.readiness} onChange={(e) => change(i, { readiness: e.target.value as Readiness })}>
                                {READINESS.map((r) => (
                                    <option key={r.value} value={r.value}>
                                        {r.label}
                                    </option>
                                ))}
                            </Select>
                            <IconButton label="Remove" onClick={() => setCandidates((cs) => cs.filter((_, j) => j !== i))}>
                                <Trash2 className="size-4 text-destructive" />
                            </IconButton>
                            <Input aria-label="What they still need" placeholder="What they still need, such as training or time in the job" maxLength={1000} className="sm:col-span-3" value={c.note} onChange={(e) => change(i, { note: e.target.value })} />
                        </div>
                    ))}
                    {candidates.length < 20 && (
                        <Button size="sm" variant="outline" onClick={() => setCandidates((cs) => [...cs, { id: '', name: '', readiness: 'one_year', note: '' }])}>
                            <Plus className="mr-1.5 size-4" /> Name somebody
                        </Button>
                    )}
                </div>
                <Field label="Note" htmlFor="kj-note" className="sm:col-span-2">
                    <Textarea id="kj-note" maxLength={4000} value={form.note} onChange={(e) => set({ note: e.target.value })} />
                </Field>
            </div>
        </Dialog>
    );
}
