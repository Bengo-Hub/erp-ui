'use client';

import { Badge } from '@/components/ui/base';
import { type SettingSource } from '@/lib/api/payroll-settings';

/** Where a payroll setting comes from: the platform's default, the company's change to it, or the company's own. */
export const sourceLabel = (source?: SettingSource, platform?: boolean) => (source === 'platform' ? 'Platform default' : platform ? 'Customised' : 'Own');

export function SourceBadge({ source, platform }: { source?: SettingSource; platform?: boolean }) {
    return <Badge variant={source === 'platform' ? 'outline' : platform ? 'warning' : 'default'}>{sourceLabel(source, platform)}</Badge>;
}
