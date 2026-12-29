'use client';

import { useState, type ReactNode } from 'react';

import { GrievanceBadge } from '@/components/hrm/grievance-table';
import { PersonPicker } from '@/components/hrm/person-picker';
import { Badge, Button, Card } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Switch, Textarea } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { DetailSkeleton, ErrorState } from '@/components/ui/states';
import { useGrievance, useGrievanceAction } from '@/hooks/use-grievances';
import { WAITING, type GrievanceAction, type GrievanceDetail, type GrievanceStep } from '@/lib/api/grievances';
import { personHint } from '@/lib/api/people';
import { formatDate, formatDateTime, todayISO } from '@/lib/format';

const STEP_LABELS: Record<GrievanceStep['kind'], string> = {
    raised: 'Raised',
    assigned: 'Given to',
    note: 'Note',
    reply: 'Reply',
    outcome: 'Answer',
    appeal: 'Appeal',
    status: ''
};

type Open = 'assign' | 'resolve' | 'close' | 'appeal' | 'withdraw' | 'disciplinary' | null;

/**
 * One grievance with its history and what the reader can do about it. The person who raised it
 * replies, appeals or withdraws; HR and the handler (`canAct`) note, assign, answer and close. The
 * API checks every step again.
 */
export function GrievanceCase({ id, canAct }: { id: string; canAct: boolean }) {
    const { data: g, isLoading, error, refetch } = useGrievance(id);
    if (isLoading) return <DetailSkeleton />;
    if (error || !g) return <ErrorState error={error} onRetry={refetch} />;
    return <Case g={g} acts={canAct && !g.mine} />;
}

function Case({ g, acts }: { g: GrievanceDetail; acts: boolean }) {
    const action = useGrievanceAction(g.id);
    const [open, setOpen] = useState<Open>(null);
    const shut = () => setOpen(null);
    const run = (a: GrievanceAction) => action.mutate(a, { onSuccess: shut });
    const waiting = WAITING.includes(g.status);
    const finished = g.status === 'closed' || g.status === 'withdrawn';

    return (
        <div className="space-y-4">
            <PageHeader
                title={
                    <span className="flex flex-wrap items-center gap-2">
                        {g.subject} <GrievanceBadge status={g.status} overdue={g.overdue} />
                    </span>
                }
                subtitle={`${g.reference}, ${g.category}, raised ${formatDate(g.created_at)}`}
                actions={
                    <>
                        {acts && g.about && !g.disciplinary_id && (
                            <Button size="sm" variant="outline" onClick={() => setOpen('disciplinary')}>
                                Open a disciplinary record
                            </Button>
                        )}
                        {acts && waiting && (
                            <>
                                <Button size="sm" variant="outline" onClick={() => setOpen('assign')}>
                                    {g.handler ? 'Give to somebody else' : 'Give to somebody'}
                                </Button>
                                <Button size="sm" onClick={() => setOpen('resolve')}>
                                    Answer
                                </Button>
                            </>
                        )}
                        {acts && g.status === 'resolved' && (
                            <Button size="sm" onClick={() => setOpen('close')}>
                                Close
                            </Button>
                        )}
                        {g.mine && g.status === 'resolved' && (
                            <Button size="sm" variant="outline" onClick={() => setOpen('appeal')}>
                                Appeal
                            </Button>
                        )}
                        {g.mine && waiting && (
                            <Button size="sm" variant="outline" onClick={() => setOpen('withdraw')}>
                                Withdraw
                            </Button>
                        )}
                    </>
                }
            />

            <Card>
                <dl className="grid grid-cols-2 gap-4 p-4 lg:grid-cols-4">
                    {!g.mine && <Fact label="Raised by">{g.anonymous ? 'Anonymous' : <Name name={g.raised_by?.name} hint={personHint(g.raised_by)} />}</Fact>}
                    <Fact label="About">{g.about ? <Name name={g.about.name} hint={personHint(g.about)} /> : 'Nobody named'}</Fact>
                    <Fact label="Looks into it">{g.handler?.name ?? 'Nobody yet'}</Fact>
                    <Fact label="Answer by">{g.due_date ? formatDate(g.due_date) : 'Not set'}</Fact>
                </dl>
                {g.details && <p className="whitespace-pre-wrap border-t border-border p-4 text-sm">{g.details}</p>}
                {g.outcome && (
                    <div className="border-t border-border bg-green-500/5 p-4 text-sm">
                        <p className="mb-1 text-xs font-semibold text-muted-foreground">Answer</p>
                        <p className="whitespace-pre-wrap">{g.outcome}</p>
                    </div>
                )}
            </Card>

            <Card>
                <h3 className="border-b border-border p-4 text-sm font-bold text-foreground">History</h3>
                <ol className="divide-y divide-border">
                    {g.log.map((s, i) => (
                        <li key={i} className="p-4 text-sm">
                            <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                {formatDateTime(s.at)}
                                {s.by && <span>{s.by}</span>}
                                {!g.mine && !s.shared && <Badge variant="outline">Not shown to them</Badge>}
                            </p>
                            <p className="mt-1 whitespace-pre-wrap">
                                {STEP_LABELS[s.kind] && <span className="font-medium">{STEP_LABELS[s.kind]}</span>}
                                {STEP_LABELS[s.kind] && s.text ? ': ' : ''}
                                {s.text}
                            </p>
                        </li>
                    ))}
                </ol>
                {!finished && (acts || g.mine) && <NoteForm mine={g.mine} anonymous={g.anonymous} busy={action.isPending} onSend={(text, shared, sent) => action.mutate({ do: 'note', text, shared }, { onSuccess: sent })} />}
            </Card>

            {open === 'assign' && <AssignDialog g={g} busy={action.isPending} onClose={shut} onSave={run} />}
            {open === 'resolve' && (
                <TextDialog title="Answer the grievance" label="Your answer" help={g.anonymous ? 'Nobody gets a message: the person did not give a name.' : 'The person who raised it gets a message and can appeal until you close it.'} action="Send answer" busy={action.isPending} onClose={shut} onSave={(outcome) => run({ do: 'resolve', outcome })} />
            )}
            {open === 'appeal' && <TextDialog title="Appeal" label="Why the answer does not settle it" help="Somebody who did not answer it before looks at it again." action="Send appeal" busy={action.isPending} onClose={shut} onSave={(reason) => run({ do: 'appeal', reason })} />}
            {open === 'disciplinary' && <DisciplinaryDialog g={g} busy={action.isPending} onClose={shut} onSave={run} />}
            <ConfirmDialog open={open === 'close'} title="Close this grievance?" description="It cannot be appealed any more." confirmLabel="Close" loading={action.isPending} onCancel={shut} onConfirm={() => run({ do: 'close' })} />
            <ConfirmDialog open={open === 'withdraw'} title="Withdraw your grievance?" description="HR stops looking into it. You can raise a new one at any time." confirmLabel="Withdraw" cancelLabel="Keep it" destructive loading={action.isPending} onCancel={shut} onConfirm={() => run({ do: 'withdraw' })} />
        </div>
    );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-sm font-semibold">{children}</dd>
        </div>
    );
}

function Name({ name, hint }: { name?: string; hint: string }) {
    return (
        <>
            {name ?? 'Unknown'}
            {hint && <span className="block text-xs font-normal text-muted-foreground">{hint}</span>}
        </>
    );
}

function NoteForm({ mine, anonymous, busy, onSend }: { mine: boolean; anonymous: boolean; busy: boolean; onSend: (text: string, shared: boolean, sent: () => void) => void }) {
    const [text, setText] = useState('');
    const [shared, setShared] = useState(false);
    return (
        <div className="space-y-3 border-t border-border p-4">
            <Field label={mine ? 'Reply to HR' : 'Add a note'} htmlFor="note-text">
                <Textarea id="note-text" value={text} onChange={(e) => setText(e.target.value)} />
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-3">
                {!mine && !anonymous ? (
                    <label className="flex items-center gap-2 text-sm" htmlFor="note-shared">
                        <Switch id="note-shared" checked={shared} onChange={setShared} /> The person who raised it can read this
                    </label>
                ) : (
                    <span />
                )}
                <Button size="sm" disabled={!text.trim() || busy} onClick={() => onSend(text.trim(), shared && !anonymous, () => setText(''))}>
                    {mine ? 'Send' : 'Add note'}
                </Button>
            </div>
        </div>
    );
}

function Footer({ onClose, onSave, busy, disabled, label }: { onClose: () => void; onSave: () => void; busy: boolean; disabled: boolean; label: string }) {
    return (
        <>
            <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>
                Back
            </Button>
            <Button size="sm" onClick={onSave} disabled={disabled || busy}>
                {busy ? 'Saving' : label}
            </Button>
        </>
    );
}

function TextDialog({ title, label, help, action, busy, onClose, onSave }: { title: string; label: string; help: string; action: string; busy: boolean; onClose: () => void; onSave: (text: string) => void }) {
    const [text, setText] = useState('');
    return (
        <Dialog open onClose={onClose} title={title} footer={<Footer onClose={onClose} onSave={() => onSave(text.trim())} busy={busy} disabled={!text.trim()} label={action} />}>
            <Field label={label} htmlFor="case-text" help={help} required>
                <Textarea id="case-text" rows={6} value={text} onChange={(e) => setText(e.target.value)} />
            </Field>
        </Dialog>
    );
}

function AssignDialog({ g, busy, onClose, onSave }: { g: GrievanceDetail; busy: boolean; onClose: () => void; onSave: (a: GrievanceAction) => void }) {
    const [person, setPerson] = useState({ id: '', name: '' });
    const [due, setDue] = useState(g.due_date ?? '');
    return (
        <Dialog
            open
            onClose={onClose}
            title="Who looks into it"
            description="They can read everything in this grievance and answer it. The person named in it cannot be chosen."
            footer={<Footer onClose={onClose} onSave={() => onSave({ do: 'assign', handler_employee_id: person.id, due_date: due || undefined })} busy={busy} disabled={!person.id} label="Save" />}
        >
            <div className="space-y-4">
                <Field label="Person" htmlFor="case-handler" required>
                    <PersonPicker id="case-handler" value={person.id} valueLabel={person.name} onChange={(id, name) => setPerson({ id, name })} />
                </Field>
                <Field label="Answer by" htmlFor="case-due">
                    <Input id="case-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
                </Field>
            </div>
        </Dialog>
    );
}

function DisciplinaryDialog({ g, busy, onClose, onSave }: { g: GrievanceDetail; busy: boolean; onClose: () => void; onSave: (a: GrievanceAction) => void }) {
    const [category, setCategory] = useState(g.category);
    const [description, setDescription] = useState('');
    const [day, setDay] = useState('');
    return (
        <Dialog
            open
            onClose={onClose}
            title={`Disciplinary record for ${g.about?.name}`}
            description="It goes on their file, which they can read. Describe what happened without naming who complained."
            footer={<Footer onClose={onClose} onSave={() => onSave({ do: 'disciplinary', category: category.trim(), description: description.trim(), incident_date: day || undefined })} busy={busy} disabled={!description.trim()} label="Open the record" />}
        >
            <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Kind" htmlFor="case-category">
                        <Input id="case-category" value={category} onChange={(e) => setCategory(e.target.value)} />
                    </Field>
                    <Field label="Date it happened" htmlFor="case-day">
                        <Input id="case-day" type="date" max={todayISO()} value={day} onChange={(e) => setDay(e.target.value)} />
                    </Field>
                </div>
                <Field label="What happened" htmlFor="case-description" required>
                    <Textarea id="case-description" rows={6} value={description} onChange={(e) => setDescription(e.target.value)} />
                </Field>
            </div>
        </Dialog>
    );
}
