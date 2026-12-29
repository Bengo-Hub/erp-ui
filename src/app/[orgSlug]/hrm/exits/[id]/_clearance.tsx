'use client';

import { Banknote, Check, Minus, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { useState } from 'react';

import { PermissionGate } from '@/components/auth/permission-gate';
import { PersonPicker } from '@/components/hrm/person-picker';
import { Badge, Button, Card } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Textarea } from '@/components/ui/form';
import { EmptyState } from '@/components/ui/states';
import { IconButton } from '@/components/ui/tooltip';
import { useExitStep } from '@/hooks/use-exits';
import { type ClearancePoint, type ExitDetail } from '@/lib/api/exits';
import { formatDate } from '@/lib/utils';

const STATUS = {
    pending: { label: 'Open', variant: 'warning' },
    cleared: { label: 'Cleared', variant: 'success' },
    not_needed: { label: 'Not needed', variant: 'secondary' }
} as const;

/** What the person hands back and who signs it off, grouped by department. */
export function ClearanceTab({ exit, canManage }: { exit: ExitDetail; canManage: boolean }) {
    const step = useExitStep(exit.id);
    const [dialog, setDialog] = useState<{ kind: 'edit' | 'charge' | 'remove'; point: ClearancePoint } | null>(null);
    const [adding, setAdding] = useState(false);
    const areas = [...new Set(exit.clearance.map((p) => p.area))];
    const editable = canManage && (exit.status === 'open' || exit.status === 'closed');
    const close = () => setDialog(null);

    return (
        <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
                <div>
                    <h3 className="text-sm font-bold text-foreground">Clearance</h3>
                    <p className="text-xs text-muted-foreground">
                        {exit.clearance_done} of {exit.clearance_total} points done. The person named on a point can clear it from their own dashboard.
                    </p>
                </div>
                {canManage && exit.status === 'open' && (
                    <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
                        <Plus className="mr-1.5 size-4" /> Add a point
                    </Button>
                )}
            </div>
            {exit.clearance.length === 0 ? (
                <EmptyState title="Nothing to clear" description={exit.status === 'requested' ? 'The list starts when you accept the resignation.' : 'Add a point, or set up the leavers checklist under HR Settings.'} />
            ) : (
                <div className="divide-y divide-border">
                    {areas.map((area) => (
                        <section key={area} className="p-4">
                            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{area}</h4>
                            <ul className="space-y-2">
                                {exit.clearance
                                    .filter((p) => p.area === area)
                                    .map((p) => (
                                        <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm font-medium">{p.title}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    {[p.responsible ? `${p.responsible} signs off` : 'Nobody named yet', p.done_at ? formatDate(p.done_at) : '', p.note].filter(Boolean).join('. ')}
                                                </p>
                                            </div>
                                            {p.charge_id && <Badge variant="warning">Charged</Badge>}
                                            <Badge variant={STATUS[p.status].variant}>{STATUS[p.status].label}</Badge>
                                            {editable && (
                                                <div className="flex">
                                                    {p.status === 'pending' ? (
                                                        <>
                                                            <IconButton label="Cleared" disabled={step.isPending} onClick={() => step.mutate({ do: 'point', pointId: p.id, change: { status: 'cleared' } })}>
                                                                <Check className="size-4 text-green-600" />
                                                            </IconButton>
                                                            <IconButton label="Not needed" disabled={step.isPending} onClick={() => step.mutate({ do: 'point', pointId: p.id, change: { status: 'not_needed' } })}>
                                                                <Minus className="size-4" />
                                                            </IconButton>
                                                        </>
                                                    ) : (
                                                        <IconButton label="Open again" disabled={step.isPending} onClick={() => step.mutate({ do: 'point', pointId: p.id, change: { status: 'pending' } })}>
                                                            <Undo2 className="size-4" />
                                                        </IconButton>
                                                    )}
                                                    <IconButton label="Name somebody or add a note" onClick={() => setDialog({ kind: 'edit', point: p })}>
                                                        <Pencil className="size-4" />
                                                    </IconButton>
                                                    {!p.charge_id && (
                                                        <PermissionGate permission="hrm.payroll.manage">
                                                            <IconButton label="Charge for something not returned" onClick={() => setDialog({ kind: 'charge', point: p })}>
                                                                <Banknote className="size-4" />
                                                            </IconButton>
                                                        </PermissionGate>
                                                    )}
                                                    {!p.charge_id && exit.status === 'open' && (
                                                        <IconButton label="Take off the list" onClick={() => setDialog({ kind: 'remove', point: p })}>
                                                            <Trash2 className="size-4 text-destructive" />
                                                        </IconButton>
                                                    )}
                                                </div>
                                            )}
                                        </li>
                                    ))}
                            </ul>
                        </section>
                    ))}
                </div>
            )}

            {adding && <AddPoint exitId={exit.id} areas={areas} onClose={() => setAdding(false)} />}
            {dialog?.kind === 'edit' && <EditPoint exitId={exit.id} point={dialog.point} onClose={close} />}
            {dialog?.kind === 'charge' && <ChargePoint exitId={exit.id} point={dialog.point} onClose={close} />}
            <ConfirmDialog
                open={dialog?.kind === 'remove'}
                title="Take this point off the list?"
                description={dialog?.point.title}
                confirmLabel="Take off"
                destructive
                loading={step.isPending}
                onCancel={close}
                onConfirm={() => dialog && step.mutate({ do: 'remove-point', pointId: dialog.point.id }, { onSettled: close })}
            />
        </Card>
    );
}

function Buttons({ onClose, onSave, saving, disabled, label = 'Save' }: { onClose: () => void; onSave: () => void; saving: boolean; disabled?: boolean; label?: string }) {
    return (
        <>
            <Button variant="outline" size="sm" onClick={onClose} disabled={saving}>
                Back
            </Button>
            <Button size="sm" onClick={onSave} disabled={disabled || saving}>
                {saving ? 'Saving' : label}
            </Button>
        </>
    );
}

function AddPoint({ exitId, areas, onClose }: { exitId: string; areas: string[]; onClose: () => void }) {
    const step = useExitStep(exitId);
    const [area, setArea] = useState('');
    const [title, setTitle] = useState('');
    const save = () => step.mutate({ do: 'add-point', area: area.trim(), title: title.trim() }, { onSuccess: onClose });
    return (
        <Dialog open onClose={onClose} title="Add a clearance point" footer={<Buttons onClose={onClose} onSave={save} saving={step.isPending} disabled={!title.trim() || !area.trim()} label="Add" />}>
            <div className="space-y-4">
                <Field label="Department" htmlFor="point-area" required>
                    <Input id="point-area" list="point-areas" maxLength={60} value={area} onChange={(e) => setArea(e.target.value)} />
                    <datalist id="point-areas">
                        {areas.map((a) => (
                            <option key={a} value={a} />
                        ))}
                    </datalist>
                </Field>
                <Field label="What has to be done" htmlFor="point-title" required>
                    <Input id="point-title" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
                </Field>
            </div>
        </Dialog>
    );
}

function EditPoint({ exitId, point, onClose }: { exitId: string; point: ClearancePoint; onClose: () => void }) {
    const step = useExitStep(exitId);
    const [person, setPerson] = useState({ id: point.responsible_id ?? '', name: point.responsible ?? '' });
    const [note, setNote] = useState(point.note ?? '');
    const save = () => step.mutate({ do: 'point', pointId: point.id, change: { responsible_id: person.id, note: note.trim() } }, { onSuccess: onClose });
    return (
        <Dialog open onClose={onClose} title={point.title} footer={<Buttons onClose={onClose} onSave={save} saving={step.isPending} />}>
            <div className="space-y-4">
                <Field label="Who signs it off" htmlFor="point-person" help="They get a message and can clear it without HR rights.">
                    <PersonPicker id="point-person" clearable value={person.id} valueLabel={person.name} onChange={(id, name) => setPerson({ id, name })} />
                </Field>
                <Field label="Note" htmlFor="point-note">
                    <Textarea id="point-note" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
                </Field>
            </div>
        </Dialog>
    );
}

function ChargePoint({ exitId, point, onClose }: { exitId: string; point: ClearancePoint; onClose: () => void }) {
    const step = useExitStep(exitId);
    const [amount, setAmount] = useState('');
    const [note, setNote] = useState(point.title);
    const save = () => step.mutate({ do: 'charge', pointId: point.id, amount, note: note.trim() }, { onSuccess: onClose });
    return (
        <Dialog
            open
            onClose={onClose}
            title="Charge for something not returned"
            description="Raises a loss and damage record. Payroll recovers it from the last payslip, within the two thirds limit of the Employment Act s.19."
            footer={<Buttons onClose={onClose} onSave={save} saving={step.isPending} disabled={!(Number(amount) > 0)} label="Raise charge" />}
        >
            <div className="space-y-4">
                <Field label="Amount" htmlFor="charge-amount" required>
                    <Input id="charge-amount" type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
                </Field>
                <Field label="What for" htmlFor="charge-note">
                    <Textarea id="charge-note" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
                </Field>
            </div>
        </Dialog>
    );
}
