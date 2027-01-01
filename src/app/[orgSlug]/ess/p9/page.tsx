'use client';

import { PdfPreview, useDocumentPreview } from '@bengo-hub/shared-ui-lib/documents';
import { CheckCircle2, ExternalLink, FileText } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { TaxCardTable } from '@/components/tax-cards/card-table';
import { Button, Card } from '@/components/ui/base';
import { Select } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useMarkTaxReturnFiled, useMyTaxCard } from '@/hooks/use-tax-cards';
import { taxCardsApi, type TaxCard } from '@/lib/api/tax-cards';
import { formatDate, todayISO } from '@/lib/format';
import { ITAX_URL } from '@/lib/tax-card';

/** What to do with the card, in the order people do it. */
function Filing({ card, deadline, onOpen }: { card: TaxCard; deadline: string; onOpen: () => void }) {
    const mark = useMarkTaxReturnFiled();
    const late = todayISO() > deadline;
    if (card.filed_at) {
        return (
            <div className="flex flex-wrap items-center gap-3 p-4">
                <CheckCircle2 className="size-5 shrink-0 text-green-600" aria-hidden />
                <p className="mr-auto text-sm text-foreground">
                    You marked your {card.year} return as filed on {formatDate(card.filed_at)}.
                </p>
                <Button size="sm" variant="outline" onClick={onOpen}>
                    <FileText className="mr-1.5 size-4" aria-hidden /> Open the P9
                </Button>
                <Button size="sm" variant="ghost" disabled={mark.isPending} onClick={() => mark.mutate({ year: card.year, filed: false })}>
                    Not filed yet
                </Button>
            </div>
        );
    }
    return (
        <div className="space-y-4 p-4">
            <div>
                <h3 className="text-base font-bold text-foreground">{card.ready ? `Your P9 for ${card.year} is ready` : `Your P9 for ${card.year} is not ready yet`}</h3>
                <p className="mt-1 max-w-prose text-sm text-muted-foreground">
                    {card.ready
                        ? late
                            ? `The last day to file was ${formatDate(deadline)}. File as soon as you can, because KRA charges a penalty for a late return.`
                            : `File your return with KRA by ${formatDate(deadline)}. Your P9 has the figures you need for it.`
                        : `${card.not_ready}. You get it by email once it is complete.`}
                </p>
            </div>
            {card.ready && (
                <>
                    {!card.kra_pin && (
                        <p role="alert" className="text-sm text-destructive">
                            Your KRA PIN is not on your staff record, so it is not on the P9 either. Give it to HR first.
                        </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                        <Button onClick={onOpen}>
                            <FileText className="mr-1.5 size-4" aria-hidden /> Open my P9
                        </Button>
                        <a
                            href={ITAX_URL}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-input px-4 text-sm font-semibold text-foreground transition-colors hover:bg-accent/5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        >
                            File on iTax <ExternalLink className="size-4" aria-hidden />
                        </a>
                        <Button variant="ghost" disabled={mark.isPending} onClick={() => mark.mutate({ year: card.year, filed: true })}>
                            <CheckCircle2 className="mr-1.5 size-4" aria-hidden /> I have filed my return
                        </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">Mark it as filed and you get no more reminders. Did you work for somebody else in {card.year} too? You need their P9 as well.</p>
                </>
            )}
        </div>
    );
}

/** The signed-in person's yearly tax card, with what to do with it. */
export default function MyTaxCardPage() {
    // Empty: the API answers with last year, the one people file for now.
    const [chosen, setChosen] = useState('');
    const { data, error, refetch } = useMyTaxCard(chosen);
    const { openPreview, previewProps } = useDocumentPreview({ onError: (m) => toast.error(m) });
    const card = data?.card;
    const year = String(data?.year ?? '');
    const open = () => openPreview(() => taxCardsApi.myPdf(year).then((r) => r.blob), { fileName: `p9-${year}.pdf`, title: `P9 for ${year}` });
    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="My P9"
                subtitle="Your pay and tax of a year, for the return you file with KRA"
                actions={
                    data &&
                    data.years.length > 0 && (
                        <Select aria-label="Year" className="w-28" value={year} onChange={(e) => setChosen(e.target.value)}>
                            {[...new Set([...data.years, data.year])]
                                .sort((a, b) => b - a)
                                .map((y) => (
                                    <option key={y} value={y}>
                                        {y}
                                    </option>
                                ))}
                        </Select>
                    )
                }
            />
            {error ? (
                <Card>
                    <ErrorState error={error} onRetry={refetch} />
                </Card>
            ) : !data ? (
                <LoadingState />
            ) : !card ? (
                <Card>
                    <EmptyState title={`No pay in ${year}`} description="Your P9 shows here for every year you were paid through the payroll." />
                </Card>
            ) : (
                <>
                    <Card>
                        <Filing card={card} deadline={data.filing_deadline} onOpen={open} />
                    </Card>
                    <Card>
                        <TaxCardTable card={card} />
                    </Card>
                </>
            )}
            <PdfPreview {...previewProps} />
        </div>
    );
}
