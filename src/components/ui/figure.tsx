import { type ReactNode } from 'react';

/** A number with its name above it, for the head of a page or card. */
export function Figure({ label, value }: { label: string; value: ReactNode }) {
    return (
        <div>
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-lg font-bold tabular-nums">{value}</p>
        </div>
    );
}
