'use client';

import { useState } from 'react';

import { Badge, Card } from '@/components/ui/base';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Switch } from '@/components/ui/form';
import { PrintMenu } from '@/components/ui/print-menu';
import { PAY_TYPE_LABEL, type PayrollPreviewRow } from '@/lib/api/payroll';
import { outletFact } from '@/lib/api/print';
import { columnTotal, itemsIn, payColumns, type PayGroup } from '@/lib/pay-items';
import { printTable, type PrintColumn, type PrintSheet } from '@/lib/print-sheet';
import { formatMoney } from '@/lib/utils';

const num = (v: unknown): number => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
};
const sum = (rows: PayrollPreviewRow[], key: keyof PayrollPreviewRow) => rows.reduce((all, r) => all + Math.round(num(r[key]) * 100), 0) / 100;
const nameOf = (r: PayrollPreviewRow) => r.employee_name || 'Unnamed employee';
const right = { className: 'whitespace-nowrap text-right tabular-nums', headerClassName: 'text-right' };

/** The payroll of a month before it is run: one row per person and one column per item on the pay. */
export function PreviewTable({ rows, title, isLoading, error }: { rows: PayrollPreviewRow[]; title: string; isLoading?: boolean; error?: unknown }) {
    const [showOthers, setShowOthers] = useState(false);
    const mixed = rows.some((r) => r.pay_type && r.pay_type !== 'staff');
    const hasOthers = payColumns(rows, 'others').length > 0;

    // An item with a label of its own, such as what was bought on credit, is named under its amount.
    const items = (group: PayGroup): Column<PayrollPreviewRow>[] =>
        payColumns(rows, group).map((name) => ({
            header: name,
            ...right,
            cell: (r) => {
                const own = itemsIn(r, group, name);
                if (!own.length) return <span className="text-muted-foreground">0</span>;
                const labels = own.map((i) => i.label).filter((label) => label !== name);
                return (
                    <span title={labels.join('\n') || undefined}>
                        {formatMoney(columnTotal([r], group, name))}
                        {labels.length > 0 && <span className="ml-auto block max-w-40 truncate text-xs text-muted-foreground">{labels.join(', ')}</span>}
                    </span>
                );
            },
            total: formatMoney(columnTotal(rows, group, name))
        }));

    // Who, gross and net stay in view; everything between them scrolls.
    const columns: Column<PayrollPreviewRow>[] = [
        {
            header: 'Employee',
            pin: { side: 'left', width: 12 },
            cell: (r) => (
                <span className="block min-w-32">
                    <span className="font-medium">{nameOf(r)}</span>
                    {r.employee_number && <span className="block text-xs text-muted-foreground">{r.employee_number}</span>}
                </span>
            ),
            total: 'Total'
        },
        { header: 'Gross pay', ...right, pin: { side: 'left', width: 10 }, className: `${right.className} font-semibold`, cell: (r) => formatMoney(r.gross_pay), total: formatMoney(sum(rows, 'gross_pay')) },
        ...(mixed ? [{ header: 'Paid as', cell: (r: PayrollPreviewRow) => <Badge variant={r.pay_type === 'staff' ? 'secondary' : 'outline'}>{PAY_TYPE_LABEL[r.pay_type ?? 'staff']}</Badge> }] : []),
        ...items('earnings'),
        ...items('deductions'),
        {
            header: 'Total deductions',
            ...right,
            className: `${right.className} font-semibold`,
            cell: (r) => (
                <span>
                    {formatMoney(r.total_deductions)}
                    {num(r.deduction_shortfall) > 0 && <span className="block text-xs font-normal text-destructive">{formatMoney(r.deduction_shortfall)} not deducted</span>}
                    {num(r.recovery_deferred) > 0 && <span className="block text-xs font-normal text-amber-600 dark:text-amber-400">{formatMoney(r.recovery_deferred)} moves to a later month</span>}
                </span>
            ),
            total: formatMoney(sum(rows, 'total_deductions'))
        },
        ...items('claims'),
        ...(showOthers ? items('others') : []),
        {
            header: 'Net pay',
            ...right,
            pin: { side: 'right', width: 10 },
            className: `${right.className} font-bold`,
            cell: (r) => (
                <span>
                    {formatMoney(r.net_pay)}
                    {r.cap_exceeded && <span className="block text-xs font-normal text-destructive">Deductions above the limit</span>}
                </span>
            ),
            total: formatMoney(sum(rows, 'net_pay'))
        }
    ];

    const sheet = (): PrintSheet => {
        const amounts = (group: PayGroup): PrintColumn<PayrollPreviewRow>[] => payColumns(rows, group).map((name) => ({ header: name, text: (r) => columnTotal([r], group, name).toFixed(2), number: true }));
        const money = (header: string, key: 'gross_pay' | 'total_deductions' | 'net_pay'): PrintColumn<PayrollPreviewRow> => ({ header, text: (r) => num(r[key]).toFixed(2), number: true });
        const print: PrintColumn<PayrollPreviewRow>[] = [
            { header: 'Employee', text: nameOf, width: 1.8 },
            ...amounts('earnings'),
            money('Gross pay', 'gross_pay'),
            ...amounts('deductions'),
            money('Total deductions', 'total_deductions'),
            ...amounts('claims'),
            money('Net pay', 'net_pay'),
            ...(showOthers ? amounts('others') : [])
        ];
        const total = print.map((c, i) => (i === 0 ? 'Total' : (rows.reduce((all, r) => all + Math.round(num(c.text(r)) * 100), 0) / 100).toFixed(2)));
        return { title, meta: [...outletFact(), ['Employees', String(rows.length)]], tables: [{ ...printTable(print, rows), total }] };
    };

    return (
        <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-4">
                <SummaryCard label="Employees" value={String(rows.length)} />
                <SummaryCard label="Total Gross" value={formatMoney(sum(rows, 'gross_pay'))} />
                <SummaryCard label="Total Deductions" value={formatMoney(sum(rows, 'total_deductions'))} />
                <SummaryCard label="Total Net Pay" value={formatMoney(sum(rows, 'net_pay'))} emphasize />
            </div>
            <Card>
                {rows.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-3">
                        {hasOthers ? (
                            <div className="flex items-center gap-2">
                                <Switch id="preview-others" checked={showOthers} onChange={setShowOthers} />
                                <label htmlFor="preview-others" className="text-sm text-muted-foreground">
                                    Show tax relief, benefits in kind and what the company pays on top
                                </label>
                            </div>
                        ) : (
                            <span />
                        )}
                        <PrintMenu sheet={sheet} />
                    </div>
                )}
                <DataTable
                    ariaLabel="Pay by employee and item"
                    columns={columns}
                    rows={rows}
                    rowKey={(r) => String(r.employee_id ?? r.employee ?? r.employee_name)}
                    isLoading={isLoading}
                    error={error}
                    emptyTitle="Nobody to pay yet"
                    emptyDescription="No employee with complete pay details for this period and selection."
                />
            </Card>
        </div>
    );
}

function SummaryCard({ label, value, emphasize }: { label: string; value: string; emphasize?: boolean }) {
    return (
        <Card>
            <div className="p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
                <p className={emphasize ? 'mt-1 text-xl font-bold text-primary' : 'mt-1 text-xl font-bold text-foreground'}>{value}</p>
            </div>
        </Card>
    );
}
