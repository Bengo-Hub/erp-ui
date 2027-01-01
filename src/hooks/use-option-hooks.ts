"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useDepartments, useJobGroups, useJobTitles } from "@/hooks/use-hrm-settings";
import { useLeaveCategories } from "@/hooks/use-leave";
import { useOutlets } from "@/hooks/use-outlets";
import { useWorkSites } from "@/hooks/use-work-sites";
import { apiClient } from "@/lib/api/client";
import { normalizeList } from "@/lib/api/drf";
import { type Department, type JobGroup, type NamedRecord } from "@/lib/api/hrm-settings";
import { type LeaveCategory } from "@/lib/api/leave";
import { useAuthStore } from "@/store/auth";
import { useOutletFilterStore } from "@/store/outlet-filter";
import { useTenantFilterStore } from "@/store/tenant-filter";

export interface Option {
  value: string;
  label: string;
}
export interface OptionsResult {
  options: Option[];
  isLoading: boolean;
}

/** Departments as `{value,label}` options. */
export function useDepartmentOptions(): OptionsResult {
  const { data, isLoading } = useDepartments({ limit: 500 });
  const options = useMemo(
    () =>
      normalizeList<Department>(data).results.map((d) => ({
        value: String(d.id),
        label: d.name,
      })),
    [data],
  );
  return { options, isLoading };
}

/** Job groups as `{value,label}` options. */
export function useJobGroupOptions(): OptionsResult {
  const { data, isLoading } = useJobGroups({ limit: 500 });
  const options = useMemo(
    () =>
      normalizeList<JobGroup>(data).results.map((g) => ({
        value: String(g.id),
        label: g.grade ? `${g.name} (${g.grade})` : g.name,
      })),
    [data],
  );
  return { options, isLoading };
}

/** Job titles as `{value,label}` options. A job posting's `title` is a text label, so the
 * option value is the title NAME (the combobox also accepts a freely-typed new title); records that
 * point at a title ask for its id. */
export function useJobTitleOptions(value: "name" | "id" = "name"): OptionsResult {
  const { data, isLoading } = useJobTitles({ limit: 500 });
  const options = useMemo(
    () =>
      normalizeList<NamedRecord>(data).results.map((t) => {
        const label = t.name ?? (t as { title?: string }).title ?? String(t.id);
        return { value: value === "id" ? String(t.id) : label, label };
      }),
    [data, value],
  );
  return { options, isLoading };
}

/** Leave types (categories) as `{value,label}` options. */
export function useLeaveTypeOptions(): OptionsResult {
  const { data, isLoading } = useLeaveCategories({ limit: 500 });
  const options = useMemo(
    () =>
      normalizeList<LeaveCategory>(data).results.map((c) => ({
        value: String(c.id),
        label: c.name ?? String(c.id),
      })),
    [data],
  );
  return { options, isLoading };
}

/** Shared loader for the erp-api cost-allocation lookup endpoints (S2S proxy to projects-service /
 * treasury, with a server-side distinct-values fallback). Returns {results|data: [{value,label}]}. */
function useLookup(path: string, key: string): OptionsResult {
  const { data, isLoading } = useQuery({
    queryKey: ["pay-lookup", key],
    queryFn: () => apiClient.get<{ results?: Option[]; data?: Option[] }>(path),
    staleTime: 5 * 60 * 1000,
  });
  const options = useMemo(() => data?.results ?? data?.data ?? [], [data]);
  return { options, isLoading };
}

/** Project options — from GET /hrm/payroll/lookups/projects (projects-service S2S, fallback to
 * distinct project IDs on erp records). The combobox still accepts typed values for new IDs. */
export function useProjectOptions(): OptionsResult {
  return useLookup("/hrm/payroll/lookups/projects", "projects");
}

/** Cost-center options — from GET /hrm/payroll/lookups/cost-centers (treasury S2S, fallback to
 * distinct cost_center IDs on erp records). */
export function useCostCenterOptions(): OptionsResult {
  return useLookup("/hrm/payroll/lookups/cost-centers", "cost-centers");
}

/** The accounts in finance that staff loans can be booked on; the value is the account code. */
export function useLoanAccountOptions(): OptionsResult {
  return useLookup("/hrm/payroll/lookups/loan-accounts", "loan-accounts");
}

/**
 * The outlets (branches) of the organisation on screen as `{value,label}` options. `defaultId` is
 * the one to preselect: the outlet chosen in the filter, else the person's own, else the head
 * office, else the first.
 */
export function useOutletOptions(): OptionsResult & { defaultId: string } {
  const own = useAuthStore((s) => s.user?.tenantSlug) ?? "";
  const home = useAuthStore((s) => s.user?.outletId);
  const slug = useTenantFilterStore((s) => s.selected?.slug) ?? own;
  const chosen = useOutletFilterStore((s) => s.selectedOutlet?.id);
  const { data, isLoading } = useOutlets(slug);
  const options = useMemo(() => (data ?? []).map((o) => ({ value: o.id, label: o.name })), [data]);
  const known = (id?: string | null) => data?.find((o) => o.id === id)?.id;
  const defaultId = known(chosen) ?? known(home) ?? (data?.find((o) => o.is_hq) ?? data?.[0])?.id ?? "";
  return { options, isLoading, defaultId };
}

/** Active work sites (geo-fences) as `{value,label}` options. */
export function useWorkSiteOptions(): OptionsResult {
  const { data, isLoading } = useWorkSites();
  const options = useMemo(() => (data?.data ?? []).map((s) => ({ value: s.id, label: s.name })), [data]);
  return { options, isLoading };
}
