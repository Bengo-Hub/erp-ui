'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/base';
import { amountOf, ENTRY_COLUMNS, type EntryAmount, type EntryRow, pasteCells } from '@/lib/tax-card';
import { cn } from '@/lib/utils';

/**
 * The amounts of a tax card, a month or a person per line. Cells copied from Excel can be pasted into
 * any field; lines that start with a name or a staff number find their own place.
 */
export function TaxCardEntryGrid({ rows, head, onChange }: { rows: EntryRow[]; /** What a line is: "Month". */ head: string; onChange: (rows: EntryRow[]) => void }) {
    const hasRare = rows.some((r) => ENTRY_COLUMNS.some((c) => c.rare && amountOf(r.values[c.key] ?? '')));
    const [allColumns, setAllColumns] = useState(hasRare);
    const [unknown, setUnknown] = useState<string[]>([]);
    const columns = ENTRY_COLUMNS.filter((c) => allColumns || !c.rare);

    const change = (i: number, patch: Partial<EntryRow>) => onChange(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
    const write = (i: number, key: EntryAmount, text: string) => change(i, { values: { ...rows[i].values, [key]: text } });
    const paste = (e: React.ClipboardEvent, row: number, column: number) => {
        const text = e.clipboardData.getData('text/plain');
        // One value goes in the way the browser does it.
        if (!/[\t\n]/.test(text.trim())) return;
        e.preventDefault();
        const pasted = pasteCells(rows, columns, { row, column }, text);
        setUnknown(pasted.unknown);
        onChange(pasted.rows);
    };

    return (
        <div className="space-y-2">
            <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full border-collapse text-sm">
                    <thead>
                        <tr className="border-b border-border bg-accent/5 text-left text-xs font-semibold text-muted-foreground">
                            <th scope="col" className="sticky left-0 z-10 bg-card px-3 py-2">
                                {head}
                            </th>
                            <th scope="col" className="px-2 py-2 text-center">
                                Not paid
                            </th>
                            {columns.map((c) => (
                                <th key={c.key} scope="col" title={c.help} className="px-1.5 py-2 text-right">
                                    {c.label}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, i) => (
                            <tr key={row.key} className="border-b border-border last:border-b-0">
                                <th scope="row" className="sticky left-0 z-10 bg-card px-3 py-1.5 text-left font-medium text-foreground">
                                    {row.label}
                                    {row.note && <span className="block text-xs font-normal text-muted-foreground">{row.note}</span>}
                                </th>
                                {row.locked ? (
                                    <td colSpan={columns.length + 1} className="px-3 py-1.5 text-muted-foreground">
                                        {row.locked.charAt(0).toUpperCase() + row.locked.slice(1)}
                                    </td>
                                ) : (
                                    <>
                                        <td className="px-2 py-1.5 text-center">
                                            <input type="checkbox" className="size-4 accent-primary" aria-label={`${row.label}: not paid`} checked={row.notPaid} onChange={(e) => change(i, { notPaid: e.target.checked })} />
                                        </td>
                                        {columns.map((c, n) => {
                                            const text = row.values[c.key] ?? '';
                                            return (
                                                <td key={c.key} className="px-0.5 py-1">
                                                    <input
                                                        inputMode="decimal"
                                                        autoComplete="off"
                                                        aria-label={`${row.label}: ${c.label}`}
                                                        aria-invalid={amountOf(text) === null}
                                                        disabled={row.notPaid}
                                                        value={row.notPaid ? '' : text}
                                                        onChange={(e) => write(i, c.key, e.target.value)}
                                                        onPaste={(e) => paste(e, i, n)}
                                                        className={cn(
                                                            'h-8 w-full min-w-24 rounded-md border border-input bg-background px-2 text-right tabular-nums focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-40',
                                                            amountOf(text) === null && 'border-destructive'
                                                        )}
                                                    />
                                                </td>
                                            );
                                        })}
                                    </>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">You can copy the cells from Excel and paste them into the first field. Lines with names or staff numbers go to the right place by themselves.</p>
                <Button type="button" size="sm" variant="ghost" onClick={() => setAllColumns(!allColumns)} disabled={allColumns && hasRare}>
                    {allColumns ? 'Fewer columns' : 'Benefits, pension fund and other columns'}
                </Button>
            </div>
            {unknown.length > 0 && (
                <p role="alert" className="text-sm text-destructive">
                    Not in this list, so left out: {unknown.slice(0, 8).join(', ')}
                    {unknown.length > 8 && ` and ${unknown.length - 8} more`}.
                </p>
            )}
        </div>
    );
}
