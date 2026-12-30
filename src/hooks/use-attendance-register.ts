"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { registerApi, type RegisterChange } from "@/lib/api/attendance-register";
import { extractApiError } from "@/lib/api/error";

const REGISTER = ["attendance-register"];

/** One month of attendance, a row per person. `month` is YYYY-MM. */
export function useMonthRegister(month: string, outletId?: string) {
  return useQuery({
    queryKey: [...REGISTER, month, outletId ?? ""],
    queryFn: () => registerApi.get(month, outletId),
  });
}

export function useSaveRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (marks: RegisterChange[]) => registerApi.save(marks),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: REGISTER });
      qc.invalidateQueries({ queryKey: ["attendance"] });
      if (res.skipped.length) toast.warning(`${res.saved} saved, ${res.skipped.length} not changed: ${res.skipped[0].reason}`);
      else toast.success(`${res.saved} days saved`);
    },
    onError: (e) => toast.error(extractApiError(e, "Could not save the register")),
  });
}
