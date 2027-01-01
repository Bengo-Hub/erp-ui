import { type Column, DataTable } from '@/components/ui/data-table';
import { type TaxCard, type TaxCardMonth } from '@/lib/api/tax-cards';
import { formatCurrency } from '@/lib/format';
import { MONTHS, SOURCE_TEXT } from '@/lib/tax-card';

const COLUMNS = [
    ['gross', 'Total pay'],
    ['pension', 'NSSF and pension'],
    ['shif', 'SHIF'],
    ['housing_levy', 'Housing levy'],
    ['chargeable', 'Taxable pay'],
    ['paye', 'PAYE']
] as const;

const right = { headerClassName: 'text-right', className: 'text-right tabular-nums whitespace-nowrap' };

/** The twelve months of a card with their total. The PDF has every column of KRA's form. */
export function TaxCardTable({ card }: { card: TaxCard }) {
    const columns: Column<TaxCardMonth>[] = [
        {
            header: 'Month',
            total: 'Year',
            pin: { side: 'left', width: 9 },
            cell: (m) => (
                <>
                    <span className="font-medium">{MONTHS[m.month - 1]}</span>
                    {m.source !== 'payslip' && <span className="block text-xs text-muted-foreground">{SOURCE_TEXT[m.source]}</span>}
                </>
            )
        },
        ...COLUMNS.map(
            ([key, header]): Column<TaxCardMonth> => ({
                header,
                ...right,
                total: formatCurrency(card.total[key]),
                cell: (m) => (m.source === 'payslip' || m.source === 'entered' ? formatCurrency(m[key]) : '')
            })
        )
    ];
    return <DataTable ariaLabel={`Pay and tax of ${card.year} by month`} columns={columns} rows={card.months} rowKey={(m) => m.month} />;
}
