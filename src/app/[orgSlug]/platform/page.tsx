import { redirect } from "next/navigation";

/**
 * There is no platform overview in the ERP (owner, 29 November 2026): tenants are managed in SSO
 * and switched from the top bar, so the old "Tenants" and "Overview" stubs were removed. The
 * "Platform" breadcrumb lands on the one platform page the ERP has, the holiday calendar.
 */
export default async function Page({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  redirect(`/${orgSlug}/platform/holidays`);
}
