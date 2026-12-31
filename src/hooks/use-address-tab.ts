'use client';

import { usePathname, useSearchParams } from 'next/navigation';

/**
 * The open tab of a page, kept in the page address (`?tab=payments`), so a link can open it. The first
 * tab needs no name in the address. Another tab starts without the filters of the one before.
 */
export function useAddressTab<K extends string>(keys: readonly [K, ...K[]]): [K, (key: string) => void] {
    const asked = useSearchParams().get('tab');
    const pathname = usePathname();
    const tab = keys.find((k) => k === asked) ?? keys[0];
    return [tab, (key) => window.history.replaceState(null, '', key === keys[0] ? pathname : `${pathname}?tab=${key}`)];
}
