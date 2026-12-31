'use client';

import { Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { COMPONENT_NOUN, PayComponentDialog } from '@/components/payroll/pay-component-dialog';
import { Badge, Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { Switch } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { Tabs } from '@/components/ui/tabs';
import { IconButton } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useFilters } from '@/hooks/use-filters';
import { useDeletePayComponent, usePayComponents, useRevertComponent, useSetComponentActive } from '@/hooks/use-payroll-settings';
import { type ComponentCategory, type PayrollComponent } from '@/lib/api/payroll-settings';
import { type FilterField, type FilterValues } from '@/lib/filters';
import { PAGE_SIZE } from '@/lib/hrm';
import { givenTo, isManaged, matchingComponents, monthsOf, taxLabel, UNIT_TYPES, workedOutBy } from '@/lib/pay-component';
import { type PrintColumn } from '@/lib/print-sheet';
import { formatMoney } from '@/lib/utils';

import { SourceBadge, sourceLabel } from './_source-badge';
import { usePayrollSettingsTabs } from './_tabs';

const FIELDS: FilterField[] = [
    { kind: 'search', key: 'search', label: 'Search name or description' },
    {
        kind: 'choice',
        key: 'on',
        label: 'On or off',
        options: [
            { value: 'yes', label: 'Switched on' },
            { value: 'no', label: 'Switched off' }
        ]
    },
    {
        kind: 'choice',
        key: 'given',
        label: 'Given to',
        options: [
            { value: 'everyone', label: 'Everyone' },
            { value: 'chosen', label: 'Chosen people' }
        ]
    }
];

const right = { className: 'text-right', headerClassName: 'text-right' };
const isOn = (c: PayrollComponent) => c.is_active !== false;
const percent = (value: string | number | undefined, base?: string) => `${Number(value)}% of ${base === 'gross' ? 'gross' : 'basic'} pay`;

/** What it comes to: a fixed amount, a percentage or a rate, else where the amount comes from. */
function valueOf(c: PayrollComponent): string {
    if (workedOutBy(c)) return workedOutBy(c);
    if (c.calculation === 'percentage') return percent(c.percentage, c.percent_of);
    if (c.calculation === 'units') return `${formatMoney(c.unit_rate)} ${UNIT_TYPES.find((u) => u.value === c.unit_type)?.one ?? 'each'}${Number(c.quantity) ? `, ${Number(c.quantity)} a month` : ''}`;
    return Number(c.amount) ? formatMoney(c.amount) : 'Set for each person';
}

function employerPartOf(c: PayrollComponent): string {
    if (Number(c.employer_percentage)) return percent(c.employer_percentage, c.percent_of);
    return Number(c.employer_amount) ? formatMoney(c.employer_amount) : '';
}

/** A platform component the company changed or switched to something else than the default. */
const canRestore = (c: PayrollComponent) => !!c.is_platform && (!!c.customised || (c.default_active !== undefined && c.is_active !== c.default_active));

/** The earnings, deductions or benefits payroll can use, the platform's and the company's own. */
export function PayComponentManager({ tabKey, category }: { tabKey: string; category: ComponentCategory }) {
    const { tabs, active, onChange } = usePayrollSettingsTabs(tabKey);
    const { hasPermission } = useAppPermissions();
    const canManage = hasPermission('hrm.payroll.manage');
    const noun = COMPONENT_NOUN[category];
    const isDeduction = category === 'Deductions';

    const filters = useFilters({ search: '', on: '', given: '' });
    const { data: all, isLoading, error, refetch } = usePayComponents(category);
    const matching = (values: FilterValues) => matchingComponents(all ?? [], values);
    const found = matching(filters.values);
    const query = { data: all && { results: found.slice((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE), count: found.length }, isLoading, error, refetch };

    const [editing, setEditing] = useState<PayrollComponent | 'new' | null>(null);
    const [restoring, setRestoring] = useState<PayrollComponent | null>(null);
    const [deleting, setDeleting] = useState<PayrollComponent | null>(null);
    const setActive = useSetComponentActive();
    const restore = useRevertComponent();
    const remove = useDeletePayComponent();

    const columns: Column<PayrollComponent>[] = [
        {
            header: 'Name',
            cell: (c) => (
                <>
                    <span className="font-medium">{c.name}</span>
                    {c.description && <span className="block max-w-md text-xs text-muted-foreground">{c.description}</span>}
                    {monthsOf(c) && <span className="block text-xs text-muted-foreground">{monthsOf(c)}</span>}
                </>
            )
        },
        { header: isDeduction ? "The employee's part" : 'How much', cell: valueOf },
        ...(isDeduction ? [{ header: "The employer's part", cell: employerPartOf }] : [{ header: 'Tax', cell: taxLabel }]),
        { header: 'Given to', cell: givenTo },
        { header: 'Source', cell: (c) => <SourceBadge source={c.source} platform={c.is_platform} /> },
        {
            header: 'On',
            cell: (c) =>
                // Payroll adds the lines of a managed item only when there is something to add, so it stays on.
                canManage && !isManaged(c) ? (
                    <Switch checked={isOn(c)} disabled={setActive.isPending} onChange={(next) => setActive.mutate({ id: c.id, active: next })} />
                ) : (
                    <Badge variant={isOn(c) ? 'success' : 'secondary'}>{isOn(c) ? 'On' : 'Off'}</Badge>
                )
        },
        ...(canManage
            ? [
                  {
                      header: '',
                      ...right,
                      cell: (c: PayrollComponent) => (
                          <div className="flex justify-end gap-1">
                              {canRestore(c) && (
                                  <IconButton label="Back to the platform default" onClick={() => setRestoring(c)}>
                                      <RotateCcw className="size-4" />
                                  </IconButton>
                              )}
                              {!c.statutory && (
                                  <IconButton label={`Edit ${c.name}`} onClick={() => setEditing(c)}>
                                      <Pencil className="size-4" />
                                  </IconButton>
                              )}
                              {!c.is_platform && (
                                  <IconButton label={`Delete ${c.name}`} onClick={() => setDeleting(c)}>
                                      <Trash2 className="size-4 text-destructive" />
                                  </IconButton>
                              )}
                          </div>
                      )
                  }
              ]
            : [])
    ];

    const print: PrintColumn<PayrollComponent>[] = [
        { header: 'Name', text: (c) => c.name, width: 1.5 },
        { header: 'Description', text: (c) => c.description, width: 2 },
        { header: isDeduction ? "The employee's part" : 'How much', text: valueOf, width: 1.4 },
        ...(isDeduction ? [{ header: "The employer's part", text: employerPartOf, width: 1.2 }] : [{ header: 'Tax', text: taxLabel, width: 1.2 }]),
        { header: 'Given to', text: givenTo, width: 1.1 },
        { header: 'Months', text: monthsOf },
        { header: 'Source', text: (c) => sourceLabel(c.source, c.is_platform) },
        { header: 'On', text: (c) => (isOn(c) ? 'On' : 'Off'), width: 0.5 }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader title="Payroll Settings" subtitle="Components, loans, formulas & statutory rates" />
            <Tabs tabs={tabs} active={active} onChange={onChange} />
            <p className="text-sm text-muted-foreground">Switch on what your company uses. Your changes to a platform default count for your company only, and you can go back to the default at any time.</p>

            <FilteredTable
                filters={filters}
                fields={FIELDS}
                noun={noun}
                query={query}
                print={{ title: category, columns: print, load: async (values) => matching(values as FilterValues) }}
                actions={
                    canManage && (
                        <Button size="sm" onClick={() => setEditing('new')}>
                            <Plus className="mr-1.5 size-4" /> Add {noun}
                        </Button>
                    )
                }
                columns={columns}
                rowKey={(c) => c.id}
                emptyTitle={`No ${noun}s`}
            />

            {editing && <PayComponentDialog key={editing === 'new' ? 'new' : editing.id} category={category} component={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}

            <ConfirmDialog
                open={!!restoring}
                title={`Go back to the platform default of ${restoring?.name ?? ''}?`}
                description={restoring && `What your company changed is dropped, and it is switched ${restoring.default_active ? 'on' : 'off'} as the platform has it.`}
                confirmLabel="Use the default"
                loading={restore.isPending}
                onCancel={() => setRestoring(null)}
                onConfirm={() => restoring && restore.mutate(restoring.id, { onSettled: () => setRestoring(null) })}
            />
            <ConfirmDialog
                open={!!deleting}
                title={`Delete ${deleting?.name ?? ''}?`}
                description="Payslips that already have it stay as they are."
                confirmLabel="Delete"
                destructive
                loading={remove.isPending}
                onCancel={() => setDeleting(null)}
                onConfirm={() => deleting && remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })}
            />
        </div>
    );
}
