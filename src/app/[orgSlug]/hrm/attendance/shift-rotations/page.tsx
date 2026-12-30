import { redirect } from 'next/navigation';

/** Rotations are part of the rosters now; old bookmarks land there. */
export default async function ShiftRotationsRedirect({ params }: { params: Promise<{ orgSlug: string }> }) {
    const { orgSlug } = await params;
    redirect(`/${orgSlug}/hrm/attendance/rosters`);
}
