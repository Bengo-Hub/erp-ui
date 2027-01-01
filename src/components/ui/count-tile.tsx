import { cn } from '@/lib/utils';

/** A number that filters the list below it. */
export function CountTile({ label, count, on, onClick }: { label: string; count?: number; on: boolean; onClick: () => void }) {
    return (
        <button
            type="button"
            aria-pressed={on}
            onClick={onClick}
            className={cn(
                'min-w-28 flex-1 rounded-xl border bg-card px-4 py-3 text-left shadow-sm transition-colors hover:bg-accent/5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring sm:flex-none',
                on ? 'border-primary ring-1 ring-primary' : 'border-border'
            )}
        >
            <span className="block text-xl font-bold tabular-nums text-foreground">{count ?? '…'}</span>
            <span className="block text-xs text-muted-foreground">{label}</span>
        </button>
    );
}
