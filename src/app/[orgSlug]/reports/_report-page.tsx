"use client";

import { notFound } from "next/navigation";

import { type ComponentProps } from "react";

import { ReportRunner } from "@/components/reports/report-runner";
import { getReportConfig } from "@/lib/reports-config";

/** Thin client wrapper: finds a report by its key and runs it. */
export function ReportPage({ reportKey, notice }: { reportKey: string } & Pick<ComponentProps<typeof ReportRunner>, "notice">) {
  const config = getReportConfig(reportKey);
  if (!config) notFound();
  return <ReportRunner config={config} notice={notice} />;
}
