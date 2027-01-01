'use client';

import { Pencil } from 'lucide-react';
import { useState } from 'react';

import { PermissionGate } from '@/components/auth/permission-gate';
import { Button, Card } from '@/components/ui/base';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { IconButton } from '@/components/ui/tooltip';
import { useDocumentSequences, useSaveDocumentSequence } from '@/hooks/use-settings';
import { normalizeList } from '@/lib/api/drf';
import { type DocumentSequence } from '@/lib/api/settings';
import { DATE_FORMATS, NUMBER_KINDS, RESTARTS, restartsFor, sampleNumber, type NumberFormat } from '@/lib/document-numbers';
import { todayISO } from '@/lib/format';

const kindLabel = (s: DocumentSequence) => NUMBER_KINDS[s.doc_type] ?? s.doc_type;

/** How staff numbers and document numbers of the company look, and when they start again at one. */
export default function DocumentNumberingPage() {
    const { data, isLoading, error, refetch } = useDocumentSequences();
    const [editing, setEditing] = useState<DocumentSequence | null>(null);

    const columns: Column<DocumentSequence>[] = [
        { header: 'Number', cell: (s) => <span className="font-medium">{kindLabel(s)}</span> },
        { header: 'Next one', cell: (s) => <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{s.next}</code> },
        { header: 'Starts again', cell: (s) => RESTARTS.find((r) => r.value === s.reset_freq)?.label ?? s.reset_freq },
        {
            header: '',
            headerClassName: 'text-right',
            className: 'text-right',
            cell: (s) => (
                <PermissionGate permission="business.manage">
                    <IconButton label={`Edit ${kindLabel(s).toLowerCase()}`} onClick={() => setEditing(s)}>
                        <Pencil className="size-4" />
                    </IconButton>
                </PermissionGate>
            )
        }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Document Numbering" subtitle="How staff and document numbers look, and when they start again at one" />
            <Card>
                <DataTable columns={columns} rows={normalizeList<DocumentSequence>(data).results} rowKey={(s) => s.doc_type} isLoading={isLoading} error={error} onRetry={refetch} emptyTitle="No document numbers" />
            </Card>
            {editing && <FormatDialog key={editing.doc_type} sequence={editing} onClose={() => setEditing(null)} />}
        </div>
    );
}

function FormatDialog({ sequence, onClose }: { sequence: DocumentSequence; onClose: () => void }) {
    const save = useSaveDocumentSequence();
    const [form, setForm] = useState<NumberFormat>({
        prefix: sequence.prefix,
        separator: sequence.separator,
        date_format: sequence.date_format,
        padding: sequence.padding,
        reset_freq: sequence.reset_freq
    });
    const set = (patch: Partial<NumberFormat>) => setForm((f) => ({ ...f, ...patch }));
    const restarts = restartsFor(form.date_format);
    const chooseDate = (date: string) => set({ date_format: date, reset_freq: restartsFor(date).some((r) => r.value === form.reset_freq) ? form.reset_freq : 'never' });

    return (
        <Dialog
            open
            onClose={onClose}
            title={`${kindLabel(sequence)}: number format`}
            description={`The next one will be ${sampleNumber(form, sequence.next_val, todayISO())}. Numbers already given stay as they are.`}
            maxWidth="max-w-2xl"
            footer={
                <>
                    <Button variant="outline" size="sm" onClick={onClose} disabled={save.isPending}>
                        Cancel
                    </Button>
                    <Button size="sm" onClick={() => save.mutate({ doc_type: sequence.doc_type, ...form }, { onSuccess: onClose })} disabled={save.isPending}>
                        {save.isPending ? 'Saving…' : 'Save'}
                    </Button>
                </>
            }
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Starts with">
                    <Input value={form.prefix} maxLength={30} onChange={(e) => set({ prefix: e.target.value })} />
                </Field>
                <Field label="Between the parts" help="For example / or -">
                    <Input value={form.separator} maxLength={3} onChange={(e) => set({ separator: e.target.value })} />
                </Field>
                <Field label="Date">
                    <Select value={form.date_format} onChange={(e) => chooseDate(e.target.value)}>
                        {DATE_FORMATS.map((d) => (
                            <option key={d.value} value={d.value}>
                                {d.label}
                            </option>
                        ))}
                    </Select>
                </Field>
                <Field label="Digits" help="Shorter numbers get zeros in front">
                    <Input type="number" min={0} max={12} value={form.padding} onChange={(e) => set({ padding: Math.min(12, Math.max(0, Number(e.target.value) || 0)) })} />
                </Field>
                <Field label="Start again at one" help="Only as often as the date in the number changes, so no number comes twice" className="sm:col-span-2">
                    <Select value={form.reset_freq} onChange={(e) => set({ reset_freq: e.target.value })}>
                        {restarts.map((r) => (
                            <option key={r.value} value={r.value}>
                                {r.label}
                            </option>
                        ))}
                    </Select>
                </Field>
            </div>
        </Dialog>
    );
}
