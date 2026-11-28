import { redirect } from "next/navigation";

/**
 * Payroll settings has no page of its own; its first tab is Earnings. Links to /settings/payroll
 * (the employee's "Earnings and deductions" card, old bookmarks) used to show a 404.
 */
export default async function PayrollSettingsIndex({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  redirect(`/${orgSlug}/settings/payroll/earnings`);
}
