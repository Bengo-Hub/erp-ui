'use client';

import { Copy, Link2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Badge, Button } from '@/components/ui/base';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form';
import { IconButton } from '@/components/ui/tooltip';
import { useCreateShare, useDocumentShares, useRevokeShare } from '@/hooks/use-doc-templates';
import { publicShareUrl, type DocumentShare, type ShareFormat, type ShareTargetType } from '@/lib/api/doc-templates';
import { formatDate } from '@/lib/utils';

const EXPIRY_OPTIONS = [
    { value: 'default', label: 'Organisation default' },
    { value: '1', label: '1 day' },
    { value: '7', label: '7 days' },
    { value: '30', label: '30 days' },
    { value: '90', label: '90 days' },
    { value: '365', label: '1 year' },
    { value: 'never', label: 'Never expires' }
];

const FORMATS: { value: ShareFormat; label: string }[] = [
    { value: 'html', label: 'Web page' },
    { value: 'pdf', label: 'PDF' },
    { value: 'docx', label: 'Word' }
];

function shareStatus(s: DocumentShare): { label: string; variant: 'success' | 'outline' | 'warning' } {
    if (s.revoked_at) return { label: 'Revoked', variant: 'outline' };
    if (!s.active) return { label: 'Expired', variant: 'warning' };
    return { label: 'Active', variant: 'success' };
}

/**
 * Share a document by link. Anyone holding the link can open it until it expires or is revoked;
 * the link is shown once, right after it is created, because only its hash is stored.
 */
export function ShareDialog({
    open,
    onClose,
    title,
    targetType,
    targetId,
    employeeId,
    params
}: {
    open: boolean;
    onClose: () => void;
    title: string;
    targetType: ShareTargetType;
    targetId: string;
    employeeId?: string;
    params?: Record<string, string>;
}) {
    const uploaded = targetType === 'employee_document';
    const [expiry, setExpiry] = useState('default');
    const [formats, setFormats] = useState<ShareFormat[]>(['html', 'pdf', 'docx']);
    const [created, setCreated] = useState<string | null>(null);

    const { data, isLoading } = useDocumentShares(targetType, targetId, open);
    const create = useCreateShare();
    const revoke = useRevokeShare(targetType, targetId);
    const shares = data?.shares ?? [];

    const toggleFormat = (f: ShareFormat) => setFormats((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]));

    const copy = async (url: string) => {
        try {
            await navigator.clipboard.writeText(url);
            toast.success('Link copied');
        } catch {
            toast.error('Copy failed; select the link and copy it');
        }
    };

    const submit = () => {
        create.mutate(
            {
                target_type: targetType,
                target_id: targetId,
                employee_id: employeeId,
                params,
                formats: uploaded ? undefined : formats,
                expires_in_days: /^\d+$/.test(expiry) ? Number(expiry) : undefined,
                no_expiry: expiry === 'never'
            },
            {
                onSuccess: (s) => {
                    if (s.path) {
                        const url = publicShareUrl(s.path);
                        setCreated(url);
                        void copy(url);
                    }
                }
            }
        );
    };

    const close = () => {
        setCreated(null);
        onClose();
    };

    return (
        <Dialog
            open={open}
            onClose={close}
            title={`Share ${title}`}
            description="Anyone with the link can open this document until the link expires or you revoke it."
            maxWidth="max-w-2xl"
            footer={
                <Button variant="outline" size="sm" onClick={close}>
                    Close
                </Button>
            }
        >
            <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Link expires">
                        <Select value={expiry} onChange={(e) => setExpiry(e.target.value)}>
                            {EXPIRY_OPTIONS.map((o) => (
                                <option key={o.value} value={o.value}>
                                    {o.label}
                                </option>
                            ))}
                        </Select>
                    </Field>
                    {!uploaded && (
                        <Field label="Formats the link allows">
                            <div className="flex flex-wrap gap-3 pt-2">
                                {FORMATS.map((f) => (
                                    <label key={f.value} className="flex items-center gap-1.5 text-sm">
                                        <input type="checkbox" checked={formats.includes(f.value)} onChange={() => toggleFormat(f.value)} />
                                        {f.label}
                                    </label>
                                ))}
                            </div>
                        </Field>
                    )}
                </div>
                <Button size="sm" onClick={submit} disabled={create.isPending || (!uploaded && formats.length === 0)}>
                    <Link2 className="mr-1.5 size-4" />
                    {create.isPending ? 'Creating…' : 'Create link'}
                </Button>

                {created && (
                    <div className="space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3">
                        <p className="text-xs font-semibold text-foreground">New link (shown once, copied to your clipboard)</p>
                        <div className="flex gap-2">
                            <Input readOnly value={created} onFocus={(e) => e.currentTarget.select()} />
                            <Button size="sm" variant="outline" onClick={() => copy(created)}>
                                <Copy className="mr-1.5 size-4" /> Copy
                            </Button>
                        </div>
                    </div>
                )}

                <div>
                    <h4 className="mb-2 text-xs font-semibold text-foreground">Links</h4>
                    {isLoading ? (
                        <p className="text-sm text-muted-foreground">Loading…</p>
                    ) : shares.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No links yet.</p>
                    ) : (
                        <ul className="divide-y divide-border rounded-lg border border-border">
                            {shares.map((s) => {
                                const st = shareStatus(s);
                                return (
                                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                                        <div className="space-y-0.5">
                                            <div className="flex items-center gap-2">
                                                <Badge variant={st.variant}>{st.label}</Badge>
                                                <span className="text-xs text-muted-foreground">Created {formatDate(s.created_at)}</span>
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                {s.expires_at ? `Expires ${formatDate(s.expires_at)}` : 'No expiry'} · Opened {s.access_count} {s.access_count === 1 ? 'time' : 'times'}
                                                {s.last_accessed_at ? `, last ${formatDate(s.last_accessed_at)}` : ''}
                                                {s.allowed_formats?.length && !uploaded ? ` · ${s.allowed_formats.join(', ').toUpperCase()}` : ''}
                                            </p>
                                        </div>
                                        {s.active && (
                                            <IconButton label="Revoke link" onClick={() => revoke.mutate(s.id)}>
                                                <Trash2 className="size-4 text-destructive" />
                                            </IconButton>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            </div>
        </Dialog>
    );
}
