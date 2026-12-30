"use client";

import { ShieldAlert, ShieldCheck } from "lucide-react";

import { type Column } from "@/components/ui/data-table";
import { FilteredTable } from "@/components/ui/filtered-table";
import { PageHeader } from "@/components/ui/page-header";
import { useAccessEvents, useDeviceOptions } from "@/hooks/use-attendance-devices";
import { useFilters } from "@/hooks/use-filters";
import { accessEventsApi, type AccessEvent } from "@/lib/api/attendance-devices";
import { daysAgo, isoDay } from "@/lib/date-range";
import { type FilterField } from "@/lib/filters";
import { formatDateTime } from "@/lib/format";
import { type PrintColumn } from "@/lib/print-sheet";

const PRINT_COLUMNS: PrintColumn<AccessEvent>[] = [
  { header: "Time", text: (e) => formatDateTime(e.occurred_at), width: 1.4 },
  { header: "Result", text: (e) => (e.result === "granted" ? "Granted" : "Denied") },
  { header: "Person", text: (e) => e.employee_name || `Unknown PIN ${e.device_pin ?? ""}`, width: 1.6 },
  { header: "Door", text: (e) => e.door },
  { header: "Device", text: (e) => e.device_name, width: 1.4 },
  { header: "Reason", text: (e) => e.reason, width: 1.6 },
];

function Result({ result }: { result: AccessEvent["result"] }) {
  const granted = result === "granted";
  const Icon = granted ? ShieldCheck : ShieldAlert;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium">
      <Icon className={granted ? "size-4 text-green-600" : "size-4 text-destructive"} aria-hidden />
      {granted ? "Granted" : "Denied"}
    </span>
  );
}

/** Door events from access-control devices: who opened which door, and every refused attempt. */
export default function AccessLogPage() {
  const filters = useFilters({ door: "", from: daysAgo(6), to: isoDay(), device_id: "", result: "" });
  const devices = useDeviceOptions();
  const fields: FilterField[] = [
    { kind: "search", key: "door", label: "Door number" },
    { kind: "period", label: "Period" },
    { kind: "choice", key: "device_id", label: "Device", options: devices },
    {
      kind: "choice",
      key: "result",
      label: "Result",
      options: [
        { value: "granted", label: "Granted" },
        { value: "denied", label: "Denied" },
      ],
    },
  ];
  const query = useAccessEvents(filters.list);

  const columns: Column<AccessEvent>[] = [
    { header: "Time", cell: (e) => <span className="tabular-nums">{formatDateTime(e.occurred_at)}</span> },
    { header: "Result", cell: (e) => <Result result={e.result} /> },
    {
      header: "Person",
      cell: (e) => e.employee_name || <span className="text-muted-foreground">Unknown PIN {e.device_pin ?? ""}</span>,
    },
    { header: "Door", cell: (e) => e.door || "—" },
    { header: "Device", cell: (e) => e.device_name || "—" },
    { header: "Verified by", cell: (e) => <span className="capitalize">{e.verify_mode || "—"}</span> },
    { header: "Reason", cell: (e) => <span className="text-xs text-muted-foreground">{e.reason || "—"}</span> },
  ];

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <PageHeader title="Access log" subtitle="Door events from access-control devices" />
      <FilteredTable
        filters={filters}
        fields={fields}
        noun="door event"
        query={query}
        print={{ title: "Access log", columns: PRINT_COLUMNS, load: accessEventsApi.list }}
        columns={columns}
        rowKey={(e) => e.id}
        ariaLabel="Access events"
        emptyTitle="No door events in the last seven days"
        emptyDescription="Events appear once a device in door access mode is registered and online."
      />
    </div>
  );
}
