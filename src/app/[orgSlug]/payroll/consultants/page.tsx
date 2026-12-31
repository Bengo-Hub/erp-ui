"use client";

import { PdfPreview, useDocumentPreview } from "@bengo-hub/shared-ui-lib/documents";
import { DataTable } from "@bengo-hub/shared-ui-lib/data-table";
import { Mail, Percent, Plus } from "lucide-react";
import { useMemo, useState } from "react";

import { PermissionGate } from "@/components/auth/permission-gate";
import { BankFileButton } from "@/components/payroll/bank-file-button";
import { ApproveSignatureDialog } from "@/components/signature/approve-signature-dialog";
import { Button, Card } from "@/components/ui/base";
import { Combobox } from "@/components/ui/combobox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Switch } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { useEmployeeOptions } from "@/hooks/use-employee-options";
import { useProjectOptions } from "@/hooks/use-option-hooks";
import {
  useApproveConsultantVoucher,
  useConsultantVouchers,
  useCreateConsultantVoucher,
  useDeleteConsultantVoucher,
  useEmailConsultantVouchers,
  useSaveWhtRates,
  useWhtRates,
} from "@/hooks/use-payroll";
import { normalizeList } from "@/lib/api/drf";
import { payrollApi, type ConsultantVoucher } from "@/lib/api/payroll";
import { formatMoney } from "@/lib/utils";

import { buildConsultantColumns } from "./_consultants-columns";

const TABS = [
  { key: "", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "paid", label: "Paid" },
];

const emptyForm = {
  employee_id: "",
  title: "",
  period: "",
  gross_amount: "",
  deductions_amount: "",
  is_resident: true,
  project_id: "",
};

export default function ConsultantsPage() {
  const [tab, setTab] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [deleteId, setDeleteId] = useState<string | number | null>(null);
  // Voucher waiting for the approve dialog (signs with the approver's saved signature).
  const [approveTarget, setApproveTarget] = useState<ConsultantVoucher | null>(null);

  const employees = useEmployeeOptions();
  const projects = useProjectOptions();
  const { openPreview, previewProps } = useDocumentPreview();

  const { data } = useConsultantVouchers(tab ? { status: tab } : undefined);
  const create = useCreateConsultantVoucher();
  const approve = useApproveConsultantVoucher();
  const del = useDeleteConsultantVoucher();
  const emailMut = useEmailConsultantVouchers();

  const rows = normalizeList<ConsultantVoucher>(data).results;
  const pageTotal = (data as { page_total?: string })?.page_total;
  const selectedIds = Object.keys(selected).filter((k) => selected[k]);

  const { data: rates } = useWhtRates();
  const saveRates = useSaveWhtRates();
  const [ratesOpen, setRatesOpen] = useState(false);
  const [ratesForm, setRatesForm] = useState({ resident_rate: "", non_resident_rate: "" });
  const residentPct = Number(rates?.resident_rate ?? 5);
  const nonResidentPct = Number(rates?.non_resident_rate ?? 20);
  const openRates = () => {
    setRatesForm({ resident_rate: String(residentPct), non_resident_rate: String(nonResidentPct) });
    setRatesOpen(true);
  };

  const grossNum = parseFloat(form.gross_amount) || 0;
  const whtRate = (form.is_resident ? residentPct : nonResidentPct) / 100;
  const whtPreview = grossNum * whtRate;
  const netPreview = grossNum - whtPreview - (parseFloat(form.deductions_amount) || 0);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const previewVoucher = (v: ConsultantVoucher) =>
    openPreview(() => payrollApi.consultantVoucherPdf(v.id).then((r) => r.blob), {
      fileName: `${v.doc_number || v.id}.pdf`,
      title: `Voucher — ${v.name || v.employee_name || ""}`,
    });

  const submit = () =>
    create.mutate(
      {
        employee_id: form.employee_id,
        title: form.title,
        period: form.period,
        gross_amount: form.gross_amount,
        deductions_amount: form.deductions_amount,
        is_resident: form.is_resident,
        project_id: form.project_id || undefined,
      } as Partial<ConsultantVoucher>,
      { onSuccess: () => { setDialogOpen(false); setForm({ ...emptyForm }); } },
    );

  const columns = useMemo(
    () =>
      buildConsultantColumns({
        selected,
        onToggleSelect: (id) => setSelected((s) => ({ ...s, [id]: !s[id] })),
        onPreview: previewVoucher,
        onApprove: (v) => setApproveTarget(v),
        approvePending: approve.isPending,
        onDelete: (v) => setDeleteId(v.id),
      }),
    [selected, approve.isPending],
  );

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <PageHeader
        title="Consultants"
        subtitle="Consultancy fee payment vouchers — withholding tax applied, paid via finance (not PAYE)."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {pageTotal != null && (
              <span className="rounded-md bg-muted px-3 py-1.5 text-sm">
                Page Total: <span className="font-semibold">{formatMoney(pageTotal)}</span>
              </span>
            )}
            <BankFileButton source="vouchers" size="sm" />
            <PermissionGate permission={["hrm.payroll.manage"]}>
              <Button
                size="sm"
                variant="outline"
                disabled={selectedIds.length === 0 || emailMut.isPending}
                onClick={() => emailMut.mutate({ ids: selectedIds })}
              >
                <Mail className="mr-1.5 size-4" /> Email Vouchers ({selectedIds.length})
              </Button>
              <Button size="sm" variant="outline" onClick={openRates}>
                <Percent className="mr-1.5 size-4" /> WHT Rates ({residentPct}% / {nonResidentPct}%)
              </Button>
              <Button size="sm" onClick={() => setDialogOpen(true)}>
                <Plus className="mr-1.5 size-4" /> Create Payment Voucher
              </Button>
            </PermissionGate>
          </div>
        }
      />

      <Card>
        <div className="border-b border-border px-4 pt-3">
          <Tabs tabs={TABS} active={tab} onChange={setTab} />
        </div>
        <DataTable<ConsultantVoucher>
          columns={columns}
          rows={rows}
          rowKey={(v) => String(v.id)}
          emptyText="No consultant vouchers yet."
        />
      </Card>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Create Payment Voucher"
        maxWidth="max-w-2xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)} disabled={create.isPending}>Cancel</Button>
            <Button size="sm" onClick={submit} disabled={create.isPending || !form.employee_id || grossNum <= 0}>
              {create.isPending ? "Saving…" : `Save (Net ${formatMoney(netPreview)})`}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Consultant" required className="sm:col-span-2">
            <Combobox value={form.employee_id} onChange={(v) => set("employee_id", v)} options={employees.options} loading={employees.isLoading} placeholder="Select consultant" />
          </Field>
          <Field label="Title / Description" className="sm:col-span-2">
            <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Consultant Payment for Dec 2024" />
          </Field>
          <Field label="Period">
            <Input type="month" value={form.period} onChange={(e) => set("period", e.target.value)} />
          </Field>
          <Field label="Project (optional)">
            <Combobox value={form.project_id} onChange={(v) => set("project_id", v)} options={projects.options} placeholder="Select project" />
          </Field>
          <Field label="Gross Fee" required>
            <Input type="number" step="0.01" value={form.gross_amount} onChange={(e) => set("gross_amount", e.target.value)} />
          </Field>
          <Field label="Other Deductions">
            <Input type="number" step="0.01" value={form.deductions_amount} onChange={(e) => set("deductions_amount", e.target.value)} />
          </Field>
          <Field
            label={`Resident (${residentPct}% WHT)`}
            className="sm:col-span-2"
            help={`Off = non-resident (${nonResidentPct}% WHT).`}
          >
            <div className="flex items-center gap-2">
              <Switch checked={form.is_resident} onChange={(c) => set("is_resident", c)} />
              <span className="text-sm text-muted-foreground">
                WHT {formatMoney(whtPreview)} ({Number((whtRate * 100).toFixed(2))}%) · Net {formatMoney(netPreview)}
              </span>
            </div>
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={ratesOpen}
        onClose={() => setRatesOpen(false)}
        title="Withholding Tax Rates"
        description="Rates on consultancy fees. New vouchers use them; existing vouchers keep the rate they were created with."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setRatesOpen(false)} disabled={saveRates.isPending}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={saveRates.isPending || ratesForm.resident_rate === "" || ratesForm.non_resident_rate === ""}
              onClick={() => saveRates.mutate(ratesForm, { onSuccess: () => setRatesOpen(false) })}
            >
              {saveRates.isPending ? "Saving…" : "Save Rates"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Resident rate (%)" required>
            <Input
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={ratesForm.resident_rate}
              onChange={(e) => setRatesForm((r) => ({ ...r, resident_rate: e.target.value }))}
            />
          </Field>
          <Field label="Non-resident rate (%)" required>
            <Input
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={ratesForm.non_resident_rate}
              onChange={(e) => setRatesForm((r) => ({ ...r, non_resident_rate: e.target.value }))}
            />
          </Field>
        </div>
      </Dialog>

      <ConfirmDialog
        open={deleteId != null}
        title="Delete voucher?"
        description="This removes the consultant payment voucher."
        confirmLabel="Delete"
        loading={del.isPending}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId == null) return;
          del.mutate(deleteId, { onSuccess: () => setDeleteId(null) });
        }}
      />

      <ApproveSignatureDialog
        open={approveTarget != null}
        title="Approve and pay this voucher?"
        description="Approving posts the voucher and sends the net amount to the consultant through Treasury."
        confirmLabel="Approve"
        loading={approve.isPending}
        onCancel={() => setApproveTarget(null)}
        onConfirm={() => {
          if (!approveTarget) return;
          approve.mutate(approveTarget.id, { onSettled: () => setApproveTarget(null) });
        }}
      />

      <PdfPreview {...previewProps} />
    </div>
  );
}
