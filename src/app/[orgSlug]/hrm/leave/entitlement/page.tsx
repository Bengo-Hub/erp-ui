"use client";

import { CrudManager, type CrudFieldDef } from "@/components/crud/crud-manager";
import { type Column } from "@/components/ui/data-table";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { PrintMenu } from "@/components/ui/print-menu";
import { useEmployeeOptions } from "@/hooks/use-employee-options";
import { useFilters } from "@/hooks/use-filters";
import { useDeleteLeaveEntitlement, useLeaveEntitlements, useSaveLeaveEntitlement } from "@/hooks/use-leave";
import { useLeaveTypeOptions } from "@/hooks/use-option-hooks";
import { PEOPLE, usePeopleFields } from "@/hooks/use-people-fields";
import { normalizeList } from "@/lib/api/drf";
import { leaveApi, type LeaveEntitlement } from "@/lib/api/leave";
import { listSheet } from "@/lib/api/print";
import { recentYears, type FilterField } from "@/lib/filters";
import { todayISO } from "@/lib/format";
import { PAGE_SIZE } from "@/lib/hrm";
import { type PrintColumn } from "@/lib/print-sheet";

const PRINT_COLUMNS: PrintColumn<LeaveEntitlement>[] = [
  { header: "Name", text: (e) => e.employee_name, width: 1.8 },
  { header: "Leave type", text: (e) => e.leave_category_name, width: 1.4 },
  { header: "Year", text: (e) => e.year, center: true },
  { header: "Days", text: (e) => e.days, number: true },
];

export default function LeaveEntitlementPage() {
  const { options: employees } = useEmployeeOptions();
  const { options: types } = useLeaveTypeOptions();
  const filters = useFilters({ ...PEOPLE, category_id: "", year: "" });
  const filterFields: FilterField[] = [
    ...usePeopleFields(),
    { kind: "choice", key: "category_id", label: "Leave type", options: types },
    { kind: "choice", key: "year", label: "Year", options: recentYears(todayISO()) },
  ];
  const { data, isLoading, error, refetch } = useLeaveEntitlements(filters.list);
  const save = useSaveLeaveEntitlement();
  const del = useDeleteLeaveEntitlement();
  const { results: rows, count } = normalizeList<LeaveEntitlement>(data);

  const fields: CrudFieldDef[] = [
    { name: "employee", label: "Employee", type: "combobox", options: employees, required: true },
    { name: "leave_category", label: "Leave Type", type: "select", options: types, required: true },
    { name: "days", label: "Days", type: "number", step: "0.5", required: true },
    { name: "year", label: "Year", type: "number" },
  ];

  const columns: Column<LeaveEntitlement>[] = [
    {
      header: "Employee",
      cell: (e) => <span className="font-medium">{e.employee_name || e.employee || "—"}</span>,
    },
    { header: "Leave Type", cell: (e) => e.leave_category_name || "—" },
    { header: "Days", cell: (e) => e.days ?? "—" },
    { header: "Year", cell: (e) => e.year ?? "—" },
  ];

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <PageHeader title="Leave Entitlement" subtitle="Per-employee annual leave allocations" />
      <CrudManager
        rows={rows}
        columns={columns}
        fields={fields}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
        entityLabel="Entitlement"
        perms={{ add: "add_leaveentitlement", change: "change_leaveentitlement", delete: "delete_leaveentitlement" }}
        toolbar={
          <FilterBar
            filters={filters}
            fields={filterFields}
            total={data ? count : undefined}
            noun="entitlement"
            actions={
              <PrintMenu
                disabled={!count}
                sheet={listSheet({ title: "Leave entitlements", noun: "Entitlements", fields: filterFields, values: filters.values, columns: PRINT_COLUMNS, load: leaveApi.listEntitlements })}
              />
            }
          />
        }
        pagination={{ page: filters.page, pageSize: PAGE_SIZE, total: count, onPageChange: filters.setPage }}
        emptyDescription="No leave entitlements here. Add one, or take off a filter."
        toForm={(e) => ({
          // erp-api names them employee_id and category_id.
          employee: e?.employee ?? e?.employee_id ?? "",
          leave_category: e?.leave_category ?? e?.category_id ?? "",
          days: e?.days ?? "",
          year: e?.year ?? new Date().getFullYear(),
        })}
        onSave={({ id, data }, done) =>
          save.mutate(
            {
              id,
              data: {
                ...data,
                // ids are UUID strings; Number() would turn them into NaN.
                employee: data.employee ? String(data.employee) : undefined,
                leave_category: data.leave_category ? String(data.leave_category) : undefined,
              } as Partial<LeaveEntitlement>,
            },
            { onSuccess: done },
          )
        }
        onDelete={(id, done) => del.mutate(id, { onSuccess: done })}
        saving={save.isPending}
        deleting={del.isPending}
      />
    </div>
  );
}
