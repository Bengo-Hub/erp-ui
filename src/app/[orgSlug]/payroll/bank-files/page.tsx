'use client';

import { AlertTriangle, Download, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { PermissionGate } from '@/components/auth/permission-gate';
import { OutletFilter } from '@/components/outlet/outlet-filter';
import { BankFileLines } from '@/components/payroll/bank-file-lines';
import { BankFileTemplatesEditor } from '@/components/payroll/bank-file-templates';
import { PayingAccountFields } from '@/components/payroll/paying-account';
import { Button, Card, CardContent } from '@/components/ui/base';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Field, Input, Select, Switch } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Tabs } from '@/components/ui/tabs';
import { useBankFilePreview, useBankFileTemplates, useDownloadBankFile, usePayingAccounts } from '@/hooks/use-bank-files';
import { useDepartmentOptions } from '@/hooks/use-option-hooks';
import { type BankFileLeftOut, type BankFilePayer, type BankFileRequest, type BankFileSource } from '@/lib/api/bank-files';
import { BANK_FILE_SOURCES, fixFor, formatName, headLines, isBankFileSource, showsField, startPayer } from '@/lib/bank-files';
import { formatDateTime, todayISO } from '@/lib/format';
import { EMPLOYMENT_TYPES } from '@/lib/hrm';
import { formatMoney } from '@/lib/utils';
import { useOutletFilterStore } from '@/store/outlet-filter';

const TABS = [
    { key: 'file', label: 'Make a File' },
    { key: 'templates', label: 'Templates' }
];

export default function BankFilesPage() {
    const [tab, setTab] = useState('file');
    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PermissionGate permission="hrm.payroll.manage" fallback={<EmptyState title="Bank payment files" description="You need the right to manage payroll to make these files." />}>
                <PageHeader title="Bank payment files" subtitle="Make the file your bank pays from, then upload it on the bank's website." actions={tab === 'file' && <OutletFilter />} />
                <Tabs tabs={TABS} active={tab} onChange={setTab} />
                {/* Stays in place while a template is edited, so the choices are still there afterwards. */}
                <div className={tab === 'file' ? 'space-y-4' : 'hidden'}>
                    <MakeFile />
                </div>
                {tab === 'templates' && <BankFileTemplatesEditor scope="tenant" />}
            </PermissionGate>
        </div>
    );
}

/** `?source=casual&month=2026-12` opens the page with that choice. */
function MakeFile() {
    const orgSlug = useParams()?.orgSlug as string;
    const address = useSearchParams();
    const templates = useBankFileTemplates();
    const accounts = usePayingAccounts();
    const departments = useDepartmentOptions();
    const outlet = useOutletFilterStore((s) => s.selectedOutlet);

    const [source, setSource] = useState<BankFileSource>(() => {
        const asked = address.get('source');
        return isBankFileSource(asked) ? asked : 'payroll';
    });
    const [month, setMonth] = useState(() => {
        const asked = address.get('month') ?? '';
        return /^\d{4}-\d{2}$/.test(asked) ? asked : todayISO().slice(0, 7);
    });
    const [pickedTemplate, setTemplate] = useState<string | null>(null);
    const [kind, setKind] = useState<BankFileRequest['kind']>('');
    const [department, setDepartment] = useState('');
    const [employment, setEmployment] = useState('');
    const [date, setDate] = useState(todayISO);
    const [pickedPayer, setPayer] = useState<BankFilePayer | null>(null);
    const [pickedMerge, setMerge] = useState<boolean | null>(null);
    const [again, setAgain] = useState(false);

    const list = templates.data?.templates ?? [];
    const saved = accounts.data?.saved ?? {};
    const template = list.find((t) => t.key === pickedTemplate) ?? list.find((t) => t.key in saved) ?? list[0];
    const payer = pickedPayer ?? startPayer(accounts.data?.accounts ?? [], template && saved[template.key]);
    // Somebody who worked ten days gets one payment, not ten.
    const merge = pickedMerge ?? source === 'casual';

    const request: BankFileRequest | null =
        template && !accounts.isLoading
            ? { source, month, template: template.key, kind, payer, date: showsField(template.value, 'payment_date') ? date : undefined, merge, again }
            : null;
    const people = { outlet_id: outlet?.id, department_id: department, employment_type: employment };
    const preview = useBankFilePreview(request, people);
    const download = useDownloadBankFile();

    if (templates.error) return <ErrorState error={templates.error} onRetry={templates.refetch} />;
    if (!template || accounts.isLoading) return <LoadingState />;

    const data = preview.data;
    const left = data?.left_out ?? [];
    const waiting = preview.isFetching || preview.isPlaceholderData;
    const ready = !!data && !!request && !waiting && !preview.error && data.payments > 0 && data.payer_blanks.length === 0;
    const inEarlierFile = again || left.some((l) => l.code === 'downloaded');
    const choose = (next: () => void) => {
        next();
        setAgain(false);
        download.reset();
    };

    const columns: Column<BankFileLeftOut>[] = [
        {
            header: 'Name',
            cell: (l) => (
                <>
                    <span className="font-medium">{l.name}</span>
                    {l.staff_number && <span className="ml-2 text-xs text-muted-foreground">{l.staff_number}</span>}
                </>
            )
        },
        { header: 'Amount', className: 'text-right tabular-nums', headerClassName: 'text-right', cell: (l) => formatMoney(l.amount, l.currency) },
        { header: 'Why', cell: (l) => (l.at ? `${l.text}, ${formatDateTime(l.at)}` : l.text) },
        {
            header: '',
            className: 'text-right',
            cell: (l) => {
                const fix = fixFor(orgSlug, source, month, l);
                return fix ? (
                    <Link href={fix.href} className="text-sm font-medium text-primary hover:underline">
                        {fix.label}
                    </Link>
                ) : null;
            }
        }
    ];

    return (
        <>
            <Card>
                <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Field label="What to pay" htmlFor="source">
                        <Select id="source" value={source} onChange={(e) => choose(() => setSource(e.target.value as BankFileSource))}>
                            {BANK_FILE_SOURCES.map((s) => (
                                <option key={s.value} value={s.value}>
                                    {s.label}
                                </option>
                            ))}
                        </Select>
                    </Field>
                    <Field label="Month" htmlFor="month">
                        <Input id="month" type="month" value={month} onChange={(e) => e.target.value && choose(() => setMonth(e.target.value))} />
                    </Field>
                    <Field label="File for" htmlFor="template" help={template.value.note || undefined}>
                        <Select
                            id="template"
                            value={template.key}
                            onChange={(e) =>
                                choose(() => {
                                    setTemplate(e.target.value);
                                    setPayer(null);
                                })
                            }
                        >
                            {list.map((t) => (
                                <option key={t.key} value={t.key}>
                                    {t.value.name}
                                </option>
                            ))}
                        </Select>
                    </Field>
                    <Field label="Paid to" htmlFor="kind">
                        <Select id="kind" value={kind} onChange={(e) => choose(() => setKind(e.target.value as BankFileRequest['kind']))}>
                            <option value="">Bank accounts and M-Pesa</option>
                            <option value="bank">Bank accounts only</option>
                            <option value="mobile">M-Pesa only</option>
                        </Select>
                    </Field>
                    <PayingAccountFields key={template.key} accounts={accounts.data?.accounts ?? []} payer={payer} onChange={setPayer} />
                    <Field label="Department" htmlFor="department">
                        <Select id="department" value={department} onChange={(e) => choose(() => setDepartment(e.target.value))}>
                            <option value="">All departments</option>
                            {departments.options.map((o) => (
                                <option key={o.value} value={o.value}>
                                    {o.label}
                                </option>
                            ))}
                        </Select>
                    </Field>
                    {source === 'payroll' && (
                        <Field label="Employment type" htmlFor="employment">
                            <Select id="employment" value={employment} onChange={(e) => choose(() => setEmployment(e.target.value))}>
                                <option value="">Everybody</option>
                                {EMPLOYMENT_TYPES.map((t) => (
                                    <option key={t.value} value={t.value}>
                                        {t.label}
                                    </option>
                                ))}
                            </Select>
                        </Field>
                    )}
                    {showsField(template.value, 'payment_date') && (
                        <Field label="Payment date" htmlFor="date">
                            <Input id="date" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
                        </Field>
                    )}
                    {source !== 'payroll' && (
                        <div className="flex items-center gap-2 self-end pb-2">
                            <Switch id="merge" checked={merge} onChange={setMerge} />
                            <label htmlFor="merge" className="text-sm">
                                One payment per person
                            </label>
                        </div>
                    )}
                </CardContent>
            </Card>

            {accounts.error && <Notice>Your bank accounts could not be read from Treasury. Type the account to pay from.</Notice>}

            {download.isSuccess && (
                <p role="status" className="rounded-md border border-green-500/40 bg-green-500/10 px-3 py-2 text-sm text-green-700 dark:text-green-400">
                    The file is in your downloads. Upload it on your bank&apos;s website. Nobody is marked as paid yet, and the next file leaves these payments out.
                </p>
            )}

            {preview.error ? (
                <ErrorState error={preview.error} onRetry={preview.refetch} />
            ) : !data ? (
                <LoadingState />
            ) : (
                <>
                    <Card>
                        <CardContent className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex flex-wrap gap-x-8 gap-y-2">
                                    <Figure label="In the file" value={`${data.payments} ${data.payments === 1 ? 'payment' : 'payments'}`} />
                                    <Figure label="Total of the file" value={formatMoney(data.file_total, data.currency)} />
                                    {left.length > 0 && <Figure label={`Left out: ${left.length}`} value={formatMoney(data.left_total, data.currency)} />}
                                    <Figure label="All together" value={formatMoney(data.due_total, data.currency)} />
                                </div>
                                <Button onClick={() => request && download.mutate({ request, people, total: data.total })} disabled={!ready || download.isPending}>
                                    {download.isPending || waiting ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Download className="mr-2 size-4" />}
                                    {formatName(template.value)}
                                </Button>
                            </div>
                            {data.payer_blanks.length > 0 && data.payments > 0 && <Notice>Fill in the account to pay from first: {data.payer_blanks.join(', ')}.</Notice>}
                            {data.warnings.map((w) => (
                                <Notice key={w}>{w}</Notice>
                            ))}
                            {inEarlierFile && (
                                <div className="flex items-center gap-2">
                                    <Switch id="again" checked={again} onChange={setAgain} />
                                    <label htmlFor="again" className="text-sm">
                                        Also put in payments that were in an earlier file
                                    </label>
                                </div>
                            )}
                            {data.payments > 0 ? (
                                <>
                                    <BankFileLines rows={data.rows} head={headLines(template.value)} />
                                    {data.payments > data.rows.length - headLines(template.value) && <p className="text-xs text-muted-foreground">These are the first lines. The file has all {data.payments} payments.</p>}
                                </>
                            ) : (
                                <EmptyState title="Nobody to pay" description={left.length ? 'Everybody is left out. The list below says why.' : 'There are no payments for this choice.'} />
                            )}
                        </CardContent>
                    </Card>

                    {left.length > 0 && (
                        <Card>
                            <h2 className="border-b border-border p-4 text-sm font-bold">Not in the file</h2>
                            <DataTable columns={columns} rows={left} rowKey={(l) => `${left.indexOf(l)}`} ariaLabel="Not in the file" />
                        </Card>
                    )}
                </>
            )}
        </>
    );
}

function Figure({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-lg font-bold tabular-nums">{value}</p>
        </div>
    );
}

function Notice({ children }: { children: React.ReactNode }) {
    return (
        <p role="alert" className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>{children}</span>
        </p>
    );
}
