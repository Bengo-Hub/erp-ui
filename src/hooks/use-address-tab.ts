'use client';

import { usePathname, useSearchParams } from 'next/navigation';

/**
 * The open tab of a page, kept in the page address (`?tab=payments`), so a link can open it. The first
 * tab needs no name in the address. Another tab starts without the filters of the one before, except
 * those named in `shared`, such as the month of the whole page.
 */
export function useAddressTab<K extends string>(keys: readonly [K, ...K[]], shared: readonly string[] = []): [K, (key: string) => void] {
    const asked = useSearchParams().get('tab');
    const pathname = usePathname();
    const tab = keys.find((k) => k === asked) ?? keys[0];
    const open = (key: string) => {
        const now = new URLSearchParams(window.location.search);
        const next = new URLSearchParams(key === keys[0] ? undefined : { tab: key });
        for (const name of shared) if (now.has(name)) next.set(name, now.get(name)!);
        const query = next.toString();
        window.history.replaceState(null, '', query ? `${pathname}?${query}` : pathname);
    };
    return [tab, open];
}
