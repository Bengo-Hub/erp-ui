'use client';

import { makeResourceHooks } from '@/hooks/use-crud-resource';
import { staffPurchasesApi, type StaffPurchase } from '@/lib/api/payroll-staff-purchases';

const purchases = makeResourceHooks<StaffPurchase>('staff-purchases', staffPurchasesApi, 'Staff purchase');
export const useStaffPurchases = purchases.useList;
export const useSaveStaffPurchase = purchases.useSave;
export const useDeleteStaffPurchase = purchases.useRemove;
