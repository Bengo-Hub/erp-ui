'use client';

import { Download, Eye, FileText, Pencil, RotateCcw, Share2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { PermissionGate } from '@/components/auth/permission-gate';
import { ShareDialog } from '@/components/documents/share-dialog';
import { Badge, Button, Card } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/form';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { LoadingState } from '@/components/ui/states';
import { IconButton } from '@/components/ui/tooltip';
import { useDocumentTemplates, useOfficerPay, useResetDocumentTemplate, useResetOfficerPay, useResetSharingSettings, useSaveDocumentTemplate, useSaveOfficerPay, useSaveSharingSettings, useSharingSettings } from '@/hooks/use-doc-templates';
import { docTemplatesApi, type DocumentTemplate, type OfficerPay, type SettingScope } from '@/lib/api/doc-templates';
import { extractApiError } from '@/lib/api/error';
import { downloadBlob } from '@/lib/download';
import { formatDate } from '@/lib/utils';

const PLACEHOLDER_HELP: Record<string, string> = {
    company_name: 'Company name from the organisation profile',
    company_address: 'Company address',
    employee_name: 'Employee or officer full name',
    role_title: 'Job title or role',
    role_duties: 'Duties of a recognised officer title (CEO, COO, CTO, CFO, Chairperson)',
    remuneration_clause: 'Pay clause built from the employment type and the officer pay policy',
    governance_clauses: 'Governance and conflicts sections for directors and shareholders',
    start_date: 'Day the employment started (certificate of service)',
    last_day: 'Last working day (certificate of service)',
    place_of_work: 'Branch or office the person worked at (certificate of service)',
    date: "Today's date"
};

/** Source badge: platform default, saved platform template, or this organisation's own copy. */
function SourceBadge({ customised, platform }: { customised: boolean; platform: boolean }) {
    if (customised) return <Badge variant="warning">{platform ? 'Platform template' : 'Customised'}</Badge>;
    return <Badge variant="outline">Platform default</Badge>;
}

/* ---------------- Officer pay policy ---------------- */

function OfficerPaySection({ scope, canEdit }: { scope: SettingScope; canEdit: boolean }) {
    const { data, isLoading } = useOfficerPay(scope);
    const save = useSaveOfficerPay(scope);
    const reset = useResetOfficerPay(scope);
    const [draft, setDraft] = useState<OfficerPay | null>(null);
    const [loadedFrom, setLoadedFrom] = useState<typeof data>(undefined);
    if (data && data !== loadedFrom) {
        setLoadedFrom(data);
        setDraft(data.value);
    }
    if (isLoading || !draft || !data) return <LoadingState />;

    const set = <K extends keyof OfficerPay>(k: K, v: OfficerPay[K]) => setDraft({ ...draft, [k]: v });
    const noneOn = !draft.salary_enabled && !draft.dividends_enabled && !draft.bonuses_enabled;
    const fieldBadge = (k: keyof OfficerPay) =>
        data.sources[k] === 'tenant' ? (
            <Badge variant="warning" className="ml-2">
                {scope === 'platform' ? 'Changed' : 'Customised'}
            </Badge>
        ) : (
            <Badge variant="outline" className="ml-2">
                Platform default
            </Badge>
        );
    const toggle = (k: 'salary_enabled' | 'dividends_enabled' | 'bonuses_enabled', label: string, help: string) => (
        <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-3">
            <div>
                <p className="text-sm font-medium text-foreground">
                    {label}
                    {fieldBadge(k)}
                </p>
                <p className="text-xs text-muted-foreground">{help}</p>
            </div>
            <Switch checked={draft[k]} onChange={(v) => set(k, v)} disabled={!canEdit} />
        </div>
    );

    return (
        <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
                <div>
                    <h3 className="text-sm font-bold text-foreground">Director and shareholder pay</h3>
                    <p className="text-xs text-muted-foreground">Shapes the remuneration clause of director and shareholder contracts. Switch each component on or off as the company can afford it.</p>
                </div>
                <SourceBadge customised={data.customised} platform={scope === 'platform'} />
            </div>
            <div className="space-y-3 p-4">
                {toggle('salary_enabled', 'Salary', 'A monthly salary under PAYE, for officers with an executive role.')}
                {toggle('dividends_enabled', 'Dividends', 'Paid from distributable profits after all expenses, taxes and the reserve below.')}
                {toggle('bonuses_enabled', 'Bonuses', 'Awarded by Board resolution where the finances allow; no carry-over entitlement.')}
                {noneOn && <p className="text-xs text-destructive">Switch on at least one of salary, dividends or bonuses.</p>}
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={<>Dividend timing{fieldBadge('dividend_timing')}</>}>
                        <Select value={draft.dividend_timing} onChange={(e) => set('dividend_timing', e.target.value as OfficerPay['dividend_timing'])} disabled={!canEdit}>
                            <option value="financial_year_end">At financial year end</option>
                            <option value="interim_and_final">Interim (half year) and final</option>
                        </Select>
                    </Field>
                    <Field label={<>Reserve before dividends (months of fixed costs){fieldBadge('reserve_months')}</>}>
                        <Input type="number" min={0} max={36} value={draft.reserve_months} onChange={(e) => set('reserve_months', Math.max(0, Math.min(36, Number(e.target.value) || 0)))} disabled={!canEdit} />
                    </Field>
                </div>
                <Field label={<>Salary note{fieldBadge('salary_note')}</>} help="Optional sentence added to the salary paragraph.">
                    <Textarea rows={2} value={draft.salary_note ?? ''} onChange={(e) => set('salary_note', e.target.value)} disabled={!canEdit} />
                </Field>
                {canEdit && (
                    <div className="flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => save.mutate(draft)} disabled={save.isPending || noneOn}>
                            {save.isPending ? 'Saving…' : 'Save pay policy'}
                        </Button>
                        {data.customised && (
                            <Button size="sm" variant="outline" onClick={() => reset.mutate()} disabled={reset.isPending}>
                                <RotateCcw className="mr-1.5 size-4" /> {scope === 'platform' ? 'Reset to built-in' : 'Reset to platform default'}
                            </Button>
                        )}
                    </div>
                )}
            </div>
        </Card>
    );
}

/* ---------------- Share-link default ---------------- */

function SharingSection({ scope, canEdit }: { scope: SettingScope; canEdit: boolean }) {
    const { data } = useSharingSettings(scope);
    const save = useSaveSharingSettings(scope);
    const reset = useResetSharingSettings(scope);
    const [days, setDays] = useState<string | null>(null);
    if (!data) return null;
    const value = days ?? String(data.value.default_expiry_days);
    return (
        <Card>
            <div className="flex flex-wrap items-end justify-between gap-3 p-4">
                <Field label="Share links expire after (days)" help="0 means links never expire unless an expiry is chosen.">
                    <Input type="number" min={0} max={3650} value={value} onChange={(e) => setDays(e.target.value)} disabled={!canEdit} className="w-40" />
                </Field>
                <div className="flex items-center gap-2">
                    <SourceBadge customised={data.customised} platform={scope === 'platform'} />
                    {canEdit && (
                        <>
                            <Button size="sm" onClick={() => save.mutate({ default_expiry_days: Number(value) || 0 }, { onSuccess: () => setDays(null) })} disabled={save.isPending}>
                                Save
                            </Button>
                            {data.customised && (
                                <Button size="sm" variant="outline" onClick={() => reset.mutate(undefined, { onSuccess: () => setDays(null) })}>
                                    <RotateCcw className="mr-1.5 size-4" /> Reset
                                </Button>
                            )}
                        </>
                    )}
                </div>
            </div>
        </Card>
    );
}

/* ---------------- Templates ---------------- */

function TemplatesSection({ scope, canEdit }: { scope: SettingScope; canEdit: boolean }) {
    const { data, isLoading, error, refetch } = useDocumentTemplates(scope);
    const save = useSaveDocumentTemplate(scope);
    const reset = useResetDocumentTemplate(scope);
    const [editing, setEditing] = useState<DocumentTemplate | null>(null);
    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');
    const [resetKey, setResetKey] = useState<string | null>(null);
    const [preview, setPreview] = useState<{ title: string; html: string } | null>(null);
    const [sharing, setSharing] = useState<DocumentTemplate | null>(null);
    const templates = data?.templates ?? [];
    const placeholders = data?.placeholders ?? Object.keys(PLACEHOLDER_HELP);

    const open = (t: DocumentTemplate) => {
        setEditing(t);
        setTitle(t.title);
        setBody(t.body_html);
    };

    const showPreview = async (t: DocumentTemplate) => {
        try {
            const p = await docTemplatesApi.previewTemplate(t.key);
            setPreview({ title: p.title, html: p.html });
        } catch (e) {
            toast.error(extractApiError(e, 'Failed to render the preview'));
        }
    };

    const download = async (t: DocumentTemplate, format: 'pdf' | 'docx') => {
        try {
            const { blob, fileName } = await docTemplatesApi.downloadTemplate(t.key, format);
            downloadBlob(blob, fileName);
        } catch (e) {
            toast.error(extractApiError(e, 'Failed to download the document'));
        }
    };

    const columns: Column<DocumentTemplate>[] = [
        {
            header: 'Template',
            cell: (t) => (
                <div className="flex items-center gap-2">
                    <FileText className="size-4 text-muted-foreground" />
                    <span className="font-medium text-foreground">{t.title}</span>
                </div>
            )
        },
        { header: 'Source', cell: (t) => <SourceBadge customised={t.customised} platform={scope === 'platform'} /> },
        { header: 'Updated', cell: (t) => (t.updated_at ? `${formatDate(t.updated_at)}${t.updated_by ? ` by ${t.updated_by}` : ''}` : 'Not changed') },
        {
            header: '',
            headerClassName: 'text-right',
            className: 'text-right',
            cell: (t) => (
                <div className="flex justify-end gap-1">
                    <IconButton label="Preview" onClick={() => showPreview(t)}>
                        <Eye className="size-4" />
                    </IconButton>
                    <IconButton label="Download PDF" onClick={() => download(t, 'pdf')}>
                        <Download className="size-4" />
                    </IconButton>
                    <IconButton label="Download Word" onClick={() => download(t, 'docx')}>
                        <FileText className="size-4" />
                    </IconButton>
                    {scope === 'tenant' && (
                        <PermissionGate permission="business.manage">
                            <IconButton label="Share" onClick={() => setSharing(t)}>
                                <Share2 className="size-4" />
                            </IconButton>
                        </PermissionGate>
                    )}
                    {canEdit && (
                        <IconButton label={t.customised ? 'Edit' : 'Customise'} onClick={() => open(t)}>
                            <Pencil className="size-4" />
                        </IconButton>
                    )}
                    {canEdit && t.customised && (
                        <IconButton label="Reset to platform default" onClick={() => setResetKey(t.key)}>
                            <RotateCcw className="size-4" />
                        </IconButton>
                    )}
                </div>
            )
        }
    ];

    return (
        <Card>
            <div className="border-b border-border p-4">
                <h3 className="text-sm font-bold text-foreground">Contract and legal templates</h3>
                <p className="text-xs text-muted-foreground">
                    {scope === 'platform'
                        ? 'Platform templates every organisation inherits until it customises its own copy.'
                        : "Every organisation starts from the platform templates. Customise makes your own copy; Reset returns to the platform default. An employee's saved contract terms still take precedence."}
                </p>
            </div>
            <DataTable columns={columns} rows={templates} rowKey={(t) => t.key} isLoading={isLoading} error={error} onRetry={refetch} emptyTitle="No templates" />

            <Dialog
                open={editing != null}
                onClose={() => setEditing(null)}
                title={editing?.customised ? `Edit ${editing?.title}` : `Customise ${editing?.title ?? ''}`}
                description={scope === 'platform' ? 'Saving changes the template for every organisation that has not customised it.' : "Saving stores your organisation's own copy of this template."}
                maxWidth="max-w-4xl"
                footer={
                    <>
                        <Button variant="outline" size="sm" onClick={() => setEditing(null)} disabled={save.isPending}>
                            Cancel
                        </Button>
                        <Button size="sm" disabled={save.isPending || !body.trim()} onClick={() => editing && save.mutate({ key: editing.key, title, body_html: body }, { onSuccess: () => setEditing(null) })}>
                            {save.isPending ? 'Saving…' : 'Save template'}
                        </Button>
                    </>
                }
            >
                <div className="space-y-4">
                    <Field label="Title" required>
                        <Input value={title} onChange={(e) => setTitle(e.target.value)} />
                    </Field>
                    <RichTextEditor value={body} onChange={setBody} placeholder="Template body…" />
                    <div className="rounded-lg border border-border bg-muted/30 p-3">
                        <p className="mb-2 text-xs font-semibold text-foreground">Placeholders (filled in when a document is rendered)</p>
                        <ul className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                            {placeholders.map((p) => (
                                <li key={p}>
                                    <code className="rounded bg-muted px-1 text-foreground">{`{{${p}}}`}</code> {PLACEHOLDER_HELP[p] ?? ''}
                                </li>
                            ))}
                        </ul>
                        <p className="mt-2 text-xs text-muted-foreground">An unknown placeholder stays visible in the document so it can be spotted and fixed.</p>
                    </div>
                </div>
            </Dialog>

            <Dialog open={preview != null} onClose={() => setPreview(null)} title={preview?.title} maxWidth="max-w-3xl">
                <div className="prose-editor max-h-[65vh] overflow-y-auto text-sm" dangerouslySetInnerHTML={{ __html: preview?.html ?? '' }} />
            </Dialog>

            <ConfirmDialog
                open={resetKey != null}
                title="Reset this template?"
                description="Your organisation's copy is deleted and the platform default applies again."
                confirmLabel="Reset"
                onCancel={() => setResetKey(null)}
                onConfirm={() => {
                    if (resetKey) reset.mutate(resetKey);
                    setResetKey(null);
                }}
            />

            {sharing && <ShareDialog open onClose={() => setSharing(null)} title={sharing.title} targetType="document_template" targetId={sharing.key} />}
        </Card>
    );
}

/**
 * Inherited document settings: officer pay policy, share-link default and contract/legal
 * templates. scope "tenant" customises for the organisation; "platform" edits the defaults every
 * organisation inherits (platform owners).
 */
export function DocumentSettingsManager({ scope, canEdit }: { scope: SettingScope; canEdit: boolean }) {
    return (
        <div className="space-y-6">
            <OfficerPaySection scope={scope} canEdit={canEdit} />
            <SharingSection scope={scope} canEdit={canEdit} />
            <TemplatesSection scope={scope} canEdit={canEdit} />
        </div>
    );
}
