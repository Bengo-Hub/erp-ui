'use client';

import { usePathname, useSearchParams } from 'next/navigation';

import { filterParams, readFilters, writeFilters, type FilterValues } from '@/lib/filters';

export interface Filters<V extends FilterValues = FilterValues> {
    values: V;
    defaults: V;
    /** The filled values, ready for the API. */
    params: FilterValues;
    page: number;
    setPage: (page: number) => void;
    set: (patch: Partial<FilterValues>) => void;
    clear: () => void;
}

/**
 * The filters and the page number of a list, kept in the page address: they apply at once, survive a
 * reload, and a filtered list can be sent to somebody as a link. `defaults` names every filter of the
 * list with its starting value.
 */
export function useFilters<V extends FilterValues>(defaults: V): Filters<V> {
    const address = useSearchParams();
    const pathname = usePathname();
    const values = readFilters(defaults, address);

    // The address itself is read when something changes, so two changes in a row both stay.
    const set = (patch: Partial<FilterValues>) => {
        const query = writeFilters({ ...defaults, page: '1' }, window.location.search, patch);
        window.history.replaceState(null, '', query ? `${pathname}?${query}` : pathname);
    };

    return {
        values,
        defaults,
        params: filterParams(values),
        page: Math.max(1, Number(address.get('page')) || 1),
        setPage: (page) => set({ page: String(page) }),
        set,
        clear: () => set(defaults)
    };
}
