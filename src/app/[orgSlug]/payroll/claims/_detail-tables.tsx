'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { Button, Card } from '@/components/ui/base';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Field, Input, Select } from '@/components/ui/form';
import { IconButton } from '@/components/ui/tooltip';
import { useAddClaimItem, useAddMileageRoute, useClaimItems, useDeleteClaimItem, useDeleteMileageRoute, useMileageRoutes } from '@/hooks/use-payroll';
import { type ClaimItem, type MileageRoute } from '@/lib/api/payroll';
import { formatDate, formatMoney, formatNumber } from '@/lib/utils';

const EXPENSE_TYPES = [
    { value: 'tt', label: 'Travel & transport' },
    { value: 'ac', label: 'Accommodation' },
    { value: 'ml', label: 'Meals' },
    { value: 'jm', label: 'Conference or meeting' },
    { value: 'mh', label: 'Medical' },
    { value: 'tr', label: 'Training' },
    { value: 'os', label: 'Office supplies' },
    { value: 'mlg', label: 'Mileage' }
];

const right = { className: 'text-right', headerClassName: 'text-right' };
const money = (value?: string) => (value == null ? '' : formatMoney(value));
const day = (value?: string) => (value ? <span className="whitespace-nowrap">{formatDate(value)}</span> : '');
const sum = (rows: { amount?: string }[]) => formatMoney(rows.reduce((total, r) => total + Number(r.amount ?? 0), 0));

function AddLine({ onAdd, adding, ready, amount, children }: { onAdd: () => void; adding: boolean; ready: boolean; amount: number; children: ReactNode }) {
    return (
        <form
            className="grid items-end gap-3 border-t border-border p-4 sm:grid-cols-2 lg:grid-cols-6"
            onSubmit={(e) => {
                e.preventDefault();
                if (ready && !adding) onAdd();
            }}
        >
            {children}
            <Button size="sm" type="submit" variant="outline" className="h-10" disabled={adding || !ready}>
                <Plus className="mr-1.5 size-4" /> {adding ? 'Adding…' : amount > 0 ? `Add ${formatMoney(amount)}` : 'Add'}
            </Button>
        </form>
    );
}

const NO_ITEM = { date: '', expense_type: 'tt', description: '', quantity: '1', unit_cost: '' };

/** The expenses of a reimbursement or other claim. Locked once the claim is approved. */
export function ClaimItemsTable({ claimId, locked }: { claimId: string; locked: boolean }) {
    const { data: items = [], isLoading, error, refetch } = useClaimItems(claimId);
    const add = useAddClaimItem(claimId);
    const remove = useDeleteClaimItem(claimId);
    const [draft, setDraft] = useState(NO_ITEM);
    const change = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));
    const amount = Number(draft.quantity) * Number(draft.unit_cost);

    const columns: Column<ClaimItem>[] = [
        { header: 'Date', cell: (it) => day(it.date), total: 'Total' },
        { header: 'Type', cell: (it) => EXPENSE_TYPES.find((t) => t.value === it.expense_type)?.label ?? '' },
        { header: 'Description', cell: (it) => it.description },
        { header: 'Quantity', ...right, cell: (it) => (it.quantity == null ? '' : formatNumber(it.quantity)) },
        { header: 'Unit cost', ...right, cell: (it) => money(it.unit_cost) },
        { header: 'Amount', className: 'text-right font-semibold', headerClassName: 'text-right', cell: (it) => money(it.amount), total: sum(items) },
        ...(locked
            ? []
            : [
                  {
                      header: '',
                      ...right,
                      cell: (it: ClaimItem) => (
                          <IconButton label="Remove expense" disabled={remove.isPending} onClick={() => remove.mutate(it.id)}>
                              <Trash2 className="size-4 text-destructive" />
                          </IconButton>
                      )
                  }
              ])
    ];

    return (
        <Card>
            <h3 className="px-4 pt-4 text-sm font-bold text-foreground">Expenses</h3>
            <DataTable columns={columns} rows={items} rowKey={(it) => it.id} isLoading={isLoading} error={error} onRetry={refetch} emptyTitle="No expenses yet" emptyDescription={locked ? undefined : 'Add the first one below.'} />
            {!locked && (
                <AddLine
                    adding={add.isPending}
                    ready={!!draft.description.trim() && amount > 0}
                    amount={amount}
                    onAdd={() => add.mutate({ ...draft, description: draft.description.trim(), date: draft.date || undefined }, { onSuccess: () => setDraft(NO_ITEM) })}
                >
                    <Field label="Date" htmlFor="item-date">
                        <Input id="item-date" type="date" value={draft.date} onChange={(e) => change({ date: e.target.value })} />
                    </Field>
                    <Field label="Type" htmlFor="item-type">
                        <Select id="item-type" value={draft.expense_type} onChange={(e) => change({ expense_type: e.target.value })}>
                            {EXPENSE_TYPES.map((t) => (
                                <option key={t.value} value={t.value}>
                                    {t.label}
                                </option>
                            ))}
                        </Select>
                    </Field>
                    <Field label="Description" htmlFor="item-description" required>
                        <Input id="item-description" value={draft.description} onChange={(e) => change({ description: e.target.value })} />
                    </Field>
                    <Field label="Quantity" htmlFor="item-quantity" required>
                        <Input id="item-quantity" type="number" min="0" step="any" value={draft.quantity} onChange={(e) => change({ quantity: e.target.value })} />
                    </Field>
                    <Field label="Unit cost" htmlFor="item-cost" required>
                        <Input id="item-cost" type="number" min="0" step="0.01" value={draft.unit_cost} onChange={(e) => change({ unit_cost: e.target.value })} />
                    </Field>
                </AddLine>
            )}
        </Card>
    );
}

const NO_TRIP = { date: '', from: '', to: '', distance: '', rate: '' };

/** The trips of a mileage claim. Locked once the claim is approved. */
export function MileageTable({ claimId, locked }: { claimId: string; locked: boolean }) {
    const { data: trips = [], isLoading, error, refetch } = useMileageRoutes(claimId);
    const add = useAddMileageRoute(claimId);
    const remove = useDeleteMileageRoute(claimId);
    const [draft, setDraft] = useState(NO_TRIP);
    const change = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));
    const amount = Number(draft.distance) * Number(draft.rate);

    const columns: Column<MileageRoute>[] = [
        { header: 'Date', cell: (t) => day(t.date), total: 'Total' },
        { header: 'From', cell: (t) => t.from },
        { header: 'To', cell: (t) => t.to },
        { header: 'Distance (km)', ...right, cell: (t) => formatNumber(t.distance) },
        { header: 'Rate per km', ...right, cell: (t) => money(t.rate) },
        { header: 'Amount', className: 'text-right font-semibold', headerClassName: 'text-right', cell: (t) => money(t.amount), total: sum(trips) },
        ...(locked
            ? []
            : [
                  {
                      header: '',
                      ...right,
                      cell: (t: MileageRoute) => (
                          <IconButton label="Remove trip" disabled={remove.isPending} onClick={() => remove.mutate(t.id)}>
                              <Trash2 className="size-4 text-destructive" />
                          </IconButton>
                      )
                  }
              ])
    ];

    return (
        <Card>
            <h3 className="px-4 pt-4 text-sm font-bold text-foreground">Trips</h3>
            <DataTable columns={columns} rows={trips} rowKey={(t) => t.id} isLoading={isLoading} error={error} onRetry={refetch} emptyTitle="No trips yet" emptyDescription={locked ? undefined : 'Add the first one below.'} />
            {!locked && (
                <AddLine
                    adding={add.isPending}
                    ready={!!draft.from.trim() && !!draft.to.trim() && amount > 0}
                    amount={amount}
                    // The rate stays, because the next trip mostly has the same one.
                    onAdd={() => add.mutate({ ...draft, from: draft.from.trim(), to: draft.to.trim(), date: draft.date || undefined }, { onSuccess: () => setDraft({ ...NO_TRIP, rate: draft.rate }) })}
                >
                    <Field label="Date" htmlFor="trip-date">
                        <Input id="trip-date" type="date" value={draft.date} onChange={(e) => change({ date: e.target.value })} />
                    </Field>
                    <Field label="From" htmlFor="trip-from" required>
                        <Input id="trip-from" value={draft.from} onChange={(e) => change({ from: e.target.value })} />
                    </Field>
                    <Field label="To" htmlFor="trip-to" required>
                        <Input id="trip-to" value={draft.to} onChange={(e) => change({ to: e.target.value })} />
                    </Field>
                    <Field label="Distance (km)" htmlFor="trip-distance" required>
                        <Input id="trip-distance" type="number" min="0" step="0.01" value={draft.distance} onChange={(e) => change({ distance: e.target.value })} />
                    </Field>
                    <Field label="Rate per km" htmlFor="trip-rate" required>
                        <Input id="trip-rate" type="number" min="0" step="0.01" value={draft.rate} onChange={(e) => change({ rate: e.target.value })} />
                    </Field>
                </AddLine>
            )}
        </Card>
    );
}
