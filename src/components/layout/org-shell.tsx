'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useParams, usePathname } from 'next/navigation';

import { AppSidebar, SIDEBAR_ID } from '@/components/layout/app-sidebar';
import { AppTopbar } from '@/components/layout/app-topbar';
import { Breadcrumb } from '@/components/layout/breadcrumb';
import { TenantScope } from '@/components/layout/tenant-scope';
import { Footer } from '@/components/footer';
import { PWARegistration } from '@/components/pwa-registration';
import { SubscriptionBanner } from '@/components/subscription/subscription-banner';
import { VerifyEmailPrompt } from '@/components/auth/VerifyEmailPrompt';
import { ApproverSignaturePrompt } from '@/components/signature/approver-signature-prompt';
import { AuthProvider } from '@/providers/auth-provider';
import { BrandingProvider } from '@/providers/branding-provider';
import { QueryProvider } from '@/providers/query-provider';
import { SubscriptionEntitlementsProvider } from '@/providers/subscription-entitlements-provider';
import { ServiceLock } from '@bengo-hub/shared-ui-lib/subscription';

/** Injects the per-tenant manifest link so PWA installs are tenant-scoped. */
function ManifestLink() {
    const params = useParams();
    const orgSlug = params?.orgSlug as string | undefined;
    useEffect(() => {
        if (!orgSlug) return;
        const href = `/${orgSlug}/manifest.webmanifest`;
        let link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
        if (!link) {
            link = document.createElement('link');
            link.rel = 'manifest';
            document.head.appendChild(link);
        }
        if (link.href !== new URL(href, window.location.href).href) link.href = href;
    }, [orgSlug]);
    return null;
}

/** Sidebar, topbar, notices and the page itself. */
function Workspace({ children }: { children: ReactNode }) {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    return (
        <>
            <PWARegistration />
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
            >
                Skip to content
            </a>
            <div className="flex h-screen overflow-hidden bg-background">
                <AppSidebar open={sidebarOpen} onOpenChange={setSidebarOpen} />
                <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                    <AppTopbar menuControls={SIDEBAR_ID} onMenuClick={() => setSidebarOpen(true)} />
                    <SubscriptionBanner />
                    <VerifyEmailPrompt />
                    <ApproverSignaturePrompt />
                    <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto bg-accent/5 flex flex-col">
                        <Breadcrumb />
                        {/* Whole-module gate: a tenant whose plan does not cover "erp" sees the named-plan
                            upgrade card here instead of every page answering 403 with a generic toast. The
                            sidebar, topbar and breadcrumb stay, so billing and settings remain reachable. */}
                        {/* Grow with the content (never shrink): min-h-full + flex-1 capped the wrapper at
                            the viewport, so tall pages spilled under the footer and it drew over them. */}
                        <div className="flex-[1_0_auto]">
                            <ServiceLock serviceTag="erp" mode="block" title="ERP needs a plan upgrade">
                                {children}
                            </ServiceLock>
                        </div>
                        <Footer />
                    </main>
                </div>
            </div>
        </>
    );
}

/** Tenant shell: providers + sidebar + topbar + content. */
export function OrgShell({ children }: { children: ReactNode }) {
    const pathname = usePathname() || '';
    // Auth pages render full-screen, without the sidebar/topbar chrome.
    const isAuthPage = /\/auth(\/|$)/.test(pathname);

    return (
        <QueryProvider>
            <BrandingProvider>
                <AuthProvider>
                    <ManifestLink />
                    {isAuthPage ? (
                        children
                    ) : (
                        <TenantScope>
                            <SubscriptionEntitlementsProvider>
                                <Workspace>{children}</Workspace>
                            </SubscriptionEntitlementsProvider>
                        </TenantScope>
                    )}
                </AuthProvider>
            </BrandingProvider>
        </QueryProvider>
    );
}
