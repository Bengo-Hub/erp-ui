import type { ReactNode } from 'react';

import { SubscriptionGate } from '@/components/subscription/subscription-gate';

/** Own payslips belong to the payroll module, like every page under /payroll. */
export default function MyPayslipsLayout({ children }: { children: ReactNode }) {
    return <SubscriptionGate feature="payroll">{children}</SubscriptionGate>;
}
