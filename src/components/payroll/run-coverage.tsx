'use client';

import { AlertTriangle, Calculator } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

import { PermissionGate } from '@/components/auth/permission-gate';
import { Button } from '@/components/ui/base';
import { useRunCoverage } from '@/hooks/use-payroll';
import { coverageGroups, type CoverageGroup, namesText } from '@/lib/run-coverage';

/**
 * Says who a payroll month leaves out, compared with a run for everybody. Every page that shows payslips of
 * a month carries it, so a part of a payroll never looks like the whole one. Nothing shows when all agree.
 */
export function RunCoverageNotice({ month }: { month: string }) {
    const { orgSlug } = useParams<{ orgSlug: string }>();
    const { data, error, refetch } = useRunCoverage(month);

    if (error) {
        return (
            <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                The check whether everybody is on this payroll did not work.
                <Button size="sm" variant="outline" onClick={() => void refetch()}>
                    Check again
                </Button>
            </p>
        );
    }
    const groups = data ? coverageGroups(data) : [];
    if (!groups.length) return null;

    return (
        <section role="status" aria-label="Who is missing from this payroll" className="flex flex-wrap items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-left text-sm">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
            <div className="min-w-0 flex-1 basis-64 space-y-3">
                {groups.map((g) => (
                    <Group key={g.key} group={g} orgSlug={orgSlug} />
                ))}
            </div>
            {groups.some((g) => g.rerun) && (
                <PermissionGate permission="hrm.payroll.process">
                    <Link
                        href={`/${orgSlug}/payroll/process?month=${month}`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        <Calculator className="size-4" aria-hidden /> Run for everyone
                    </Link>
                </PermissionGate>
            )}
        </section>
    );
}

function Group({ group, orgSlug }: { group: CoverageGroup; orgSlug: string }) {
    return (
        <div>
            <p className="font-semibold text-foreground">{group.title}</p>
            <p className="text-muted-foreground">{group.hint}</p>
            <details className="mt-1">
                <summary className="cursor-pointer text-foreground hover:underline">{namesText(group.people.map((p) => p.name))}</summary>
                <ul className="mt-2 max-h-72 divide-y divide-amber-500/20 overflow-y-auto">
                    {group.people.map((p) => (
                        <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-1.5">
                            <Link href={`/${orgSlug}/hrm/employees/${p.id}`} className="font-medium text-primary hover:underline">
                                {p.name}
                                {p.number && <span className="ml-2 text-xs font-normal text-muted-foreground">{p.number}</span>}
                            </Link>
                            <span className="text-muted-foreground">{p.detail}</span>
                        </li>
                    ))}
                </ul>
            </details>
        </div>
    );
}
