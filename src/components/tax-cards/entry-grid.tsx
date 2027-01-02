'use client';

import { type ReactNode, useState } from 'react';

import { Button } from '@/components/ui/base';
import { amountOf, columnTotal, ENTRY_COLUMNS, type EntryAmount, type EntryRow, pasteCells } from '@/lib/tax-card';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

// The headings, the names and the totals stay in view while the amounts scroll under them.
const headCell = 'sticky top-0 z-20 border-b border-border bg-muted py-2 text-xs font-semibold text-muted-foreground';
const nameCell = 'sticky left-0 border-r border-border px-3 text-left';
const totalCell = 'sticky bottom-0 z-20 border-t border-border bg-muted py-2 font-semibold tabular-nums text-foreground';

/**
 * The amounts of a tax card, a month or a person per line. Cells copied from Excel can be pasted into
 * any field; lines that start with a name or a staff number find their own place.
 */
export function TaxCardEntryGrid({ rows, head, actions, onChange }: { rows: EntryRow[]; /** What a line is: "Month". */ head: string; /** Buttons above the grid. */ actions?: ReactNode; onChange: (rows: EntryRow[]) => void }) {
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
        <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <p className="min-w-0 flex-1 basis-72 text-xs text-muted-foreground">Copy the cells from Excel and paste them into the first field. Lines with names or staff numbers find their own place.</p>
                <div className="flex flex-wrap gap-2">
                    {actions}
                    <Button type="button" size="sm" variant="outline" onClick={() => setAllColumns(!allColumns)} disabled={allColumns && hasRare}>
                        {allColumns ? 'Fewer columns' : 'More columns'}
                    </Button>
                </div>
            </div>
            <div className="max-h-[max(16rem,58dvh)] overflow-auto overscroll-contain rounded-lg border border-border">
                <table className="w-full border-separate border-spacing-0 text-sm">
                    <thead>
                        <tr>
                            <th scope="col" className={cn(headCell, nameCell, 'z-30')}>
                                {head}
                            </th>
                            <th scope="col" className={cn(headCell, 'whitespace-nowrap px-2 text-center')}>
                                Not paid
                            </th>
                            {columns.map((c) => (
                                <th key={c.key} scope="col" title={c.help} className={cn(headCell, 'whitespace-nowrap px-2.5 text-right')}>
                                    {c.label}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, i) => (
                            <tr key={row.key}>
                                <th scope="row" className={cn(nameCell, 'z-10 bg-card py-1 font-medium text-foreground')}>
                                    <span className="flex flex-wrap items-baseline gap-x-2 sm:flex-nowrap sm:whitespace-nowrap">
                                        {row.label}
                                        {row.note && <span className="text-xs font-normal text-muted-foreground">{row.note}</span>}
                                    </span>
                                </th>
                                {row.locked ? (
                                    <td colSpan={columns.length + 1} className="h-10 px-3 text-muted-foreground">
                                        {row.locked.charAt(0).toUpperCase() + row.locked.slice(1)}
                                    </td>
                                ) : (
                                    <>
                                        <td className="px-2 text-center">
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
                    <tfoot>
                        <tr>
                            <th scope="row" colSpan={2} className={cn(totalCell, 'left-0 z-30 px-3 text-left')}>
                                Filled in here
                            </th>
                            {columns.map((c) => (
                                <td key={c.key} className={cn(totalCell, 'px-2.5 text-right')}>
                                    {formatNumber(columnTotal(rows, c.key))}
                                </td>
                            ))}
                        </tr>
                    </tfoot>
                </table>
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
