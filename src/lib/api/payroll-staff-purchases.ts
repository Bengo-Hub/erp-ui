/** What employees buy and pay from their salary. */

import { apiClient } from '@/lib/api/client';
import { type ListParams, type Paginated } from '@/lib/api/drf';

export type StaffPurchaseStatus = 'active' | 'settled' | 'cancelled';

export interface StaffPurchase {
    id: string;
    employee_id: string;
    employee_name: string;
    employee_number: string;
    /** Where it was recorded: at the till (layaway or credit sale) or by HR (manual). */
    origin: 'layaway' | 'credit_sale' | 'manual';
    /** The sale at the till. */
    pos_reference: string;
    description: string;
    purchased_on: string; // YYYY-MM-DD
    /** The first payroll month that takes it, YYYY-MM. */
    recover_from: string;
    amount: string;
    installment_amount: string;
    installments: number;
    recovered: string;
    outstanding: string;
    status: StaffPurchaseStatus;
    /** Payroll has taken a part, so nothing can change any more. */
    locked: boolean;
    /** On a payslip that is not paid yet. */
    on_payslip: boolean;
}

/** What HR fills in. For a purchase made at the till only the months count; the rest stays with the till. */
export interface StaffPurchaseInput {
    employee_id: string;
    description: string;
    amount: string;
    purchased_on: string;
    recover_from: string;
    installments: number;
}

const BASE = '/hrm/staff-purchases';

export const staffPurchasesApi = {
    list: (params?: ListParams) => apiClient.get<Paginated<StaffPurchase>>(BASE, params),
    create: (data: Partial<StaffPurchaseInput>) => apiClient.post<StaffPurchase>(BASE, data),
    update: (id: number | string, data: Partial<StaffPurchaseInput>) => apiClient.put<StaffPurchase>(`${BASE}/${id}`, data),
    remove: (id: number | string) => apiClient.delete<void>(`${BASE}/${id}`)
};
