import type { ReactNode } from 'react';

import { SubscriptionGate } from '@/components/subscription/subscription-gate';

/** The own tax card belongs to the payroll module, like the own payslips. */
export default function MyTaxCardLayout({ children }: { children: ReactNode }) {
    return <SubscriptionGate feature="payroll">{children}</SubscriptionGate>;
}
