"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

import { ApprovalActions } from "@/components/hrm/approval-actions";
import { StatusBadge } from "@/components/hrm/status-badge";
import { Button } from "@/components/ui/base";
import { type Column } from "@/components/ui/data-table";
import { FilteredTable } from "@/components/ui/filtered-table";
import { PageHeader } from "@/components/ui/page-header";
import { useAppPermissions } from "@/hooks/use-app-permissions";
import { useDecideAttendanceRequest, useOvertimeRequests } from "@/hooks/use-attendance-requests";
import { useFilters } from "@/hooks/use-filters";
import { PEOPLE, usePeopleFields } from "@/hooks/use-people-fields";
import { overtimeRequestsApi, type OvertimeRequest } from "@/lib/api/attendance-requests";
import { type FilterField } from "@/lib/filters";
import { formatDate, formatNumber } from "@/lib/format";
import { REQUEST_STATUSES } from "@/lib/hrm";
import { type PrintColumn } from "@/lib/print-sheet";

import { OvertimeDialog } from "./_overtime-dialog";

const PRINT_COLUMNS: PrintColumn<OvertimeRequest>[] = [
  { header: "Name", text: (r) => r.employee_name, width: 1.6 },
  { header: "Date", text: (r) => formatDate(r.date) },
  { header: "Hours", text: (r) => r.hours, number: true },
  { header: "Reason", text: (r) => r.reason, width: 2 },
  { header: "Status", text: (r) => r.status },
];

/**
 * Overtime asked for in advance. When the company requires approval, only approved hours are paid
 * as overtime in payroll; the rest of the time worked stays ordinary hours.
 */
export default function OvertimeRequestsPage() {
  const { hasPermission } = useAppPermissions();
  const filters = useFilters({ ...PEOPLE, status: "pending", from: "", to: "" });
  const people = usePeopleFields(hasPermission("hrm.attendance.view"));
  const fields: FilterField[] = [...people, { kind: "period", label: "Period", ahead: true }, { kind: "choice", key: "status", label: "Status", options: REQUEST_STATUSES }];
  const query = useOvertimeRequests(filters.list);
  const [creating, setCreating] = useState(false);
  const decide = useDecideAttendanceRequest("overtime");

  const columns: Column<OvertimeRequest>[] = [
    { header: "Employee", cell: (r) => <span className="font-medium">{r.employee_name ?? "—"}</span> },
    { header: "Date", cell: (r) => formatDate(r.date) },
    { header: "Hours", className: "text-right tabular-nums", headerClassName: "text-right", cell: (r) => formatNumber(r.hours, 2) },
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
        title="Overtime requests"
        subtitle="Overtime agreed before it is worked"
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus className="mr-1.5 size-4" /> Request overtime
          </Button>
        }
      />
      <FilteredTable
        filters={filters}
        fields={fields}
        noun="request"
        query={query}
        print={{ title: "Overtime requests", columns: PRINT_COLUMNS, load: overtimeRequestsApi.list }}
        columns={columns}
        rowKey={(r) => r.id}
        ariaLabel="Overtime requests"
        emptyTitle="Nothing waiting for a decision"
        emptyDescription="Requests appear here when staff or HR ask for overtime."
      />
      {creating && <OvertimeDialog onClose={() => setCreating(false)} />}
    </div>
  );
}
