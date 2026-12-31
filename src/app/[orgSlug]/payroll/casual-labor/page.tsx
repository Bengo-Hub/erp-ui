"use client";

import { BadgeCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

import { PermissionGate } from "@/components/auth/permission-gate";
import { BankFileButton } from "@/components/payroll/bank-file-button";
import { Badge, Button, Card } from "@/components/ui/base";
import { Combobox } from "@/components/ui/combobox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Input, Select } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search-input";
import { useProjectOptions } from "@/hooks/use-option-hooks";
import { useApproveCasualLabor, useCasualLabor, useDeleteCasualLabor } from "@/hooks/use-payroll";
import { normalizeList } from "@/lib/api/drf";
import { CASUAL_WAGE_TYPES, type CasualLabor } from "@/lib/api/payroll";
import { canChangeCasual } from "@/lib/casual-payment";
import { formatMoney } from "@/lib/utils";

import { CasualPaymentDialog } from "./_casual-dialog";

const wageTypeLabel = (v?: string) => CASUAL_WAGE_TYPES.find((t) => t.value === v)?.label ?? v ?? "—";

export default function CasualEmployeesPage() {
  const [month, setMonth] = useState("");
  const [wageType, setWageType] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<CasualLabor | "new" | null>(null);
  const [deleteId, setDeleteId] = useState<string | number | null>(null);

  const projects = useProjectOptions();

  const params = useMemo(
    () => ({
      payroll_month: month || undefined,
      wage_type: wageType || undefined,
      project_id: projectFilter || undefined,
    }),
    [month, wageType, projectFilter],
  );
  const { data, isLoading, error, refetch } = useCasualLabor(params);
  const approve = useApproveCasualLabor();
  const del = useDeleteCasualLabor();

  const rows = normalizeList<CasualLabor>(data).results;
  const totalIssued = (data as { total_issued?: string })?.total_issued;
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      `${r.employee_name ?? ""} ${r.worker_name ?? ""} ${r.employee_number ?? ""} ${r.task_description ?? ""}`.toLowerCase().includes(q),
    );
  }, [rows, search]);

  const columns: Column<CasualLabor>[] = [
    { header: "Staff No.", cell: (c) => c.employee_number || "—" },
    {
      header: "Name",
      cell: (c) => (
        <>
          <span className="font-medium">{c.employee_name || c.worker_name || "—"}</span>
          {c.task_description && <span className="block text-xs text-muted-foreground">{c.task_description}</span>}
        </>
      ),
    },
    { header: "Type", cell: (c) => wageTypeLabel(c.wage_type) },
    { header: "Project", cell: (c) => (c.project_id ? String(c.project_id).slice(0, 8) : "—") },
    { header: "Qty", className: "text-right", headerClassName: "text-right", cell: (c) => c.quantity ?? "—" },
    { header: "Rate", className: "text-right", headerClassName: "text-right", cell: (c) => formatMoney(c.rate) },
    {
      header: "Amount Paid",
      className: "text-right",
      headerClassName: "text-right",
      cell: (c) => <span className="font-semibold">{formatMoney(c.amount)}</span>,
    },
    { header: "Payment Date", cell: (c) => c.payment_date || "—" },
    { header: "Payroll Month", cell: (c) => c.payroll_month || "—" },
    {
      header: "Status",
      cell: (c) => {
        const v = (c.status || "pending").toLowerCase();
        return (
          <Badge variant={v === "approved" || v === "paid" ? "success" : v === "rejected" ? "error" : "warning"}>
            {c.status || "Pending"}
          </Badge>
        );
      },
    },
    {
      header: "",
      headerClassName: "text-right",
      className: "text-right",
      cell: (c) =>
        canChangeCasual(c) && (
          <PermissionGate permission={["hrm.payroll.manage"]}>
            <div className="flex items-center justify-end gap-1">
              <Button size="sm" variant="ghost" disabled={approve.isPending} onClick={() => approve.mutate(c.id)} title="Approve and send the cost to finance" aria-label="Approve">
                <BadgeCheck className="size-4 text-green-600" />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(c)} title="Edit" aria-label="Edit">
                <Pencil className="size-4" />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDeleteId(c.id)} title="Delete" aria-label="Delete">
                <Trash2 className="size-4 text-destructive" />
              </Button>
            </div>
          </PermissionGate>
        ),
    },
  ];

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <PageHeader
        title="Casual Employees"
        subtitle="Daily/hourly wages, overtime and payments-in-lieu — paid by the unit, outside the PAYE run."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {totalIssued != null && (
              <span className="rounded-md bg-muted px-3 py-1.5 text-sm">
                Total Issued: <span className="font-semibold">{formatMoney(totalIssued)}</span>
              </span>
            )}
            <BankFileButton source="casual" month={month} size="sm" />
            <PermissionGate permission={["hrm.payroll.manage"]}>
              <Button size="sm" onClick={() => setEditing("new")}>
                <Plus className="mr-1.5 size-4" /> Add Casual Payment
              </Button>
            </PermissionGate>
          </div>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-auto" />
          <Select value={wageType} onChange={(e) => setWageType(e.target.value)} className="w-auto min-w-[150px]">
            <option value="">All Additions</option>
            {CASUAL_WAGE_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </Select>
          <div className="min-w-[180px]">
            <Combobox value={projectFilter} onChange={setProjectFilter} options={projects.options} placeholder="All Projects" />
          </div>
          <SearchInput value={search} onChange={setSearch} placeholder="Search…" className="min-w-[200px] flex-1" />
        </div>
        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(r) => r.id}
          isLoading={isLoading}
          error={error}
          onRetry={refetch}
          emptyTitle="No casual payments"
          emptyDescription="Add a wage, overtime, or a payment for a piece of work."
        />
      </Card>

      {editing && <CasualPaymentDialog payment={editing === "new" ? undefined : editing} month={month} onClose={() => setEditing(null)} />}

      <ConfirmDialog
        open={deleteId != null}
        title="Delete casual payment?"
        description="This removes the casual payment record."
        confirmLabel="Delete"
        loading={del.isPending}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId == null) return;
          del.mutate(deleteId, { onSuccess: () => setDeleteId(null) });
        }}
      />
    </div>
  );
}
