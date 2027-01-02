'use client';

import { useDebouncedValue } from '@bengo-hub/shared-ui-lib/search';
import { ArrowDown, ArrowUp, Plus, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { BankFileLines } from '@/components/payroll/bank-file-lines';
import { Badge, Button, Card, CardContent } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select, Switch } from '@/components/ui/form';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { IconButton } from '@/components/ui/tooltip';
import { useAddBankFileTemplate, useBankFileSample, useBankFileTemplates, useDeleteBankFileTemplate, useRefreshBankFiles } from '@/hooks/use-bank-files';
import { useInheritedSetting } from '@/hooks/use-inherited-setting';
import { templatePath, type BankFileColumn, type BankFileTemplate, type BankFileTemplateItem, type BankFileTemplates } from '@/lib/api/bank-files';
import { extractApiError } from '@/lib/api/error';
import { type SettingScope } from '@/lib/api/inherited';
import { columnOptions, headLines, moveColumn, withField, withFormat } from '@/lib/bank-files';

/**
 * The bank file templates of a company, or with `scope="platform"` the ones every company inherits.
 * A company keeps only what it changes, and can add templates of its own.
 */
export function BankFileTemplatesEditor({ scope }: { scope: SettingScope }) {
    const { data, error, refetch } = useBankFileTemplates(scope);
    const [picked, setPicked] = useState<string | null>(null);
    const [adding, setAdding] = useState(false);

    if (error) return <ErrorState error={error} onRetry={refetch} />;
    if (!data) return <LoadingState />;
    const current = data.templates.find((t) => t.key === picked) ?? data.templates[0];

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-3">
                <Field label="Template" htmlFor="edit-template" className="min-w-56 flex-1 sm:flex-none">
                    <Select id="edit-template" value={current.key} onChange={(e) => setPicked(e.target.value)}>
                        {data.templates.map((t) => (
                            <option key={t.key} value={t.key}>
                                {t.value.name}
                            </option>
                        ))}
                    </Select>
                </Field>
                <Button variant="outline" onClick={() => setAdding(true)}>
                    <Plus className="mr-1.5 size-4" /> New Template
                </Button>
            </div>
            <Editor key={current.key} item={current} options={data} scope={scope} onDeleted={() => setPicked(null)} />
            {adding && <NewTemplate templates={data.templates} scope={scope} onClose={() => setAdding(false)} onAdded={setPicked} />}
        </div>
    );
}

function NewTemplate({ templates, scope, onClose, onAdded }: { templates: BankFileTemplateItem[]; scope: SettingScope; onClose: () => void; onAdded: (key: string) => void }) {
    const [name, setName] = useState('');
    const [from, setFrom] = useState('');
    const add = useAddBankFileTemplate(scope);
    const submit = () =>
        add.mutate(
            { name, from },
            {
                onSuccess: (t) => {
                    onAdded(t.key);
                    onClose();
                }
            }
        );
    return (
        <Dialog
            open
            onClose={onClose}
            title="New template"
            footer={
                <>
                    <Button variant="outline" size="sm" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button size="sm" onClick={submit} disabled={!name.trim() || add.isPending}>
                        {add.isPending ? 'Adding' : 'Add'}
                    </Button>
                </>
            }
        >
            <div className="grid gap-4">
                <Field label="Name" htmlFor="new-name" required>
                    <Input id="new-name" value={name} maxLength={200} onChange={(e) => setName(e.target.value)} placeholder="The name of your bank" />
                </Field>
                <Field label="Start with" htmlFor="new-from">
                    <Select id="new-from" value={from} onChange={(e) => setFrom(e.target.value)}>
                        <option value="">A blank template</option>
                        {templates.map((t) => (
                            <option key={t.key} value={t.key}>
                                A copy of {t.value.name}
                            </option>
                        ))}
                    </Select>
                </Field>
            </div>
        </Dialog>
    );
}

function Editor({ item, options, scope, onDeleted }: { item: BankFileTemplateItem; options: BankFileTemplates; scope: SettingScope; onDeleted: () => void }) {
    const { query, draft, set, customised, changed, save, reset } = useInheritedSetting<BankFileTemplate>(templatePath(item.key), scope);
    const refresh = useRefreshBankFiles();
    const remove = useDeleteBankFileTemplate(scope);
    const [confirming, setConfirming] = useState(false);
    const sample = useBankFileSample(useDebouncedValue(draft, 600));

    if (query.error) return <ErrorState error={query.error} onRetry={query.refetch} />;
    if (!draft) return <LoadingState />;

    const own = scope === 'platform' ? 'Changed' : 'Your own copy';
    const setColumn = (i: number, next: BankFileColumn) => set({ columns: draft.columns.map((c, j) => (j === i ? next : c)) });
    const text = (label: string, field: 'name' | 'bank' | 'title' | 'mobile_name' | 'mobile_branch' | 'mobile_code' | 'note' | 'extension', help?: string) => (
        <Field label={label} htmlFor={`t-${field}`} help={help}>
            <Input id={`t-${field}`} value={draft[field]} onChange={(e) => set({ [field]: e.target.value })} />
        </Field>
    );

    return (
        <>
            <Card>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
                    <div className="flex items-center gap-2">
                        <h2 className="text-sm font-bold">{draft.name || 'Template'}</h2>
                        <Badge variant={customised ? 'warning' : 'outline'}>{!item.inherited ? 'Added by you' : customised ? own : 'Platform default'}</Badge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {!item.inherited ? (
                            <Button size="sm" variant="outline" onClick={() => setConfirming(true)}>
                                <Trash2 className="mr-1.5 size-4" /> Delete
                            </Button>
                        ) : (
                            customised && (
                                <Button size="sm" variant="outline" onClick={() => reset.mutate(undefined, { onSuccess: refresh })} disabled={reset.isPending}>
                                    <RotateCcw className="mr-1.5 size-4" /> {scope === 'platform' ? 'Back to built in' : 'Back to the platform default'}
                                </Button>
                            )
                        )}
                        <Button size="sm" onClick={() => save.mutate(undefined, { onSuccess: refresh })} disabled={!changed || save.isPending}>
                            {save.isPending ? 'Saving' : scope === 'platform' ? 'Save for every company' : 'Save for our company'}
                        </Button>
                    </div>
                </div>
                <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {text('Name', 'name')}
                    {text('Bank', 'bank')}
                    <Field label="Kind of file" htmlFor="t-format">
                        <Select id="t-format" value={draft.format} onChange={(e) => set(withFormat(e.target.value as BankFileTemplate['format']))}>
                            <option value="text">Text, columns split by tabs</option>
                            <option value="csv">CSV</option>
                            <option value="excel">Excel</option>
                        </Select>
                    </Field>
                    {draft.format === 'csv' && (
                        <Field label="Between columns" htmlFor="t-separator">
                            <Select id="t-separator" value={draft.separator} onChange={(e) => set({ separator: e.target.value as BankFileTemplate['separator'] })}>
                                <option value="comma">Comma</option>
                                <option value="semicolon">Semicolon</option>
                                <option value="pipe">Bar</option>
                            </Select>
                        </Field>
                    )}
                    {draft.format !== 'excel' && (
                        <>
                            {text('File ending', 'extension')}
                            <Field label="Line ends" htmlFor="t-ending">
                                <Select id="t-ending" value={draft.line_ending} onChange={(e) => set({ line_ending: e.target.value as BankFileTemplate['line_ending'] })}>
                                    <option value="crlf">Windows</option>
                                    <option value="lf">Linux and Mac</option>
                                </Select>
                            </Field>
                        </>
                    )}
                    <Field label="The file can pay" htmlFor="t-pays">
                        <Select id="t-pays" value={draft.pays} onChange={(e) => set({ pays: e.target.value as BankFileTemplate['pays'] })}>
                            <option value="both">Bank accounts and M-Pesa</option>
                            <option value="bank">Bank accounts only</option>
                            <option value="mobile">M-Pesa only</option>
                        </Select>
                    </Field>
                    {draft.pays !== 'bank' && (
                        <>
                            {text('Bank of an M-Pesa line', 'mobile_name')}
                            {text('Branch of an M-Pesa line', 'mobile_branch')}
                            {text('Code of an M-Pesa line', 'mobile_code')}
                        </>
                    )}
                    <Toggle id="t-title-row" label="Title in the first row" checked={draft.title_row} onChange={(title_row) => set({ title_row })} />
                    {draft.title_row && text('Title', 'title')}
                    <Toggle id="t-header-row" label="Row with the headings" checked={draft.header_row} onChange={(header_row) => set({ header_row })} />
                    <div className="sm:col-span-2 lg:col-span-4">{text('Note for whoever makes the file', 'note')}</div>
                </CardContent>
            </Card>

            <Card>
                <div className="flex items-center justify-between gap-3 border-b border-border p-4">
                    <h2 className="text-sm font-bold">Columns, in the order of the file</h2>
                    <Button size="sm" variant="outline" onClick={() => set({ columns: [...draft.columns, { header: '', field: 'empty' }] })}>
                        <Plus className="mr-1.5 size-4" /> Add Column
                    </Button>
                </div>
                <ol className="divide-y divide-border">
                    {draft.columns.map((c, i) => (
                        <ColumnRow
                            key={i}
                            index={i}
                            last={i === draft.columns.length - 1}
                            column={c}
                            options={options}
                            onChange={(next) => setColumn(i, next)}
                            onMove={(by) => set({ columns: moveColumn(draft.columns, i, by) })}
                            onRemove={() => set({ columns: draft.columns.filter((_, j) => j !== i) })}
                        />
                    ))}
                </ol>
            </Card>

            <Card>
                <h2 className="border-b border-border p-4 text-sm font-bold">Example with two made-up people</h2>
                <CardContent>
                    {sample.error ? (
                        <p role="alert" className="text-sm text-destructive">
                            {extractApiError(sample.error)}
                        </p>
                    ) : (
                        sample.data && <BankFileLines rows={sample.data.rows} head={headLines(draft)} />
                    )}
                </CardContent>
            </Card>

            <ConfirmDialog
                open={confirming}
                title="Delete this template?"
                description="Files made with it before are not affected."
                confirmLabel="Delete"
                destructive
                loading={remove.isPending}
                onCancel={() => setConfirming(false)}
                onConfirm={() => remove.mutate(item.key, { onSuccess: onDeleted })}
            />
        </>
    );
}

function ColumnRow({
    index,
    last,
    column,
    options,
    onChange,
    onMove,
    onRemove
}: {
    index: number;
    last: boolean;
    column: BankFileColumn;
    options: BankFileTemplates;
    onChange: (next: BankFileColumn) => void;
    onMove: (by: 1 | -1) => void;
    onRemove: () => void;
}) {
    const [open, setOpen] = useState(false);
    const can = columnOptions(column.field);
    const groups = [...new Set(options.fields.map((f) => f.group))];
    const id = `column-${index}`;
    const patch = (next: Partial<BankFileColumn>) => onChange({ ...column, ...next });
    return (
        <li className="space-y-3 p-4">
            <div className="flex flex-wrap items-end gap-3">
                <span className="w-6 pb-2 text-sm text-muted-foreground">{index + 1}</span>
                <Field label="Heading" htmlFor={`${id}-header`} className="min-w-44 flex-1">
                    <Input id={`${id}-header`} value={column.header} maxLength={200} onChange={(e) => patch({ header: e.target.value })} />
                </Field>
                <Field label="Shows" htmlFor={`${id}-field`} className="min-w-44 flex-1">
                    <Select id={`${id}-field`} value={column.field} onChange={(e) => onChange(withField(column, e.target.value))}>
                        <option value="empty">Nothing</option>
                        <option value="text">The same text on every line</option>
                        {groups.map((g) => (
                            <optgroup key={g} label={g}>
                                {options.fields
                                    .filter((f) => f.group === g)
                                    .map((f) => (
                                        <option key={f.key} value={f.key}>
                                            {f.label}
                                        </option>
                                    ))}
                            </optgroup>
                        ))}
                    </Select>
                </Field>
                {column.field === 'text' && (
                    <Field label="Text" htmlFor={`${id}-text`} className="min-w-36 flex-1">
                        <Input id={`${id}-text`} value={column.text ?? ''} maxLength={200} onChange={(e) => patch({ text: e.target.value })} />
                    </Field>
                )}
                <div className="flex gap-1">
                    <IconButton label="Move up" disabled={index === 0} onClick={() => onMove(-1)}>
                        <ArrowUp className="size-4" />
                    </IconButton>
                    <IconButton label="Move down" disabled={last} onClick={() => onMove(1)}>
                        <ArrowDown className="size-4" />
                    </IconButton>
                    {column.field !== 'empty' && (
                        <IconButton label="Format" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
                            <SlidersHorizontal className="size-4" />
                        </IconButton>
                    )}
                    <IconButton label="Remove column" onClick={onRemove}>
                        <Trash2 className="size-4 text-destructive" />
                    </IconButton>
                </div>
            </div>
            {open && column.field !== 'empty' && (
                <div className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-lg bg-muted/40 p-3 sm:ml-9">
                    <Toggle id={`${id}-required`} label="Must be filled in" checked={!!column.required} onChange={(required) => patch({ required })} />
                    {can.letters && <Toggle id={`${id}-upper`} label="Capital letters" checked={!!column.upper} onChange={(upper) => patch({ upper })} />}
                    {can.digits && <Toggle id={`${id}-digits`} label="Digits only" checked={!!column.digits_only} onChange={(digits_only) => patch({ digits_only })} />}
                    {can.amount && <Toggle id={`${id}-whole`} label="Without cents" checked={!!column.whole_amount} onChange={(whole_amount) => patch({ whole_amount })} />}
                    {can.date && (
                        <Field label="Date" htmlFor={`${id}-date`}>
                            <Select id={`${id}-date`} value={column.date ?? options.date_formats[0]} onChange={(e) => patch({ date: e.target.value })}>
                                {options.date_formats.map((f) => (
                                    <option key={f}>{f}</option>
                                ))}
                            </Select>
                        </Field>
                    )}
                    {can.phone && (
                        <Field label="Phone numbers start with" htmlFor={`${id}-phone`}>
                            <Select id={`${id}-phone`} value={column.phone ?? options.phone_formats[0]} onChange={(e) => patch({ phone: e.target.value })}>
                                {options.phone_formats.map((f) => (
                                    <option key={f}>{f}</option>
                                ))}
                            </Select>
                        </Field>
                    )}
                    {can.length && (
                        <Field label="Longest text" htmlFor={`${id}-length`}>
                            <Input
                                id={`${id}-length`}
                                type="number"
                                min={0}
                                max={200}
                                className="w-28"
                                placeholder="No limit"
                                value={column.max_length || ''}
                                onChange={(e) => patch({ max_length: Number(e.target.value) || undefined })}
                            />
                        </Field>
                    )}
                </div>
            )}
        </li>
    );
}

function Toggle({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (next: boolean) => void }) {
    return (
        <div className="flex items-center gap-2 self-end pb-2">
            <Switch id={id} checked={checked} onChange={onChange} />
            <label htmlFor={id} className="text-sm">
                {label}
            </label>
        </div>
    );
}
