import { type MonthSource, type TaxCardMonth } from '@/lib/api/tax-cards';
import { MONTHS, SOURCE_TEXT } from '@/lib/tax-card';
import { cn } from '@/lib/utils';

const LOOK: Record<MonthSource, string> = {
    payslip: 'border-green-600/30 bg-green-600/15 text-green-800 dark:text-green-300',
    entered: 'border-green-600/30 bg-green-600/15 text-green-800 dark:text-green-300',
    not_paid: 'border-border bg-muted text-muted-foreground line-through',
    missing: 'border-destructive/40 bg-destructive/10 font-bold text-destructive',
    waiting: 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300',
    '': 'border-border text-muted-foreground/60'
};

/** The year at a glance: one letter per month, coloured by where its figures come from. */
export function MonthStrip({ months }: { months: TaxCardMonth[] }) {
    return (
        <ol className="flex gap-0.5" aria-label="Months">
            {months.map(({ month, source }) => (
                <li key={month} title={`${MONTHS[month - 1]}: ${SOURCE_TEXT[source]}`} className={cn('flex size-5 items-center justify-center rounded border text-[10px] leading-none', LOOK[source])}>
                    <span aria-hidden>{MONTHS[month - 1][0]}</span>
                    <span className="sr-only">
                        {MONTHS[month - 1]}: {SOURCE_TEXT[source]}
                    </span>
                </li>
            ))}
        </ol>
    );
}
