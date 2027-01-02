'use client';

import { AlertTriangle, UserX } from 'lucide-react';
import Link from 'next/link';

import { Card, CardContent, CardHeader } from '@/components/ui/base';
import { type PayrollIssue } from '@/lib/api/payroll';
import { cn } from '@/lib/utils';

/** The people behind some issues, each with everything there is to look at. */
function byPerson(issues: PayrollIssue[]) {
    const people = new Map<string, { id: string; name: string; number?: string; messages: string[] }>();
    for (const issue of issues) {
        const person = people.get(issue.employee_id) ?? { id: issue.employee_id, name: issue.employee_name, number: issue.employee_number, messages: [] };
        person.messages.push(issue.message);
        people.set(issue.employee_id, person);
    }
    return [...people.values()];
}

/**
 * What to put right before the run: people it would leave out, and people whose pay is worked out
 * but needs a second look. Each name opens the employee's page, where the detail is filled in.
 */
export function PreviewIssues({ issues, orgSlug }: { issues: PayrollIssue[]; orgSlug: string }) {
    const leftOut = byPerson(issues.filter((i) => i.level === 'left_out'));
    const check = byPerson(issues.filter((i) => i.level !== 'left_out'));
    if (!leftOut.length && !check.length) return null;

    const both = leftOut.length > 0 && check.length > 0;
    return (
        <div className={cn('grid gap-3', both && 'lg:grid-cols-2')}>
            {leftOut.length > 0 && (
                <IssueCard
                    icon={<UserX className="size-4 text-destructive" />}
                    title={`Left out of this run (${leftOut.length})`}
                    hint="Nobody here gets a payslip until the missing detail is filled in. Everybody else can still be paid."
                    people={leftOut}
                    orgSlug={orgSlug}
                />
            )}
            {check.length > 0 && (
                <IssueCard
                    icon={<AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />}
                    title={`Check before you run (${check.length})`}
                    hint="Pay is worked out for these people. Look at each point first."
                    people={check}
                    orgSlug={orgSlug}
                />
            )}
        </div>
    );
}

function IssueCard({ icon, title, hint, people, orgSlug }: { icon: React.ReactNode; title: string; hint: string; people: ReturnType<typeof byPerson>; orgSlug: string }) {
    return (
        <Card>
            <CardHeader>
                <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                    {icon} {title}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
            </CardHeader>
            <CardContent>
                <ul className="max-h-72 divide-y divide-border overflow-y-auto">
                    {people.map((p) => (
                        <li key={p.id} className="py-2 first:pt-0 last:pb-0">
                            <Link href={`/${orgSlug}/hrm/employees/${p.id}`} className="text-sm font-medium text-primary hover:underline">
                                {p.name || 'Unnamed employee'}
                            </Link>
                            {p.number && <span className="ml-2 text-xs text-muted-foreground">{p.number}</span>}
                            {p.messages.map((m) => (
                                <p key={m} className="text-sm text-muted-foreground">
                                    {m}
                                </p>
                            ))}
                        </li>
                    ))}
                </ul>
            </CardContent>
        </Card>
    );
}
