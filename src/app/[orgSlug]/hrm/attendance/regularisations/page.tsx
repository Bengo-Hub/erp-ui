"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

import { clockTime, RegularisationDialog } from "@/components/attendance/regularisation-dialog";
import { ApprovalActions } from "@/components/hrm/approval-actions";
import { StatusBadge } from "@/components/hrm/status-badge";
import { Button } from "@/components/ui/base";
import { type Column } from "@/components/ui/data-table";
import { FilteredTable } from "@/components/ui/filtered-table";
import { PageHeader } from "@/components/ui/page-header";
import { useAppPermissions } from "@/hooks/use-app-permissions";
import { useDecideAttendanceRequest, useRegularisations } from "@/hooks/use-attendance-requests";
import { useFilters } from "@/hooks/use-filters";
import { PEOPLE, usePeopleFields } from "@/hooks/use-people-fields";
import { regularisationsApi, type Regularisation } from "@/lib/api/attendance-requests";
import { type FilterField } from "@/lib/filters";
import { formatDate } from "@/lib/format";
import { REQUEST_STATUSES } from "@/lib/hrm";
import { type PrintColumn } from "@/lib/print-sheet";

const span = (a?: string | null, b?: string | null) =>
  a || b ? `${clockTime(a) || "?"} to ${clockTime(b) || "?"}` : "No record";

const PRINT_COLUMNS: PrintColumn<Regularisation>[] = [
  { header: "Name", text: (r) => r.employee_name, width: 1.6 },
  { header: "Date", text: (r) => formatDate(r.date) },
  { header: "On record", text: (r) => span(r.before?.check_in, r.before?.check_out), width: 1.2 },
  { header: "Requested", text: (r) => span(r.check_in, r.check_out), width: 1.2 },
  { header: "Reason", text: (r) => r.reason, width: 2 },
  { header: "Status", text: (r) => r.status },
];

/**
 * Attendance corrections. Staff ask for the right times on a day; the approver sees what is on
 * record next to what was asked for. An approved correction updates the record and keeps the old
 * times in its history.
 */
export default function RegularisationsPage() {
  const { hasPermission } = useAppPermissions();
  const filters = useFilters({ ...PEOPLE, status: "pending", from: "", to: "" });
  const people = usePeopleFields(hasPermission("hrm.attendance.view"));
  const fields: FilterField[] = [...people, { kind: "period", label: "Period" }, { kind: "choice", key: "status", label: "Status", options: REQUEST_STATUSES }];
  const query = useRegularisations(filters.list);
  const [creating, setCreating] = useState(false);
  const decide = useDecideAttendanceRequest("regularisation");

  const columns: Column<Regularisation>[] = [
    { header: "Employee", cell: (r) => <span className="font-medium">{r.employee_name ?? "—"}</span> },
    { header: "Date", cell: (r) => formatDate(r.date) },
    { header: "On record", cell: (r) => <span className="tabular-nums text-muted-foreground">{span(r.before?.check_in, r.before?.check_out)}</span> },
    { header: "Requested", cell: (r) => <span className="tabular-nums font-medium">{span(r.check_in, r.check_out)}</span> },
    { header: "Reason", cell: (r) => <span className="line-clamp-2 max-w-xs text-sm">{r.reason}</span> },
    { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
    {
      header: "",
      className: "text-right",
      cell: (r) =>
        r.approval_request_id ? (
          <ApprovalActions
            pending={r.status === "pending"}
            permission="approvals.decide"
            approving={decide.isPending}
            rejecting={decide.isPending}
            onApprove={() => decide.mutate({ requestId: r.approval_request_id as string, approve: true })}
            onReject={(reason) => decide.mutate({ requestId: r.approval_request_id as string, approve: false, comment: reason })}
            size="sm"
          />
        ) : null,
    },
  ];

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <PageHeader
        title="Attendance corrections"
        subtitle="Missed or wrong punches, fixed with an approval"
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus className="mr-1.5 size-4" /> Request a correction
          </Button>
        }
      />
      <FilteredTable
        filters={filters}
        fields={fields}
        noun="request"
        query={query}
        print={{ title: "Attendance corrections", columns: PRINT_COLUMNS, load: regularisationsApi.list }}
        columns={columns}
        rowKey={(r) => r.id}
        ariaLabel="Correction requests"
        emptyTitle="Nothing waiting for a decision"
        emptyDescription="Requests appear here when staff or HR ask to fix a day's times."
      />
      {creating && <RegularisationDialog seed={{}} onClose={() => setCreating(false)} />}
    </div>
  );
}
