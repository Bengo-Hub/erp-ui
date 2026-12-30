'use client';

import { usePathname, useSearchParams } from 'next/navigation';

import { type ListParams } from '@/lib/api/drf';
import { filterParams, readFilters, writeFilters, type FilterValues } from '@/lib/filters';
import { PAGE_SIZE } from '@/lib/hrm';

export interface Filters<V extends FilterValues = FilterValues> {
    values: V;
    defaults: V;
    /** The filled values, ready for the API. */
    params: FilterValues;
    /** The filled values with the page, for a paged list. */
    list: ListParams;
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

    const params = filterParams(values);
    const page = Math.max(1, Number(address.get('page')) || 1);

    return {
        values,
        defaults,
        params,
        list: { ...params, page, page_size: PAGE_SIZE },
        page,
        setPage: (page) => set({ page: String(page) }),
        set,
        clear: () => set(defaults)
    };
}
