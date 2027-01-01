import type { PayrollCounts, Payslip } from './api/payroll.ts';
import type { FilterOption } from './filters.ts';

type Stage = keyof PayrollCounts;

interface StageLabel {
    label: string;
    variant: 'secondary' | 'default' | 'success' | 'warning' | 'error';
}

const STAGES: Record<Stage, StageLabel> = {
    rejected: { label: 'Sent back', variant: 'error' },
    draft: { label: 'Draft', variant: 'secondary' },
    pending: { label: 'Waiting for approval', variant: 'warning' },
    approved: { label: 'Approved', variant: 'success' },
    posted: { label: 'Posted, not paid', variant: 'default' },
    paid: { label: 'Paid', variant: 'success' }
};

/** From the first step to the last one. */
const ORDER = Object.keys(STAGES) as Stage[];

/** The approval states the payslip list can be filtered by. */
export const APPROVAL_STATES: FilterOption[] = (['draft', 'pending', 'approved', 'rejected'] as const).map((value) => ({ value, label: STAGES[value].label }));

/** Where a payroll month stands: the step that is furthest behind, with a count when others are further. */
export function monthStage(counts: PayrollCounts): StageLabel {
    const total = ORDER.reduce((sum, stage) => sum + counts[stage], 0);
    const stage = ORDER.find((s) => counts[s] > 0) ?? 'draft';
    const { label, variant } = STAGES[stage];
    return { variant, label: counts[stage] < total ? `${label}: ${counts[stage]} of ${total}` : label };
}

/** Where one payslip stands. */
export function payslipStage(p: Pick<Payslip, 'status' | 'payment_status' | 'batch_ref'>): StageLabel {
    if (p.payment_status === 'paid') return STAGES.paid;
    if (p.status === 'approved' && p.batch_ref) return STAGES.posted;
    return STAGES[p.status as Stage] ?? STAGES.draft;
}
