"use client";

import { Badge } from "@/components/ui/base";
import { type Column } from "@/components/ui/data-table";
import { FilteredTable } from "@/components/ui/filtered-table";
import { PageHeader } from "@/components/ui/page-header";
import { useDeviceOptions, usePunches } from "@/hooks/use-attendance-devices";
import { useFilters } from "@/hooks/use-filters";
import { PEOPLE, usePeopleFields } from "@/hooks/use-people-fields";
import { punchesApi, type AttendancePunch } from "@/lib/api/attendance-devices";
import { daysAgo, isoDay } from "@/lib/date-range";
import { type FilterField } from "@/lib/filters";
import { formatDateTime } from "@/lib/format";
import { type PrintColumn } from "@/lib/print-sheet";

const SOURCE_LABEL: Record<AttendancePunch["source"], string> = {
  device: "Device",
  mobile: "Mobile",
  web: "Web",
  manual: "Manual",
  kiosk: "Clock-in station",
  pos: "Till",
};

const PRINT_COLUMNS: PrintColumn<AttendancePunch>[] = [
  { header: "Time", text: (p) => formatDateTime(p.punched_at), width: 1.4 },
  { header: "Name", text: (p) => p.employee_name || `Unknown PIN ${p.device_pin ?? ""}`, width: 1.6 },
  { header: "Source", text: (p) => SOURCE_LABEL[p.source] ?? p.source },
  { header: "Device", text: (p) => p.device_name || p.device_sn, width: 1.4 },
  { header: "Record", text: (p) => (p.record_id ? "Matched" : "Unmatched") },
];

/**
 * Every raw punch as received, from devices and self clock-in. "Unmatched only" shows punches the
 * ERP could not pair to an employee (usually a device PIN with no employee) or to a record.
 */
export default function PunchesPage() {
  const filters = useFilters({ ...PEOPLE, from: daysAgo(6), to: isoDay(), device_id: "", unmatched: "" });
  const devices = useDeviceOptions();
  const fields: FilterField[] = [
    ...usePeopleFields(),
    { kind: "period", label: "Period" },
    { kind: "choice", key: "device_id", label: "Device", options: devices },
    { kind: "choice", key: "unmatched", label: "Record", options: [{ value: "true", label: "Unmatched only" }] },
  ];
  const query = usePunches(filters.list);

  const columns: Column<AttendancePunch>[] = [
    { header: "Time", cell: (p) => <span className="tabular-nums">{formatDateTime(p.punched_at)}</span> },
    {
      header: "Employee",
      cell: (p) =>
        p.employee_name ? (
          <span className="font-medium">{p.employee_name}</span>
        ) : (
          <span className="text-muted-foreground">Unknown PIN {p.device_pin ?? ""}</span>
        ),
    },
    { header: "Source", cell: (p) => SOURCE_LABEL[p.source] ?? p.source },
    { header: "Device", cell: (p) => p.device_name || p.device_sn || "—" },
    { header: "Verified by", cell: (p) => <span className="capitalize">{p.verify_mode || "—"}</span> },
    {
      header: "Record",
      cell: (p) => (p.record_id ? <Badge variant="success">Matched</Badge> : <Badge variant="warning">Unmatched</Badge>),
    },
  ];

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <PageHeader title="Punches" subtitle="Raw clock events from devices and self clock-in" />
      <FilteredTable
        filters={filters}
        fields={fields}
        noun="punch"
        plural="punches"
        query={query}
        print={{ title: "Punches", columns: PRINT_COLUMNS, load: punchesApi.list }}
        columns={columns}
        rowKey={(p) => p.id}
        ariaLabel="Punches"
        emptyTitle="No punches in the last seven days"
        emptyDescription="Punches appear here as soon as somebody clocks in or out."
      />
    </div>
  );
}
