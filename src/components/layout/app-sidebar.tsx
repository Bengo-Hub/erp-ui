'use client';

import { AppSidebar as SharedAppSidebar, isSidebarItemActive, type AppSidebarGroup, type AppSidebarItem } from '@bengo-hub/shared-ui-lib/navigation';
import { FeatureLock } from '@bengo-hub/shared-ui-lib/subscription';
import { useTheme } from 'next-themes';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { useCallback, useMemo, useSyncExternalStore } from 'react';

import { APP_MENU, isMenuGroup, PLATFORM_MENU, type MenuGroup, type MenuLink } from '@/components/layout/menu-data';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useBranding } from '@/providers/branding-provider';
import { useAuthStore } from '@/store/auth';

/** Element id of the sidebar, for the topbar menu button's aria-controls. */
export const SIDEBAR_ID = 'app-sidebar';

const noSubscription = () => () => {};

/**
 * False in the server render and in the hydration pass, true from the first client render after
 * it. The menu depends on the signed-in profile, which the auth store restores from localStorage
 * before hydration while the server renders signed out: rendering the groups straight away made
 * the server HTML and the first client render disagree (Platform group, permission-gated
 * groups, the signed-in card), and the sidebar came out with groups shown twice.
 */
function useHydrated(): boolean {
    return useSyncExternalStore(
        noSubscription,
        () => true,
        () => false
    );
}

interface SidebarProps {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
}

/**
 * The shared AppSidebar (shared-ui-lib) fed from menu-data. Each top-level section's plain links
 * form a labelled group, and each module inside it (Employees, Payroll, Leave...) becomes its own
 * foldable group, so the HR modules keep their grouping on the single-level shared sidebar.
 * Permission and resource gates hide items; subscription features never hide, they show the
 * shared FeatureLock chip ("show, don't hide").
 */
export function AppSidebar({ open = false, onOpenChange }: SidebarProps) {
    const pathname = usePathname();
    const params = useParams();
    const orgSlug = (params?.orgSlug as string) || 'codevertex';
    const hydrated = useHydrated();
    // Until hydration is done the sidebar renders exactly what the server rendered: the shared
    // skeleton and no profile.
    const storedUser = useAuthStore((s) => s.user);
    const user = hydrated ? storedUser : null;
    const logout = useAuthStore((s) => s.logout);
    const { tenant, getServiceTitle } = useBranding();
    const { hasAnyPermission, hasResourceAccess, isPlatformOwner } = useAppPermissions();
    const { resolvedTheme, setTheme } = useTheme();

    const showPlatform = hydrated && (isPlatformOwner || !!user?.isPlatformOwner);

    const canSee = useCallback((link: MenuLink) => (!link.permissions?.length || hasAnyPermission(link.permissions)) && (!link.resourcePrefixes?.length || hasResourceAccess(link.resourcePrefixes)), [hasAnyPermission, hasResourceAccess]);

    const groups = useMemo<AppSidebarGroup[]>(() => {
        const base = `/${orgSlug}`;
        const toItem = (link: MenuLink, module?: MenuGroup): AppSidebarItem => ({
            key: link.externalUrl ? link.to : `${base}${link.to}`,
            label: link.label,
            href: link.externalUrl ? link.externalUrl.replace('{org}', orgSlug) : `${base}${link.to}`,
            // Module children carry no icon of their own; the module's icon keeps the rail readable.
            icon: link.icon ?? module?.icon,
            feature: link.feature ?? module?.feature,
            exact: link.to === '',
            hidden: !canSee(link)
        });

        const out: AppSidebarGroup[] = [];
        for (const section of APP_MENU) {
            const links = section.items.filter((i): i is MenuLink => !isMenuGroup(i));
            if (links.length > 0) {
                out.push({ key: section.label, label: section.label, items: links.map((l) => toItem(l)) });
            }
            for (const item of section.items) {
                if (!isMenuGroup(item)) continue;
                out.push({
                    key: `${section.label}/${item.label}`,
                    label: item.label,
                    items: item.children.map((c) => toItem(c, item)),
                    defaultOpen: false
                });
            }
        }
        out.push({ key: 'platform', label: 'Platform', hidden: !showPlatform, items: PLATFORM_MENU.map((l) => toItem(l)) });
        return out;
    }, [orgSlug, canSee, showPlatform]);

    // Longest match wins, so "/settings" (Company) is not lit up beside "/settings/branding".
    const internalItems = useMemo(() => groups.flatMap((g) => (g.hidden ? [] : g.items)).filter((i) => !i.hidden && i.href.startsWith('/')), [groups]);
    const isActive = useCallback((item: AppSidebarItem, path: string | null | undefined) => isSidebarItemActive(item, path) && !internalItems.some((o) => o.href.length > item.href.length && isSidebarItemActive(o, path)), [internalItems]);

    const roles = user?.roles ?? [];

    return (
        <SharedAppSidebar
            id={SIDEBAR_ID}
            brand={{
                name: getServiceTitle('HR'),
                logoUrl: tenant?.logoUrl ?? null,
                href: `/${orgSlug}`,
                badge: showPlatform ? 'Platform' : undefined
            }}
            groups={groups}
            loading={!hydrated}
            pathname={pathname}
            isActive={isActive}
            renderFeatureLock={(feature, node) => (
                <FeatureLock feature={feature} mode="badge">
                    {node}
                </FeatureLock>
            )}
            LinkComponent={Link}
            user={user ? { name: user.fullName || user.email?.split('@')[0], email: user.email, subtitle: roles[0] ?? 'Staff' } : null}
            onSignOut={() => logout()}
            theme={{ isDark: resolvedTheme === 'dark', onToggle: () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark') }}
            mobileOpen={open}
            onMobileOpenChange={onOpenChange}
        />
    );
}
