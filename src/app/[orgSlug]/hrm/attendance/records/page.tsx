"use client";

import { FilePen, LogIn, LogOut } from "lucide-react";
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
import { useAttendanceRecords, useAttendanceStaff, useCheckIn, useCheckOut } from "@/hooks/use-attendance";
import { useFilters } from "@/hooks/use-filters";
import { useOutletOptions } from "@/hooks/use-option-hooks";
import { PEOPLE, usePeopleFields } from "@/hooks/use-people-fields";
import { attendanceApi, type AttendanceRecord } from "@/lib/api/attendance";
import { type FilterField } from "@/lib/filters";
import { formatDate, formatTime } from "@/lib/format";
import { type PrintColumn } from "@/lib/print-sheet";
import { recordShift } from "@/lib/shift-text";

const VIEW = "hrm.attendance.view";
const MANAGE = "hrm.attendance.manage";

const STATUSES = [
  { value: "present", label: "Present" },
  { value: "late", label: "Late" },
  { value: "half-day", label: "Half day" },
  { value: "absent", label: "Absent" },
];
const STATUS_LABELS = Object.fromEntries(STATUSES.map((s) => [s.value, s.label]));

const PRINT_COLUMNS: PrintColumn<AttendanceRecord>[] = [
  { header: "Staff number", text: (r) => r.employee_number as string | undefined, width: 1.3 },
  { header: "Name", text: (r) => r.employee_name, width: 1.8 },
  { header: "Date", text: (r) => formatDate(r.date), width: 1.2 },
  { header: "Shift", text: (r) => recordShift(r.metadata).shift, width: 1.8 },
  { header: "In", text: (r) => (r.check_in ? formatTime(r.check_in) : ""), center: true },
  { header: "Out", text: (r) => (r.check_out ? formatTime(r.check_out) : ""), center: true },
  { header: "Hours", text: (r) => r.hours_worked, number: true },
  { header: "Status", text: (r) => STATUS_LABELS[r.status ?? ""] ?? r.status },
];

export default function AttendanceRecordsPage() {
  const { hasPermission } = useAppPermissions();
  const filters = useFilters({ ...PEOPLE, status: "", from: "", to: "" });
  // Without the view permission the list holds the person's own records only.
  const people = usePeopleFields(hasPermission(VIEW));
  const fields: FilterField[] = [...people, { kind: "period", label: "Period" }, { kind: "choice", key: "status", label: "Status", options: STATUSES }];
  const query = useAttendanceRecords(filters.list);

  const checkOut = useCheckOut();
  const [checkInOpen, setCheckInOpen] = useState(false);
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
    { header: "Status", cell: (r) => <StatusBadge status={r.status} labels={STATUS_LABELS} /> },
    {
      header: "",
      headerClassName: "text-right",
      className: "text-right",
      cell: (r) => (
        <div className="flex justify-end gap-1">
          {r.check_in && !r.check_out && (
            <PermissionGate permission={MANAGE}>
              <Button variant="ghost" size="sm" disabled={checkOut.isPending} onClick={() => checkOut.mutate(r.id)}>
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
