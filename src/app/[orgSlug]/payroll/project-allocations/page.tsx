'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/base';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { type Column } from '@/components/ui/data-table';
import { FilteredTable } from '@/components/ui/filtered-table';
import { PageHeader } from '@/components/ui/page-header';
import { IconButton } from '@/components/ui/tooltip';
import { useAppPermissions } from '@/hooks/use-app-permissions';
import { useEmployeeOptions } from '@/hooks/use-employee-options';
import { useFilters } from '@/hooks/use-filters';
import { useCostCenterOptions, useProjectOptions } from '@/hooks/use-option-hooks';
import { useDeleteProjectAllocation, useProjectAllocations } from '@/hooks/use-payroll';
import { normalizeList } from '@/lib/api/drf';
import { type ProjectAllocation } from '@/lib/api/payroll';
import { type FilterField, type FilterValues } from '@/lib/filters';
import { formatPercent } from '@/lib/format';
import { PAGE_SIZE } from '@/lib/hrm';
import { type PrintColumn } from '@/lib/print-sheet';
import { allocationRows, matchingAllocations, shareWay, type AllocationRow } from '@/lib/project-allocation';
import { formatMoney } from '@/lib/utils';

import { AllocationDialog } from './_allocation-dialog';

const right = { className: 'text-right', headerClassName: 'text-right' };
const share = (a: AllocationRow) => `${shareWay(a) === 'fixed' ? `${formatMoney(a.fixed_amount)} a month` : `${formatPercent(a.allocation_percent)} of gross pay`}${a.is_active === false ? ', ended' : ''}`;
const personOf = (a: AllocationRow) => a.employee_name || 'Not on the staff list';
const projectOf = (a: AllocationRow) => a.project || 'Project not found';

const PRINT: PrintColumn<AllocationRow>[] = [
    { header: 'Employee', text: personOf, width: 1.5 },
    { header: 'Project', text: projectOf, width: 1.5 },
    { header: 'Share', text: share, width: 1.2 },
    { header: 'Cost centre', text: (a) => a.cost_centre, width: 1.2 }
];

const toMap = (options: { value: string; label: string }[]) => new Map(options.map((o) => [o.value, o.label]));

/** Which projects pay for whom. Payroll splits the gross pay of a run this way for finance. */
export default function ProjectAllocationsPage() {
    const { hasPermission } = useAppPermissions();
    const canManage = hasPermission('hrm.employee.manage');
    const employees = useEmployeeOptions();
    const projects = useProjectOptions();
    const costCentres = useCostCenterOptions();
    const { data, isLoading, error, refetch } = useProjectAllocations();
    const all = useMemo(() => normalizeList<ProjectAllocation>(data).results, [data]);
    const rows = useMemo(() => allocationRows(all, toMap(employees.options), toMap(projects.options), toMap(costCentres.options)), [all, employees.options, projects.options, costCentres.options]);

    const filters = useFilters({ search: '', project_id: '' });
    const fields: FilterField[] = [
        { kind: 'search', key: 'search', label: 'Search name' },
        { kind: 'choice', key: 'project_id', label: 'Project', options: projects.options }
    ];
    // The API gives the whole list at once, so its pages are made here.
    const found = matchingAllocations(rows, filters.values);
    const query = {
        data: data && { results: found.slice((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE), count: found.length },
        isLoading: isLoading || employees.isLoading,
        error,
        refetch
    };

    const [editing, setEditing] = useState<AllocationRow | 'new' | null>(null);
    const [deleting, setDeleting] = useState<AllocationRow | null>(null);
    const remove = useDeleteProjectAllocation();

    const columns: Column<AllocationRow>[] = [
        { header: 'Employee', cell: (a) => <span className="font-medium">{personOf(a)}</span> },
        { header: 'Project', cell: projectOf },
        { header: 'Share', cell: share },
        { header: 'Cost centre', cell: (a) => a.cost_centre },
        ...(canManage
            ? [
                  {
                      header: '',
                      ...right,
                      cell: (a: AllocationRow) => (
                          <div className="flex justify-end gap-1">
                              <IconButton label="Edit share" onClick={() => setEditing(a)}>
                                  <Pencil className="size-4" />
                              </IconButton>
                              <IconButton label="Delete share" onClick={() => setDeleting(a)}>
                                  <Trash2 className="size-4 text-destructive" />
                              </IconButton>
                          </div>
                      )
                  }
              ]
            : [])
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Project Allocations"
                subtitle="The part of an employee's pay that a project is charged with. The rest stays with their department."
                actions={
                    canManage && (
                        <Button size="sm" onClick={() => setEditing('new')}>
                            <Plus className="mr-1.5 size-4" /> Add project share
                        </Button>
                    )
                }
            />

            <FilteredTable
                filters={filters}
                fields={fields}
                noun="project share"
                query={query}
                print={{ title: 'Project allocations', columns: PRINT, load: async (values) => matchingAllocations(rows, values as FilterValues) }}
                columns={columns}
                rowKey={(a) => a.id}
                emptyTitle="No project shares"
                emptyDescription="Add one to charge a part of somebody's pay to a project."
            />

            {editing && <AllocationDialog key={editing === 'new' ? 'new' : editing.id} row={editing === 'new' ? undefined : editing} all={all} onClose={() => setEditing(null)} />}

            <ConfirmDialog
                open={!!deleting}
                title="Delete this project share?"
                description={deleting && `${projectOf(deleting)} is no longer charged with ${share(deleting)} for ${personOf(deleting)} from the next payroll run.`}
                confirmLabel="Delete"
                destructive
                loading={remove.isPending}
                onCancel={() => setDeleting(null)}
                onConfirm={() => deleting && remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })}
            />
        </div>
    );
}
