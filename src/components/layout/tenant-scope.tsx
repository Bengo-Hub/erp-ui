'use client';

import { useQuery, useQueryClient, type Query } from '@tanstack/react-query';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';

import { Button } from '@/components/ui/base';
import { EmptyState, LoadingState } from '@/components/ui/states';
import { fetchTenantBySlug } from '@/lib/api/tenant';
import { useAuthStore } from '@/store/auth';
import { useOutletFilterStore } from '@/store/outlet-filter';
import { useTenantFilterStore, type TenantOption } from '@/store/tenant-filter';

/** Queries about the person or the platform; they stay when the organisation or outlet changes. */
const KEEP = new Set(['auth', 'platform_tenants_list', 'tenant-scope', 'tenant-brand', 'outlets']);
const ofTenant = (query: Query) => !KEEP.has(String(query.queryKey[0]));

/** The same page under another organisation. Record pages lead to their list, as a record belongs to one organisation. */
export function pathForTenant(pathname: string, slug: string): string {
    const rest: string[] = [];
    for (const part of pathname.split('/').slice(2)) {
        if (/^(\d+|new|[0-9a-f]{8}-[0-9a-f-]{27})$/i.test(part)) break;
        rest.push(part);
    }
    return ['', slug, ...rest].join('/');
}

/**
 * Keeps every page inside one organisation, the one in the address.
 *
 * - A person who belongs to another organisation is sent to the same page of their own. The API
 *   scopes by the signed-in person anyway, so without this they would see their own data under a
 *   foreign name.
 * - The platform owner works on the organisation in the address: it is looked up and selected before
 *   any page loads, so no page ever mixes in the platform's own records.
 * - On /platform nothing is selected until the owner chooses an organisation there.
 *
 * Changing the organisation or the outlet drops what was loaded for the last one.
 */
export function TenantScope({ children }: { children: ReactNode }) {
    const slug = String(useParams()?.orgSlug ?? '');
    const pathname = usePathname() || '';
    const router = useRouter();
    const queryClient = useQueryClient();
    const user = useAuthStore((s) => s.user);
    const own = user?.tenantSlug ?? '';
    const isOwner = !!user?.isPlatformOwner;
    const isPlatformRoute = /^\/[^/]+\/platform(\/|$)/.test(pathname);

    const stranger = !!user && !isOwner && !!own && !!slug && slug.toLowerCase() !== own.toLowerCase();
    useEffect(() => {
        if (stranger) router.replace(pathForTenant(pathname, own));
    }, [stranger, pathname, own, router]);

    const lookUp = isOwner && !isPlatformRoute && !!slug;
    const tenant = useQuery({
        queryKey: ['tenant-scope', slug],
        queryFn: async (): Promise<TenantOption> => {
            const found = await fetchTenantBySlug(slug);
            if (found?.id) return { id: found.id, slug: found.slug || slug, name: found.name || slug };
            if (slug === own && user?.tenantId) return { id: user.tenantId, slug, name: slug };
            throw new Error('unknown organisation');
        },
        enabled: lookUp,
        retry: 1,
        staleTime: 10 * 60_000
    });

    // What the pages below are scoped to. They render only once it matches the address.
    const wanted = isPlatformRoute ? 'platform' : slug;
    const scope = useTenantFilterStore((s) => s.scope);
    const target = lookUp ? tenant.data : null;
    useEffect(() => {
        if (stranger || scope === wanted || target === undefined) return;
        useOutletFilterStore.getState().useFor(wanted);
        if (scope !== null) queryClient.removeQueries({ predicate: ofTenant });
        useTenantFilterStore.getState().open(wanted, target);
    }, [stranger, scope, wanted, target, queryClient]);

    // Another outlet, or another organisation chosen on a platform page: load the page's data again.
    // Rows of another organisation disappear at once; for another outlet they stay until the new ones
    // are there, so an open form keeps what was typed.
    const outletId = useOutletFilterStore((s) => s.selectedOutlet?.id ?? '');
    const selectedId = useTenantFilterStore((s) => s.selected?.id ?? '');
    const loadedFor = useRef({ scope: '', selectedId: '', outletId: '' });
    useEffect(() => {
        if (scope === null || scope !== wanted) return;
        const before = loadedFor.current;
        loadedFor.current = { scope, selectedId, outletId };
        if (before.scope !== scope) return;
        if (before.selectedId !== selectedId) void queryClient.resetQueries({ predicate: ofTenant });
        else if (before.outletId !== outletId) void queryClient.invalidateQueries({ predicate: ofTenant });
    }, [scope, wanted, selectedId, outletId, queryClient]);

    if (lookUp && tenant.isError) {
        return (
            <EmptyState
                title={`"${slug}" could not be opened`}
                description="The address names an organisation that does not exist, or it could not be reached."
                action={
                    <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => void tenant.refetch()}>
                            Try again
                        </Button>
                        {own && own !== slug && (
                            <Button size="sm" onClick={() => router.replace(`/${own}`)}>
                                Open your own
                            </Button>
                        )}
                    </div>
                }
            />
        );
    }
    if (stranger || scope !== wanted) return <LoadingState label="Opening…" />;
    return <>{children}</>;
}
