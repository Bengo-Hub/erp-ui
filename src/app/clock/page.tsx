import type { Metadata } from 'next';

import { ClockStation } from '@/components/clock-station/clock-station';

export const metadata: Metadata = {
    title: 'Clock in',
    description: 'Clock in and out on this device',
    robots: { index: false, follow: false }
};

/** The shared tablet staff clock in on. No login: the device is known by its own token. */
export default function ClockPage() {
    return <ClockStation />;
}
