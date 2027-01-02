'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { PersonPicker } from '@/components/hrm/person-picker';
import { TaxCardEntryGrid } from '@/components/tax-cards/entry-grid';
import { Button } from '@/components/ui/base';
import { Dialog } from '@/components/ui/dialog';
import { Field, Select } from '@/components/ui/form';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useSaveTaxCardMonths, useTaxCard } from '@/hooks/use-tax-cards';
import { normalizeList } from '@/lib/api/drf';
import { type PersonMonths, type TaxCard, type TaxCardMonth, type TaxCardRow, taxCardsApi } from '@/lib/api/tax-cards';
import { todayISO } from '@/lib/format';
import { allRows } from '@/lib/print-sheet';
import { changedRows, copyDown, entryOf, type EntryRow, entryRow, MONTHS, rowProblem, SOURCE_TEXT } from '@/lib/tax-card';

/** How many months of a year have started. */
const startedMonths = (year: string) => {
    const [thisYear, month] = todayISO().split('-').map(Number);
    return Number(year) < thisYear ? 12 : Number(year) === thisYear ? month : 0;
};

const NOTHING = { source: '' } as TaxCardMonth;

/** The dialog around a grid: it saves the lines that changed, and says what is wrong with one. */
function GridDialog({
    title,
    description,
    head,
    before,
    top,
    canCopy,
    year,
    toPeople,
    onClose
}: {
    title: string;
    description: string;
    head: string;
    /** The lines as they are stored. */
    before: EntryRow[];
    /** Above the grid. */
    top?: React.ReactNode;
    /** Offers to copy the first line to the empty ones. */
    canCopy?: boolean;
    year: string;
    toPeople: (rows: EntryRow[]) => PersonMonths[];
    onClose: () => void;
}) {
    const [rows, setRows] = useState(before);
    const save = useSaveTaxCardMonths(Number(year));
    const changed = changedRows(rows, before);
    const problem = changed.map(rowProblem).find(Boolean);
    return (
        <Dialog
            open
            onClose={onClose}
            maxWidth="max-w-5xl"
            title={title}
            description={description}
            footer={
                <>
                    {problem && (
                        <p role="alert" className="mr-auto self-center text-sm text-destructive">
                            {problem}
                        </p>
                    )}
                    <Button size="sm" variant="outline" disabled={save.isPending} onClick={onClose}>
                        Cancel
                    </Button>
                    <Button size="sm" disabled={!changed.length || !!problem || save.isPending} onClick={() => save.mutate(toPeople(changed), { onSuccess: onClose })}>
                        {save.isPending ? 'Saving' : 'Save'}
                    </Button>
                </>
            }
        >
            <div className="space-y-3">
                {top}
                <TaxCardEntryGrid
                    rows={rows}
                    head={head}
                    onChange={setRows}
                    actions={
                        canCopy && (
                            <Button type="button" size="sm" variant="outline" title="Copies the first filled month to every empty one" onClick={() => setRows(copyDown(rows))}>
                                Copy the first month down
                            </Button>
                        )
                    }
                />
            </div>
        </Dialog>
    );
}

/** The months of one person. Without a card the person is chosen first. */
export function PersonDialog({ year, card, onClose }: { year: string; card?: TaxCardRow; onClose: () => void }) {
    const [person, setPerson] = useState({ id: card?.employee_id ?? '', name: card?.employee_name ?? '' });
    const found = useTaxCard(card ? '' : person.id, year);
    const known: TaxCard | null | undefined = card ?? found.data?.card;
    const title = `Months of ${year}${person.name && `, ${person.name}`}`;
    const picker = !card && (
        <Field label="Person" htmlFor="tax-card-person" help="Somebody who is not in the list yet, for example because they left before the payroll was here.">
            <PersonPicker id="tax-card-person" value={person.id} valueLabel={person.name} onChange={(id, name) => setPerson({ id, name })} />
        </Field>
    );
    if (!card && !found.data) {
        return (
            <Dialog open onClose={onClose} title={title}>
                <div className="space-y-3">
                    {picker}
                    {person.id && (found.error ? <ErrorState error={found.error} onRetry={found.refetch} /> : <LoadingState />)}
                </div>
            </Dialog>
        );
    }
    const before = MONTHS.slice(0, startedMonths(year)).map((name, i) => {
        const month = known?.months[i] ?? NOTHING;
        return entryRow(String(i + 1), name, month, month.source === 'missing' ? SOURCE_TEXT.missing : undefined);
    });
    return (
        <GridDialog
            key={person.id}
            title={title}
            description="What was paid and what came off, from the payslips of that time. Months with a payslip here cannot be changed."
            head="Month"
            before={before}
            top={picker}
            canCopy
            year={year}
            toPeople={(rows) => [{ employee_id: person.id, months: Object.fromEntries(rows.map((r) => [Number(r.key), entryOf(r)])) }]}
            onClose={onClose}
        />
    );
}

/** One month for everybody in the list, the way a payroll sheet has it. */
export function MonthDialog({ year, params, onClose }: { year: string; params: object; onClose: () => void }) {
    const everybody = useQuery({
        queryKey: ['pay-emails', 'list', 'tax-cards', 'everybody', year, params],
        queryFn: () => allRows((p) => taxCardsApi.list(year, { ...params, state: '', ...p }).then((r) => normalizeList<TaxCardRow>(r))),
        // What is typed must not change under somebody's hands.
        refetchOnWindowFocus: false,
        staleTime: Infinity,
        gcTime: 0
    });
    const cards = everybody.data;
    const started = startedMonths(year);
    // The first month somebody still misses.
    const first = useMemo(() => Math.min(...(cards ?? []).flatMap((c) => c.missing_months), started || 1), [cards, started]);
    const [chosen, setChosen] = useState<number | null>(null);
    const month = chosen ?? first;
    const title = `${MONTHS[month - 1]} ${year} for everybody`;
    if (!cards) {
        return (
            <Dialog open onClose={onClose} title={`A month of ${year} for everybody`}>
                {everybody.error ? <ErrorState error={everybody.error} onRetry={everybody.refetch} /> : <LoadingState />}
            </Dialog>
        );
    }
    return (
        <GridDialog
            key={month}
            title={title}
            description="One line per person, like a payroll sheet. Mark somebody who did not work here yet as not paid."
            head="Person"
            before={cards.map((c) => entryRow(c.employee_id, c.employee_name, c.months[month - 1], c.employee_number))}
            top={
                <Field label="Month" htmlFor="tax-card-month" className="w-56" help="Save before you choose another month.">
                    <Select id="tax-card-month" value={month} onChange={(e) => setChosen(Number(e.target.value))}>
                        {MONTHS.slice(0, started).map((name, i) => {
                            const missing = cards.filter((c) => c.missing_months.includes(i + 1)).length;
                            return (
                                <option key={name} value={i + 1}>
                                    {name}
                                    {missing ? ` (${missing} missing)` : ''}
                                </option>
                            );
                        })}
                    </Select>
                </Field>
            }
            year={year}
            toPeople={(rows) => rows.map((r) => ({ employee_id: r.key, months: { [month]: entryOf(r) } }))}
            onClose={onClose}
        />
    );
}
