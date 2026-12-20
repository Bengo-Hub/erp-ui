'use client';

import { ChevronDown, Menu, Settings, User } from 'lucide-react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { useState } from 'react';

import { OutletFilter } from '@/components/outlet/outlet-filter';
import { TenantFilter } from '@/components/outlet/tenant-filter';
import { ThemeToggle } from '@/components/theme-toggle';
import { useBranding } from '@/providers/branding-provider';
import { useAuthStore } from '@/store/auth';
import { useVisibleServices, serviceTagsFromAccessToken, AppSwitcherGrid, AppSwitcherTrigger, type ServiceKey } from '@bengo-hub/shared-ui-lib/app-switcher';
import { AccountPanel } from '@bengo-hub/shared-ui-lib/account-panel';

// erp-ui never wired the shared app-switcher before — this is its first adoption, not a
// migration. 'erp' itself is omitted (never links to itself, mirrors every other *-ui).
const SERVICE_URLS: Partial<Record<ServiceKey, string>> = {
    pos: process.env.NEXT_PUBLIC_POS_UI_URL ?? 'https://pos.codevertexafrica.com',
    inventory: process.env.NEXT_PUBLIC_INVENTORY_UI_URL ?? 'https://inventory.codevertexafrica.com',
    treasury: process.env.NEXT_PUBLIC_TREASURY_UI_URL ?? 'https://books.codevertexafrica.com',
    marketflow: process.env.NEXT_PUBLIC_MARKETFLOW_UI_URL ?? 'https://marketflow.codevertexafrica.com',
    ordering: process.env.NEXT_PUBLIC_ORDERING_UI_URL ?? 'https://ordering.codevertexafrica.com',
    subscriptions: process.env.NEXT_PUBLIC_SUBSCRIPTIONS_UI_URL ?? 'https://pricing.codevertexafrica.com',
    auth: process.env.NEXT_PUBLIC_AUTH_UI_URL ?? 'https://accounts.codevertexafrica.com',
    projects: process.env.NEXT_PUBLIC_PROJECTS_UI_URL ?? 'https://projects.codevertexafrica.com',
    afya: process.env.NEXT_PUBLIC_HOSPITAL_UI_URL ?? 'https://afya.codevertexafrica.com',
    ticketing: process.env.NEXT_PUBLIC_TICKETING_UI_URL ?? 'https://ticketing.codevertexafrica.com',
    logistics: process.env.NEXT_PUBLIC_LOGISTICS_UI_URL ?? 'https://logistics.codevertexafrica.com',
    library: process.env.NEXT_PUBLIC_LIBRARY_UI_URL ?? 'https://library.codevertexafrica.com',
    truload: process.env.NEXT_PUBLIC_TRULOAD_UI_URL ?? 'https://truload.codevertexafrica.com',
    // maskaniapp is the Maskani app (owner and estate portals); maskani.* is the public marketplace.
    maskani: process.env.NEXT_PUBLIC_MASKANI_UI_URL ?? 'https://maskaniapp.codevertexafrica.com',
    mail: process.env.NEXT_PUBLIC_MAIL_UI_URL ?? 'https://webmail.codevertexafrica.com'
};

const AUTH_API_URL =
    process.env.NEXT_PUBLIC_AUTH_API_URL || process.env.NEXT_PUBLIC_SSO_URL || 'https://sso.codevertexafrica.com';

export function AppTopbar({ onMenuClick, menuControls }: { onMenuClick?: () => void; menuControls?: string }) {
    const params = useParams();
    const pathname = usePathname() || '';
    const orgSlug = (params?.orgSlug as string) || 'codevertex';
    // The cross-tenant drill-in is confined to the platform section: the main app
    // always operates on the owner's OWN business (see OrgShell off-platform reset).
    const isPlatformRoute = /\/platform(\/|$)/.test(pathname);
    const user = useAuthStore((s) => s.user);
    const logout = useAuthStore((s) => s.logout);
    const redirectToSSO = useAuthStore((s) => s.redirectToSSO);
    const { getServiceTitle } = useBranding();
    const [profileOpen, setProfileOpen] = useState(false);

    const name = user?.fullName || user?.email?.split('@')[0] || 'Account';
    const role = user?.roles?.[0] || 'Staff';

    // The App Store shows every real service to every authenticated user in the tenant — each
    // destination service already enforces its own RBAC + subscription gating on arrival.
    // A service outside the plan stays visible as "Not in your plan" with a link to the plans page
    // (shared-ui-lib default), so tenants discover the rest of the suite without hitting a 403.
    const session = useAuthStore((s) => s.session);
    const services = useVisibleServices({
        orgSlug,
        urls: SERVICE_URLS,
        canManageLinks: true,
        activeServiceTags: serviceTagsFromAccessToken(session?.accessToken),
        upgradeUrl: SERVICE_URLS.subscriptions ? `${SERVICE_URLS.subscriptions}/${orgSlug}` : null
    });

    return (
        <header className="sticky top-0 z-30 h-16 border-b border-border bg-background/80 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between">
            <div className="flex items-center gap-3 flex-1 min-w-0">
                <button type="button" onClick={onMenuClick} className="lg:hidden inline-flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Open menu" aria-controls={menuControls}>
                    <Menu className="h-5 w-5" />
                </button>
                {/* The title keeps its width (capped) and the filters shrink first: at tablet width the
                    filters used to squeeze the title down to "Co...". */}
                <h1 className="shrink-0 text-base sm:text-lg font-bold text-foreground truncate max-w-40 md:max-w-56 lg:max-w-none">{getServiceTitle('HR')}</h1>
                {/* No min-w-0 here: a filter may narrow to its button's own minimum, never below it,
                    or the button spills out under the theme toggle. */}
                {isPlatformRoute && <TenantFilter className="hidden md:block shrink" />}
                <OutletFilter className="hidden md:block shrink" />
            </div>

            <div className="flex items-center gap-1 sm:gap-2">
                <ThemeToggle />

                {user && <AppSwitcherTrigger services={services} />}

                <div className="h-6 w-px bg-border mx-1 hidden sm:block" />
                {user && (
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setProfileOpen((v) => !v)}
                            className="flex items-center gap-2 rounded-full hover:bg-muted p-1 pr-2 transition-colors"
                            aria-haspopup="true"
                            aria-expanded={profileOpen}
                            aria-label="Open profile menu"
                        >
                            <div className="size-9 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-xs font-bold">{name[0]?.toUpperCase() ?? <User className="h-4 w-4" />}</div>
                            {/* Name and role only from desktop width: at tablet width they took the room
                                the title and outlet filter need, and the filter ran under the right group. */}
                            <div className="hidden lg:block text-left">
                                <p className="text-xs font-semibold text-foreground truncate max-w-30">{name}</p>
                                <p className="text-[10px] font-medium text-muted-foreground capitalize">{role}</p>
                            </div>
                            <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform hidden sm:block ${profileOpen ? 'rotate-180' : ''}`} />
                        </button>

                        <AccountPanel
                            open={profileOpen}
                            onClose={() => setProfileOpen(false)}
                            user={{ name, email: user?.email ?? '' }}
                            onSignOut={() => {
                                setProfileOpen(false);
                                logout();
                            }}
                            // Listed only when two or more of the person's organisations use ERP and they
                            // own or administer them; switching signs in again for that organisation.
                            orgSwitcher={{
                                authApiBase: AUTH_API_URL,
                                getAccessToken: () => useAuthStore.getState().session?.accessToken,
                                service: 'erp',
                                currentSlug: orgSlug,
                                userKey: (user as any)?.id ?? user?.email ?? null,
                                onSwitch: (slug: string) => void redirectToSSO(slug, `/${slug}`)
                            }}
                        >
                            <div className="flex flex-col gap-3">
                                <p className="text-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{role}</p>
                                <Link href={`/${orgSlug}/settings`} onClick={() => setProfileOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-foreground hover:bg-secondary">
                                    <Settings className="h-4 w-4" /> Settings
                                </Link>
                                <AppSwitcherGrid services={services} onNavigate={() => setProfileOpen(false)} />
                            </div>
                        </AccountPanel>
                    </div>
                )}
            </div>
        </header>
    );
}
