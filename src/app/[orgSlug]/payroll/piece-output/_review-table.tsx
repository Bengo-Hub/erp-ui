"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";

import { StatusBadge } from "@/components/hrm/status-badge";
import { Button } from "@/components/ui/base";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { type Column } from "@/components/ui/data-table";
import { FilteredTable } from "@/components/ui/filtered-table";
import { useAppPermissions } from "@/hooks/use-app-permissions";
import { useFilters } from "@/hooks/use-filters";
import { useMoney } from "@/hooks/use-money";
import { PEOPLE, usePeopleFields } from "@/hooks/use-people-fields";
import { usePieceOutputs, useReviewPieceOutputs } from "@/hooks/use-piece-rate";
import { pieceOutputsApi, type PieceOutput } from "@/lib/api/piece-rate";
import { daysAgo, isoDay } from "@/lib/date-range";
import { type FilterField } from "@/lib/filters";
import { formatDate, formatNumber } from "@/lib/format";
import { REQUEST_STATUSES } from "@/lib/hrm";
import { type PrintColumn } from "@/lib/print-sheet";

const STATUSES = REQUEST_STATUSES.filter((s) => s.value !== "cancelled");
const STATUS_LABELS = Object.fromEntries(STATUSES.map((s) => [s.value, s.label]));
const paidUnits = (r: PieceOutput) => Math.max(0, r.quantity - r.rejected_quantity);

const PRINT_COLUMNS: PrintColumn<PieceOutput>[] = [
  { header: "Name", text: (r) => r.employee_name, width: 1.6 },
  { header: "Date", text: (r) => formatDate(r.date) },
  { header: "Operation", text: (r) => r.piece_rate_name, width: 1.4 },
  { header: "Made", text: (r) => r.quantity, number: true },
  { header: "Rejected", text: (r) => r.rejected_quantity, number: true },
  { header: "Paid units", text: paidUnits, number: true },
  { header: "Amount", text: (r) => r.amount, number: true },
  { header: "Status", text: (r) => STATUS_LABELS[r.status] ?? r.status },
];

/** Output lines with bulk approve or reject. Approved lines are paid in the next payroll run. */
export function ReviewTable() {
  const { format } = useMoney();
  const canReview = useAppPermissions().hasPermission("hrm.payroll.manage");
  const filters = useFilters({ ...PEOPLE, status: "pending", from: daysAgo(13), to: isoDay() });
  const fields: FilterField[] = [...usePeopleFields(), { kind: "period", label: "Period" }, { kind: "choice", key: "status", label: "Status", options: STATUSES }];
  const query = usePieceOutputs(filters.list);
  const [ticked, setTicked] = useState<string[]>([]);
  const [action, setAction] = useState<"approve" | "reject" | null>(null);
  const review = useReviewPieceOutputs();
  const pendingIds = (query.data?.data ?? []).filter((r) => r.status === "pending").map((r) => r.id);
  // Only lines on screen count: a tick on a line that a filter took away is never approved unseen.
  const selected = new Set(ticked.filter((id) => pendingIds.includes(id)));
  const allPicked = pendingIds.length > 0 && selected.size === pendingIds.length;
  const toggle = (id: string) => setTicked(selected.has(id) ? [...selected].filter((s) => s !== id) : [...selected, id]);

  const columns: Column<PieceOutput>[] = [
    ...(canReview
      ? [
          {
            header: (
              <input
                type="checkbox"
                aria-label="Select all waiting lines on this page"
                className="size-4"
                checked={allPicked}
                disabled={!pendingIds.length}
                onChange={() => setTicked(allPicked ? [] : pendingIds)}
              />
            ),
            cell: (r: PieceOutput) =>
              r.status === "pending" && (
                <input type="checkbox" aria-label={`Select ${r.employee_name ?? "line"}`} className="size-4" checked={selected.has(r.id)} onChange={() => toggle(r.id)} />
              ),
          },
        ]
      : []),
    { header: "Employee", cell: (r) => <span className="font-medium">{r.employee_name || "Not on the staff list"}</span> },
    { header: "Date", cell: (r) => <span className="whitespace-nowrap">{formatDate(r.date)}</span> },
    {
      header: "Operation",
      cell: (r) => (
        <>
          {r.piece_rate_name || "Rate deleted"}
          {r.note && <span className="block text-xs text-muted-foreground">{r.note}</span>}
        </>
      ),
    },
    // Units can be part of a whole, such as 2.5 kg.
    { header: "Made", className: "text-right tabular-nums", headerClassName: "text-right", cell: (r) => formatNumber(r.quantity) },
    { header: "QC rejected", className: "text-right tabular-nums", headerClassName: "text-right", cell: (r) => formatNumber(r.rejected_quantity) },
    { header: "Paid units", className: "text-right tabular-nums", headerClassName: "text-right", cell: (r) => formatNumber(paidUnits(r)) },
    {
      header: "Amount",
      className: "text-right tabular-nums",
      headerClassName: "text-right",
      cell: (r) => (r.amount != null ? format(r.amount, 2, r.currency) : ""),
    },
    { header: "Status", cell: (r) => <StatusBadge status={r.status} labels={STATUS_LABELS} /> },
  ];

  const count = selected.size;

  return (
    <>
      <FilteredTable
        filters={filters}
        fields={fields}
        noun="line"
        query={query}
        print={{ title: "Piece output", columns: PRINT_COLUMNS, load: pieceOutputsApi.list }}
        actions={
          canReview && (
            <>
              <Button variant="outline" size="sm" disabled={!count} onClick={() => setAction("reject")}>
                <X className="mr-1.5 size-4" /> Reject {count || ""}
              </Button>
              <Button size="sm" disabled={!count} onClick={() => setAction("approve")}>
                <Check className="mr-1.5 size-4" /> Approve {count || ""}
              </Button>
            </>
          )
        }
        columns={columns}
        rowKey={(r) => r.id}
        ariaLabel="Piece output"
        emptyTitle="Nothing waiting for review"
        emptyDescription="Lines appear here once output is recorded."
      />
      <ConfirmDialog
        open={!!action}
        title={action === "approve" ? `Approve ${count} ${count === 1 ? "line" : "lines"}?` : `Reject ${count} ${count === 1 ? "line" : "lines"}?`}
        description={action === "approve" ? "Approved output is paid in the next payroll run." : "Rejected output is not paid."}
        confirmLabel={action === "approve" ? "Approve" : "Reject"}
        destructive={action === "reject"}
        loading={review.isPending}
        onCancel={() => setAction(null)}
        onConfirm={() =>
          action &&
          review.mutate(
            { ids: [...selected], action },
            {
              onSettled: () => setAction(null),
              onSuccess: () => setTicked([]),
            },
          )
        }
      />
    </>
  );
}
