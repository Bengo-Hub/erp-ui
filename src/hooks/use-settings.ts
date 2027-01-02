"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { extractApiError } from "@/lib/api/error";
import {
  brandingSettingsApi,
  businessSequencesApi,
  businessSettingsApi,
  tenantProfileApi,
  pickSettings,
  regionalSettingsApi,
  type BusinessSettings,
  type RegionalSettings,
} from "@/lib/api/settings";
import { zoneOf } from "@/lib/zone";

/* ---- Regional (currency / time / locale) ---- */
export function useRegionalSettings() {
  const q = useQuery({ queryKey: ["settings", "regional"], queryFn: regionalSettingsApi.get });
  return { ...q, settings: pickSettings<RegionalSettings>(q.data) };
}

/** The time zone the company works in. */
export function useCompanyZone(): string {
  return zoneOf(useRegionalSettings().settings?.timezone);
}

export function useSaveRegionalSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id?: number; data: Partial<RegionalSettings> }) =>
      regionalSettingsApi.save(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings", "regional"] });
      toast.success("Regional settings saved");
    },
    onError: (e) => toast.error(extractApiError(e, "Failed to save regional settings")),
  });
}

/* ---- Business / company ---- */
export function useBusinessSettings() {
  const q = useQuery({ queryKey: ["settings", "business"], queryFn: businessSettingsApi.get });
  return { ...q, settings: pickSettings<BusinessSettings>(q.data) };
}

/** The company identity from the accounts service (read-only in the ERP). */
export function useTenantProfile() {
  return useQuery({ queryKey: ["settings", "tenant-profile"], queryFn: tenantProfileApi.get, staleTime: 5 * 60_000 });
}

/** Saves the KRA PIN of the company. The P9 cards that waited for it are read again. */
export function useSaveCompanyPin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: tenantProfileApi.savePin,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings", "tenant-profile"] });
      // erp-api hears of the change a moment later.
      setTimeout(() => qc.invalidateQueries({ queryKey: ["pay-emails"] }), 4000);
      toast.success("The KRA PIN of the company is saved");
    },
    onError: (e) => toast.error(extractApiError(e, "The PIN could not be saved")),
  });
}

export function useSaveBusinessSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id?: number; data: Partial<BusinessSettings> }) =>
      businessSettingsApi.save(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings", "business"] });
      toast.success("Company settings saved");
    },
    onError: (e) => toast.error(extractApiError(e, "Failed to save company settings")),
  });
}

/* ---- Document numbering sequences ---- */
export function useDocumentSequences() {
  return useQuery({ queryKey: ["settings", "sequences"], queryFn: businessSequencesApi.list });
}

export function useSaveDocumentSequence() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: businessSequencesApi.save,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings", "sequences"] });
      toast.success("Number format saved");
    },
    onError: (e) => toast.error(extractApiError(e, "The number format was not saved")),
  });
}

/* ---- Branding (auth-api is SoT; read-only here) ---- */
export function useBrandingSettings() {
  return useQuery({
    queryKey: ["settings", "branding"],
    queryFn: brandingSettingsApi.get,
    retry: false,
  });
}
