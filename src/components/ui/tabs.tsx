"use client";

import { type KeyboardEvent, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface TabItem {
  key: string;
  label: ReactNode;
}

/**
 * Horizontal tab strip (controlled). With `panel`, the id of the `TabPanel` below it, the strip is a tab
 * list for screen readers and the arrow keys move between the tabs (WAI-ARIA tabs pattern). Enter or
 * space opens a tab, because its content may still have to load. Leave `panel` out when the tabs lead
 * to other pages.
 */
export function Tabs({
  tabs,
  active,
  onChange,
  className,
  panel,
  label,
}: {
  tabs: TabItem[];
  active: string;
  onChange: (key: string) => void;
  className?: string;
  panel?: string;
  /** What the tabs are about, for screen readers. */
  label?: string;
}) {
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')];
    const at = items.indexOf(e.target as HTMLElement);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: items.length - 1 }[e.key];
    if (at < 0 || to === undefined) return;
    e.preventDefault();
    items.at(to % items.length)?.focus();
  };
  return (
    <div
      className={cn("flex flex-wrap gap-1 border-b border-border", className)}
      {...(panel && { role: "tablist", "aria-label": label, onKeyDown: move })}
    >
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => onChange(tab.key)}
          className={cn(
            "-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
            active === tab.key
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
          {...(panel && {
            role: "tab",
            id: `${panel}-${tab.key}`,
            "aria-selected": active === tab.key,
            "aria-controls": active === tab.key ? panel : undefined,
            tabIndex: active === tab.key ? 0 : -1,
          })}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** The content of the open tab of a strip with the same `panel` id. */
export function TabPanel({ panel, active, className, children }: { panel: string; active: string; className?: string; children: ReactNode }) {
  return (
    <div role="tabpanel" id={panel} aria-labelledby={`${panel}-${active}`} className={className}>
      {children}
    </div>
  );
}
