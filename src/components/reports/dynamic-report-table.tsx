'use client';

import { type ReportColumnDef, type ReportRow } from '@/lib/api/reports';
import { formatCurrency } from '@/lib/format';
import { pinnedCells, type Pin } from '@/lib/pinned';
import { cn } from '@/lib/utils';

/** Who, gross and net stay in view on a payroll sheet; net stands last. */
const PINS: Record<string, Pin> = {
    employee_name: { side: 'left', width: 12 },
    gross_pay: { side: 'left', width: 10 },
    net_pay: { side: 'right', width: 10 }
};

/**
 * Backend-driven report table for reports whose columns vary per tenant (e.g. the muster roll's
 * per-payroll-component columns). Scrolls sideways between the pinned columns, with a Grand Totals
 * footer sourced from the report `totals` map.
 */
export function DynamicReportTable({ columns, rows, totals }: { columns: ReportColumnDef[]; rows: ReportRow[]; totals?: Record<string, unknown> }) {
    const on = (side?: Pin['side']) => columns.filter((c) => PINS[c.key]?.side === side);
    const shown = [...on('left'), ...on(undefined), ...on('right')];
    const pins = pinnedCells(shown.map((c) => PINS[c.key]));

    const fmt = (c: ReportColumnDef, v: unknown) => (c.money ? formatCurrency(v as string | number | null) : v == null || v === '' ? '—' : String(v));
    const alignRight = (c: ReportColumnDef) => c.money || c.numeric;

    // Reached and scrolled with the keyboard too (WCAG 2.1.1).
    return (
        <div className="overflow-x-auto focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring" role="region" aria-label="Report" tabIndex={0}>
            <table className="w-full border-collapse text-sm">
                <thead>
                    <tr className="border-b border-border bg-muted/50">
                        {shown.map((c, i) => (
                            <th key={c.key} scope="col" style={pins[i]?.style} className={cn('px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground', alignRight(c) ? 'text-right' : 'text-left', pins[i]?.className)}>
                                {c.header}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((r, ri) => (
                        <tr key={ri} className="border-b border-border/60 hover:bg-muted/20">
                            {shown.map((c, i) => (
                                <td key={c.key} style={pins[i]?.style} className={cn('px-3 py-2', alignRight(c) && 'whitespace-nowrap text-right tabular-nums', PINS[c.key] && 'font-medium', pins[i]?.className)}>
                                    {fmt(c, r[c.key])}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
                {totals && (
                    <tfoot>
                        <tr className="border-t-2 border-border bg-muted/60 font-semibold">
                            {shown.map((c, i) => (
                                <td key={c.key} style={pins[i]?.style} className={cn('px-3 py-2', alignRight(c) && 'whitespace-nowrap text-right tabular-nums', pins[i]?.className)}>
                                    {i === 0 ? 'Grand Totals' : alignRight(c) && totals[c.key] != null ? fmt(c, totals[c.key]) : ''}
                                </td>
                            ))}
                        </tr>
                    </tfoot>
                )}
            </table>
        </div>
    );
}
