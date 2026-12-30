import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { apiClient } from "@/lib/api/client";

export interface OutletOption {
  id: string;
  code: string;
  name: string;
  useCase?: string;
  isHq?: boolean;
}

interface OutletFilterState {
  selectedOutlet: OutletOption | null;
  outlets: OutletOption[];
  /** True once we've applied the login-time default-outlet preselect for this session. */
  autoInitialized: boolean;
  /** Organisation the chosen outlet belongs to. */
  scope: string;
  setOutlets: (outlets: OutletOption[]) => void;
  selectOutlet: (outlet: OutletOption | null) => void;
  clearOutlet: () => void;
  setAutoInitialized: (v: boolean) => void;
  /** Point the filter at an organisation: an outlet of another one is forgotten. */
  useFor: (scope: string) => void;
  /** Clear all outlet-filter state (called on logout so the next user re-initialises). */
  reset: () => void;
}

export const useOutletFilterStore = create<OutletFilterState>()(
  persist(
    (set, get) => ({
      selectedOutlet: null,
      outlets: [],
      autoInitialized: false,
      scope: "",
      setOutlets: (outlets) => set({ outlets }),
      selectOutlet: (outlet) => {
        apiClient.setOutletID(outlet?.id ?? null);
        set({ selectedOutlet: outlet });
      },
      clearOutlet: () => get().selectOutlet(null),
      setAutoInitialized: (v) => set({ autoInitialized: v }),
      useFor: (scope) => {
        if (get().scope !== scope) set({ scope, selectedOutlet: null, outlets: [], autoInitialized: false });
        apiClient.setOutletID(get().selectedOutlet?.id ?? null);
      },
      reset: () => set({ selectedOutlet: null, outlets: [], autoInitialized: false, scope: "" }),
    }),
    {
      name: "erp-outlet-filter",
      storage: createJSONStorage(() => localStorage),
      // `outlets` is refetched each load; only the user's chosen outlet + init flag persist.
      partialize: (s) => ({ selectedOutlet: s.selectedOutlet, autoInitialized: s.autoInitialized, scope: s.scope }),
    },
  ),
);
