'use client';

import { ChevronRight, Home } from 'lucide-react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';

import { crumbsOf } from '@/lib/breadcrumbs';

/** The steps to this page, from the path after the /{orgSlug} segment. */
export function Breadcrumb() {
    const pathname = usePathname() || '';
    const params = useParams();
    const orgSlug = (params?.orgSlug as string) || '';

    const crumbs = crumbsOf(pathname.replace(new RegExp(`^/${orgSlug}`), ''));
    if (crumbs.length === 0) return null;

    return (
        <nav className="flex items-center gap-1.5 px-4 sm:px-6 py-3 text-xs text-muted-foreground" aria-label="Breadcrumb">
            <Link href={`/${orgSlug}`} className="flex items-center gap-1 hover:text-foreground">
                <Home className="size-3.5" />
            </Link>
            {crumbs.map((c, i) => (
                <span key={c.path} className="flex items-center gap-1.5">
                    <ChevronRight className="size-3.5 text-muted-foreground/50" />
                    {c.link ? (
                        <Link href={`/${orgSlug}/${c.path}`} className="hover:text-foreground">
                            {c.label}
                        </Link>
                    ) : (
                        <span className={i === crumbs.length - 1 ? 'font-semibold text-foreground' : undefined}>{c.label}</span>
                    )}
                </span>
            ))}
        </nav>
    );
}
