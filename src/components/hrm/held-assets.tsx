'use client';

import { Laptop } from 'lucide-react';

import { Badge, Button, Card } from '@/components/ui/base';
import { LoadingState } from '@/components/ui/states';
import { useHeldAssets } from '@/hooks/use-employees';
import { type HeldAsset } from '@/lib/api/employees';
import { extractApiError } from '@/lib/api/error';
import { formatCurrency } from '@/lib/format';

/** What tells one laptop from the next. */
const detail = (a: HeldAsset) => [a.asset_tag, a.model, a.serial_number && `serial ${a.serial_number}`, a.location].filter(Boolean).join(', ');

/** The assets themselves, for a card or a dialog. */
export function HeldAssetList({ assets }: { assets: HeldAsset[] }) {
    return (
        <ul className="divide-y divide-border">
            {assets.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                    <Laptop className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1">
                        <span className="font-medium">{a.name}</span>
                        <span className="block text-xs text-muted-foreground">{detail(a)}</span>
                    </span>
                    {a.status !== 'active' && <Badge variant="secondary">{a.status.replace(/_/g, ' ')}</Badge>}
                    {a.current_value != null && <span className="text-xs tabular-nums text-muted-foreground">Worth {formatCurrency(a.current_value)}</span>}
                </li>
            ))}
        </ul>
    );
}

/**
 * Company assets in somebody's name, read from the asset register in Inventory. Left out when the
 * plan has no register, and with `hideEmpty` also when the person holds nothing.
 */
export function HeldAssetsCard({ employeeId, title = 'Company assets', hint, emptyText = 'Nothing is in their name.', hideEmpty }: { employeeId: string; title?: string; hint?: string; emptyText?: string; hideEmpty?: boolean }) {
    const { data, isLoading, error, refetch } = useHeldAssets(employeeId);
    if (hideEmpty ? !data?.data.length : data && !data.available) return null;
    const assets = data?.data ?? [];
    return (
        <Card>
            <div className="border-b border-border p-4">
                <h3 className="text-sm font-bold text-foreground">{title}</h3>
                {hint && assets.length > 0 && <p className="text-xs text-muted-foreground">{hint}</p>}
            </div>
            {isLoading ? (
                <LoadingState />
            ) : error ? (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                    <span className="text-destructive">{extractApiError(error, 'The asset register did not answer')}</span>
                    <Button size="sm" variant="outline" onClick={() => refetch()}>
                        Try again
                    </Button>
                </div>
            ) : assets.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">{emptyText}</p>
            ) : (
                <HeldAssetList assets={assets} />
            )}
        </Card>
    );
}
