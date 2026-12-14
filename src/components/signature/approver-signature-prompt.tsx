"use client";

import { SignatureRequestPrompt } from "@bengo-hub/shared-ui-lib/signature";

import { useAppPermissions } from "@/hooks/use-app-permissions";
import { useSignatureApi } from "@/hooks/use-signature-api";
import { useAuthStore } from "@/store/auth";

/** Permissions that let someone approve something whose documents carry an approver signature. */
const APPROVER_PERMISSIONS = [
  "approvals.decide",
  "hrm.payroll.manage",
  "hrm.leave.manage",
  "hrm.attendance.manage",
  "hrm.appraisal.manage",
  "approve_leaverequest",
  "approve_timesheet",
];

/**
 * Asks an approver once for their signature when their account has none. It never shows for
 * staff without an approval permission. "Not now" hides it until the next session; once saved,
 * the signature lives on their Codevertex account and it never asks again.
 */
export function ApproverSignaturePrompt() {
  const api = useSignatureApi();
  const authenticated = useAuthStore((s) => s.status === "authenticated");
  const { hasAnyPermission } = useAppPermissions();
  const enabled = authenticated && !!api.userKey && hasAnyPermission(APPROVER_PERMISSIONS);
  return <SignatureRequestPrompt {...api} enabled={enabled} />;
}
