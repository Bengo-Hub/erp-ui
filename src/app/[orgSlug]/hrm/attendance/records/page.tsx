"use client";

import { FilePen, LogIn, LogOut, ShieldQuestion } from "lucide-react";
import { useState } from "react";

import { RegularisationDialog, type CorrectionSeed } from "@/components/attendance/regularisation-dialog";
import { PermissionGate } from "@/components/auth/permission-gate";
import { StatusBadge } from "@/components/hrm/status-badge";
import { Button } from "@/components/ui/base";
import { Combobox } from "@/components/ui/combobox";
import { type Column } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { FilteredTable } from "@/components/ui/filtered-table";
import { Field } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { useAppPermissions } from "@/hooks/use-app-permissions";
import { useAttendanceRecords, useAttendanceStaff, useCheckIn } from "@/hooks/use-attendance";
import { useFilters } from "@/hooks/use-filters";
import { useOutletOptions } from "@/hooks/use-option-hooks";
import { PEOPLE, usePeopleFields } from "@/hooks/use-people-fields";
import { attendanceApi, type AttendanceRecord } from "@/lib/api/attendance";
import { REVIEW_CHOICES, reviewNotes } from "@/lib/attendance-review";
import { type FilterField } from "@/lib/filters";
import { formatDate, formatTime } from "@/lib/format";
import { formatDistance } from "@/lib/geo";
import { type PrintColumn } from "@/lib/print-sheet";
import { recordShift } from "@/lib/shift-text";

import { AnswerFlagDialog, CheckOutDialog } from "./_record-dialogs";

const VIEW = "hrm.attendance.view";
const MANAGE = "hrm.attendance.manage";

const STATUSES = [
  { value: "present", label: "Present" },
  { value: "late", label: "Late" },
  { value: "half-day", label: "Half day" },
  { value: "absent", label: "Absent" },
];
const STATUS_LABELS = Object.fromEntries(STATUSES.map((s) => [s.value, s.label]));

const openPoints = (r: AttendanceRecord) => reviewNotes(r as { review?: string[]; metadata?: Record<string, unknown> }, formatDistance);

const PRINT_COLUMNS: PrintColumn<AttendanceRecord>[] = [
  { header: "Staff number", text: (r) => r.employee_number as string | undefined, width: 1.3 },
  { header: "Name", text: (r) => r.employee_name, width: 1.8 },
  { header: "Date", text: (r) => formatDate(r.date), width: 1.2 },
  { header: "Shift", text: (r) => recordShift(r.metadata).shift, width: 1.8 },
  { header: "In", text: (r) => (r.check_in ? formatTime(r.check_in) : ""), center: true },
  { header: "Out", text: (r) => (r.check_out ? formatTime(r.check_out) : ""), center: true },
  { header: "Hours", text: (r) => r.hours_worked, number: true },
  { header: "Status", text: (r) => STATUS_LABELS[r.status ?? ""] ?? r.status },
  { header: "To check", text: (r) => openPoints(r).map((n) => n.label).join(", "), width: 1.3 },
];

export default function AttendanceRecordsPage() {
  const { hasPermission } = useAppPermissions();
  const filters = useFilters({ ...PEOPLE, status: "", review: "", from: "", to: "" });
  // Without the view permission the list holds the person's own records only.
  const people = usePeopleFields(hasPermission(VIEW));
  const fields: FilterField[] = [
    ...people,
    { kind: "period", label: "Period" },
    { kind: "choice", key: "status", label: "Status", options: STATUSES },
    { kind: "choice", key: "review", label: "To check", options: REVIEW_CHOICES, anyLabel: "All records" },
  ];
  const query = useAttendanceRecords(filters.list);

  const [checkInOpen, setCheckInOpen] = useState(false);
  const [leaving, setLeaving] = useState<AttendanceRecord | null>(null);
  const [answering, setAnswering] = useState<AttendanceRecord | null>(null);
  const [correcting, setCorrecting] = useState<CorrectionSeed | null>(null);

  const columns: Column<AttendanceRecord>[] = [
    {
      header: "Employee",
      cell: (r) => <span className="font-medium">{r.employee_name || r.employee || "—"}</span>,
    },
    { header: "Date", cell: (r) => formatDate(r.date) },
    {
      header: "Shift",
      cell: (r) => {
        const { shift, planned } = recordShift(r.metadata);
        return (
          <>
            {shift || "—"}
            {planned && <span className="block text-xs text-muted-foreground">Planned: {planned}</span>}
          </>
        );
      },
    },
    { header: "Check In", cell: (r) => formatTime(r.check_in) },
    { header: "Check Out", cell: (r) => formatTime(r.check_out) },
    { header: "Hours", cell: (r) => r.hours_worked ?? "—" },
    {
      header: "Status",
      cell: (r) => (
        <>
          <StatusBadge status={r.status} labels={STATUS_LABELS} />
          {openPoints(r).map((n) => (
            <span key={n.key} className="mt-1 block text-xs font-medium text-amber-700 dark:text-amber-400" title={n.detail}>
              {n.label}
            </span>
          ))}
        </>
      ),
    },
    {
      header: "",
      headerClassName: "text-right",
      className: "text-right",
      cell: (r) => (
        <div className="flex justify-end gap-1">
          {r.review?.includes("flagged") && (
            <PermissionGate permission={MANAGE}>
              <Button variant="outline" size="sm" onClick={() => setAnswering(r)}>
                <ShieldQuestion className="mr-1.5 size-4" /> Check
              </Button>
            </PermissionGate>
          )}
          {r.check_in && !r.check_out && (
            <PermissionGate permission={MANAGE}>
              <Button variant="ghost" size="sm" onClick={() => setLeaving(r)}>
                <LogOut className="mr-1.5 size-4" /> Check Out
              </Button>
            </PermissionGate>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              setCorrecting({
                employee_id: r.employee != null ? String(r.employee) : (r.employee_id as string | undefined),
                employee_name: r.employee_name,
                date: r.date,
                check_in: r.check_in,
                check_out: r.check_out,
              })
            }
          >
            <FilePen className="mr-1.5 size-4" /> Request correction
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <PageHeader
        title="Attendance Records"
        subtitle="Daily check-in / check-out logs"
        actions={
          <PermissionGate permission={MANAGE}>
            <Button size="sm" onClick={() => setCheckInOpen(true)}>
              <LogIn className="mr-1.5 size-4" /> Check In
            </Button>
          </PermissionGate>
        }
      />
      <FilteredTable
        filters={filters}
        fields={fields}
        noun="record"
        query={query}
        print={{ title: "Attendance records", columns: PRINT_COLUMNS, load: attendanceApi.records.list }}
        columns={columns}
        rowKey={(r) => r.id}
        emptyTitle="No attendance records"
        emptyDescription="Records appear here as employees clock in and out."
      />

      {checkInOpen && <CheckInDialog onClose={() => setCheckInOpen(false)} />}
      {leaving && <CheckOutDialog record={leaving} onClose={() => setLeaving(null)} />}
      {answering && <AnswerFlagDialog record={answering} reasons={openPoints(answering).filter((n) => n.key === "flagged")} onClose={() => setAnswering(null)} />}
      {correcting && <RegularisationDialog seed={correcting} onClose={() => setCorrecting(null)} />}
    </div>
  );
}

/** Checks somebody in by hand. The staff to choose from are those of one outlet. */
function CheckInDialog({ onClose }: { onClose: () => void }) {
  const { options: outlets, defaultId } = useOutletOptions();
  const [chosenOutlet, setChosenOutlet] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const outletId = chosenOutlet || defaultId;
  const { data: staff = [], isLoading } = useAttendanceStaff(outletId);
  const checkIn = useCheckIn();
  const employees = staff.map((s) => ({ value: s.id, label: s.employee_number ? `${s.name} (${s.employee_number})` : s.name }));
  return (
      <Dialog
        open
        onClose={onClose}
        title="Check In Employee"
        description="Records a check-in for the selected employee at the current time."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={onClose} disabled={checkIn.isPending}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!employeeId || checkIn.isPending}
              onClick={() => checkIn.mutate({ employee_id: employeeId, outlet_id: outletId || undefined }, { onSuccess: onClose })}
            >
              {checkIn.isPending ? "Checking in…" : "Check In"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {outlets.length > 1 && (
            <Field label="Outlet" htmlFor="check-in-outlet" required>
              <Combobox
                id="check-in-outlet"
                value={outletId}
                onChange={(v) => {
                  setChosenOutlet(v);
                  setEmployeeId("");
                }}
                options={outlets}
                placeholder="Select outlet"
              />
            </Field>
          )}
          <Field label="Employee" htmlFor="check-in-employee" required>
            <Combobox
              id="check-in-employee"
              value={employeeId}
              onChange={setEmployeeId}
              options={employees}
              placeholder={isLoading ? "Loading staff" : employees.length ? "Select employee" : "No staff at this outlet"}
              searchPlaceholder="Search name or staff number"
            />
          </Field>
        </div>
      </Dialog>
  );
}
