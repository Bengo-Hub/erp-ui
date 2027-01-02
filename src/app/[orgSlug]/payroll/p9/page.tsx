'use client';

import { PdfPreview, useDocumentPreview } from '@bengo-hub/shared-ui-lib/documents';
import { CalendarClock, CalendarPlus, Eye, FileText, Mail, Settings, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

import { CompanyPinNotice } from '@/components/company/tax-pin-notice';
import { LastEmail } from '@/components/pay-emails/last-email';
import { SendPayEmailsDialog } from '@/components/pay-emails/send-dialog';
import { TaxCardTable } from '@/components/tax-cards/card-table';
import { MonthStrip } from '@/components/tax-cards/month-strip';
import { Badge, Button } from '@/components/ui/base';
import { CountTile } from '@/components/ui/count-tile';
import { type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { FilteredTable } from '@/components/ui/filtered-table';
import { Select } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { IconButton } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useFilters } from '@/hooks/use-filters';
import { useDepartmentOptions } from '@/hooks/use-option-hooks';
import { useCompanyZone } from '@/hooks/use-settings';
import { useTaxCards } from '@/hooks/use-tax-cards';
import { normalizeList } from '@/lib/api/drf';
import { extractApiError } from '@/lib/api/error';
import { type TaxCardList, type TaxCardRow, taxCardsApi } from '@/lib/api/tax-cards';
import { type FilterField } from '@/lib/filters';
import { formatCurrency, formatDate, todayISO } from '@/lib/format';
import { EMPLOYMENT_TYPES } from '@/lib/hrm';
import { type Addressee, lastEmailOf } from '@/lib/pay-emails';
import { allRows, type PrintColumn } from '@/lib/print-sheet';
import { CARD_STATES, type CardState, canFillIn, stateOf, taxYears } from '@/lib/tax-card';

import { MonthDialog, PersonDialog } from './_months-dialogs';

const right = { className: 'text-right whitespace-nowrap tabular-nums', headerClassName: 'text-right' };

const addresseeOf = (c: TaxCardRow): Addressee => ({ kind: 'tax_card', id: c.employee_id, name: c.employee_name, email: c.email, last_email: c.last_email ?? undefined });
const emailRow = (c: TaxCardRow) => ({ last_email: c.last_email ?? undefined, ready: c.ready, not_ready: c.not_ready });

/** What happens by itself this season, in a sentence. */
function seasonText({ send_from, filing_deadline }: TaxCardList, today: string): string {
    if (today > filing_deadline) return `The last day to file was ${formatDate(filing_deadline)}.`;
    const sends = today < send_from ? `Complete cards go out by email from ${formatDate(send_from)}.` : 'Complete cards go out by email by themselves.';
    return `${sends} Everybody files by ${formatDate(filing_deadline)} and is reminded before it.`;
}

/** Everybody's yearly tax deduction card: which months are missing, who got theirs, and who has filed. */
export default function TaxCardsPage() {
    const { orgSlug } = useParams<{ orgSlug: string }>();
    const { hasPermission } = useAppPermissions();
    const canManage = hasPermission('hrm.payroll.manage');
    const zone = useCompanyZone();
    const today = todayISO();
    const years = taxYears(Number(today.slice(0, 4)));
    const { options: departments } = useDepartmentOptions();

    // The year people file for now.
    const filters = useFilters({ year: years[1], search: '', state: '', employment_type: '', department_id: '' });
    const { year, state } = filters.values;
    const query = useTaxCards(year, filters.list);
    const list = query.data;
    const rows = normalizeList<TaxCardRow>(list).results;

    // Kept over the pages of the list, until another year is chosen.
    const [chosen, setChosen] = useState<ReadonlyMap<string, TaxCardRow>>(new Map());
    const ready = rows.filter((r) => r.ready);
    const allHere = ready.length > 0 && ready.every((r) => chosen.has(r.employee_id));
    const choose = (cards: TaxCardRow[], on: boolean) =>
        setChosen((now) => {
            const next = new Map(now);
            for (const c of cards) {
                if (on) next.set(c.employee_id, c);
                else next.delete(c.employee_id);
            }
            return next;
        });
    const [choosing, setChoosing] = useState(false);
    const chooseEverybody = async () => {
        setChoosing(true);
        try {
            choose(await allRows((p) => taxCardsApi.list(year, { ...filters.params, state: 'ready', ...p }).then((r) => normalizeList<TaxCardRow>(r))), true);
        } catch (e) {
            toast.error(extractApiError(e, 'The cards could not be loaded'));
        } finally {
            setChoosing(false);
        }
    };

    const [open, setOpen] = useState<{ what: 'send' | 'later' | 'month' } | { what: 'person'; card?: TaxCardRow } | { what: 'card'; card: TaxCardRow } | null>(null);
    const close = () => setOpen(null);
    const { openPreview, previewProps } = useDocumentPreview({ onError: (m) => toast.error(m) });
    const openPdf = (c: TaxCardRow) => openPreview(() => taxCardsApi.pdf(c.employee_id, year).then((r) => r.blob), { fileName: `p9-${year}-${c.employee_name.toLowerCase().replace(/\s+/g, '-')}.pdf`, title: `P9 for ${year}, ${c.employee_name}` });

    const fields: FilterField[] = [
        { kind: 'search', key: 'search', label: 'Search name or staff number' },
        { kind: 'choice', key: 'state', label: 'Card', options: CARD_STATES },
        { kind: 'choice', key: 'employment_type', label: 'Employment type', options: EMPLOYMENT_TYPES.filter((t) => t.value !== 'consultant') },
        { kind: 'choice', key: 'department_id', label: 'Department', options: departments }
    ];

    const columns: Column<TaxCardRow>[] = [
        ...(canManage
            ? [
                  {
                      header: <input type="checkbox" className="size-4 accent-primary" aria-label="Choose every complete card on this page" disabled={!ready.length} checked={allHere} onChange={() => choose(ready, !allHere)} />,
                      headerClassName: 'w-10',
                      cell: (c: TaxCardRow) => (
                          <input
                              type="checkbox"
                              className="size-4 accent-primary"
                              aria-label={c.ready ? `Choose the card of ${c.employee_name}` : `The card of ${c.employee_name} is not complete`}
                              disabled={!c.ready}
                              checked={c.ready && chosen.has(c.employee_id)}
                              onChange={(e) => choose([c], e.target.checked)}
                          />
                      )
                  }
              ]
            : []),
        {
            header: 'Person',
            cell: (c) => (
                <>
                    <span className="font-medium">{c.employee_name}</span>
                    <span className="block text-xs text-muted-foreground">{c.employee_number}</span>
                </>
            )
        },
        { header: 'Months', cell: (c) => <MonthStrip months={c.months} /> },
        {
            header: 'Card',
            cell: (c) => (
                <>
                    <Badge variant={stateOf(c).variant} className="whitespace-nowrap">
                        {stateOf(c).label}
                    </Badge>
                    {c.not_ready && <span className="mt-1 block max-w-56 text-xs text-muted-foreground">{c.not_ready}</span>}
                    {!!c.checks?.length && <span className="mt-1 block text-xs font-medium text-amber-700 dark:text-amber-400">{c.checks.length === 1 ? 'One thing to check' : `${c.checks.length} things to check`}</span>}
                </>
            )
        },
        { header: 'Pay', ...right, cell: (c) => formatCurrency(c.total.gross) },
        { header: 'PAYE', ...right, cell: (c) => formatCurrency(c.total.paye) },
        {
            header: 'Last email',
            cell: (c) =>
                c.email || c.last_email ? (
                    <LastEmail row={emailRow(c)} zone={zone} />
                ) : (
                    <Link href={`/${orgSlug}/hrm/employees/${c.employee_id}`} className="text-sm font-medium text-destructive hover:underline">
                        No address
                    </Link>
                )
        },
        { header: 'Filed', cell: (c) => (c.filed_at ? formatDate(c.filed_at) : '') },
        {
            header: '',
            className: 'text-right',
            cell: (c) => (
                <div className="flex justify-end gap-1">
                    {canManage && c.months.some((m) => m.source !== '' && canFillIn(m.source)) && (
                        <IconButton label="Fill in months" aria-label={`Fill in months of ${c.employee_name}`} side="left" onClick={() => setOpen({ what: 'person', card: c })}>
                            <CalendarPlus className="size-4" />
                        </IconButton>
                    )}
                    <IconButton label="See the figures" aria-label={`See the figures of ${c.employee_name}`} side="left" onClick={() => setOpen({ what: 'card', card: c })}>
                        <Eye className="size-4" />
                    </IconButton>
                    <IconButton label="Open the P9" aria-label={`Open the P9 of ${c.employee_name}`} side="left" onClick={() => openPdf(c)}>
                        <FileText className="size-4" />
                    </IconButton>
                </div>
            )
        }
    ];

    const print: PrintColumn<TaxCardRow>[] = [
        { header: 'Name', text: (c) => c.employee_name, width: 1.5 },
        { header: 'Number', text: (c) => c.employee_number },
        { header: 'KRA PIN', text: (c) => c.kra_pin },
        { header: 'Card', text: (c) => c.not_ready || stateOf(c).label, width: 1.5 },
        { header: 'Pay', text: (c) => c.total.gross, number: true },
        { header: 'Taxable pay', text: (c) => c.total.chargeable, number: true },
        { header: 'PAYE', text: (c) => c.total.paye, number: true },
        { header: 'Last email', text: (c) => lastEmailOf(emailRow(c), zone).label },
        { header: 'Filed', text: (c) => (c.filed_at ? formatDate(c.filed_at) : '') }
    ];

    const filter = (value: CardState) => filters.set({ state: state === value ? '' : value });
    const people = [...chosen.values()];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="P9 Cards"
                subtitle={list ? seasonText(list, today) : 'The yearly tax deduction card everybody needs to file a tax return.'}
                actions={
                    <>
                        <Select
                            aria-label="Year"
                            className="w-28"
                            value={year}
                            onChange={(e) => {
                                setChosen(new Map());
                                filters.set({ year: e.target.value });
                            }}
                        >
                            {(years.includes(year) ? years : [...years, year]).map((y) => (
                                <option key={y} value={y}>
                                    {y}
                                </option>
                            ))}
                        </Select>
                        {canManage && (
                            <Link href={`/${orgSlug}/settings/payroll/pay-emails#tax-cards`} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
                                <Settings className="size-4" aria-hidden /> Settings
                            </Link>
                        )}
                    </>
                }
            />

            <CompanyPinNotice />

            <div role="group" aria-label={`Cards of ${year}`} className="flex flex-wrap gap-2">
                {CARD_STATES.filter(({ value }) => value !== 'employer' || !!list?.counts.employer || state === value).map(({ value, label }) => (
                    <CountTile key={value} label={label} count={list?.counts[value]} on={state === value} onClick={() => filter(value)} />
                ))}
            </div>

            {canManage && !!list?.counts.missing && (
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
                    <p className="min-w-60 flex-1 text-foreground">
                        {list.counts.missing === 1 ? 'One card misses' : `${list.counts.missing} cards miss`} months the payroll has no payslips for. Fill in what was paid then, or mark the month as not paid. Somebody who started during the year only needs a start date on their staff record.
                    </p>
                    <Button size="sm" onClick={() => setOpen({ what: 'month' })}>
                        <CalendarPlus className="mr-1.5 size-4" aria-hidden /> Fill in a month for everybody
                    </Button>
                </div>
            )}

            <FilteredTable
                filters={filters}
                fields={fields}
                noun="card"
                query={query}
                print={{ title: `P9 cards of ${year}`, columns: print, load: (params) => taxCardsApi.list(year, params) }}
                actions={
                    canManage && (
                        <Button size="sm" variant="outline" onClick={() => setOpen({ what: 'person' })}>
                            <UserPlus className="mr-1.5 size-4" aria-hidden /> Add a person
                        </Button>
                    )
                }
                columns={columns}
                rowKey={(c) => c.employee_id}
                ariaLabel={`P9 cards of ${year}`}
                emptyTitle={`Nobody was paid in ${year}`}
                emptyDescription="A card shows here once somebody has an approved payslip in the year, or once you add a person with the months paid before."
            />

            {people.length > 0 && (
                <div role="region" aria-label="Chosen cards" className="sticky bottom-3 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 shadow-lg">
                    <p aria-live="polite" className="mr-auto text-sm font-medium text-foreground">
                        {people.length === 1 ? 'One card' : `${people.length} cards`} chosen
                        {people.length < (list?.counts.ready ?? 0) && (
                            <Button size="sm" variant="ghost" disabled={choosing} onClick={() => void chooseEverybody()}>
                                {choosing ? 'Loading' : 'Choose every complete card'}
                            </Button>
                        )}
                    </p>
                    <Button size="sm" onClick={() => setOpen({ what: 'send' })}>
                        <Mail className="mr-1.5 size-4" aria-hidden /> Send now
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setOpen({ what: 'later' })}>
                        <CalendarClock className="mr-1.5 size-4" aria-hidden /> Schedule
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setChosen(new Map())}>
                        Clear
                    </Button>
                </div>
            )}

            {(open?.what === 'send' || open?.what === 'later') && (
                <SendPayEmailsDialog
                    chosen={people.map(addresseeOf)}
                    later={open.what === 'later'}
                    sender={(order) => taxCardsApi.send(Number(year), order)}
                    onClose={(sent) => {
                        close();
                        if (sent) setChosen(new Map());
                    }}
                />
            )}
            {open?.what === 'month' && <MonthDialog year={year} params={filters.params} onClose={close} />}
            {open?.what === 'person' && <PersonDialog key={open.card?.employee_id ?? 'new'} year={year} card={open.card} onClose={close} />}
            {open?.what === 'card' && (
                <Dialog
                    open
                    onClose={close}
                    maxWidth="max-w-4xl"
                    title={`P9 for ${year}, ${open.card.employee_name}`}
                    description={open.card.kra_pin ? `KRA PIN ${open.card.kra_pin}` : 'No KRA PIN on record'}
                    footer={
                        <Button size="sm" onClick={() => openPdf(open.card)}>
                            <FileText className="mr-1.5 size-4" aria-hidden /> Open the P9
                        </Button>
                    }
                >
                    <div className="space-y-3">
                        {!!open.card.checks?.length && (
                            <ul className="list-disc space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/10 py-3 pl-8 pr-4 text-sm">
                                {open.card.checks.map((check) => (
                                    <li key={check}>{check}</li>
                                ))}
                            </ul>
                        )}
                        <TaxCardTable card={open.card} />
                    </div>
                </Dialog>
            )}
            <PdfPreview {...previewProps} />
        </div>
    );
}
