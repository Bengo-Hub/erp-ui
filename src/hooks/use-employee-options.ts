"use client";

import { useMemo } from "react";

import { useAppPermissions } from "@/hooks/use-app-permissions";
import { useEmployees } from "@/hooks/use-employees";
import { normalizeList } from "@/lib/api/drf";
import { type Employee } from "@/lib/api/employees";
import { employeeName } from "@/lib/hrm";

/**
 * Employees as `{value,label}` options for form selects (first 500). Empty for people who may not
 * see the staff list; pages they share with HR then show their own records without a name filter.
 */
export function useEmployeeOptions() {
  const { hasPermission } = useAppPermissions();
  const { data, isLoading } = useEmployees({ page_size: 500 }, hasPermission("hrm.employee.view"));
  const options = useMemo(
    () =>
      normalizeList<Employee>(data).results.map((e) => ({
        value: String(e.id),
        label: employeeName(e),
      })),
    [data],
  );
  return { options, isLoading };
}
