'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { makeResourceHooks } from '@/hooks/use-crud-resource';
import { normalizeList } from '@/lib/api/drf';
import { extractApiError } from '@/lib/api/error';
import {
    type ComponentCategory,
    componentsApi,
    employeeComponentsApi,
    type EmployeeComponentInput,
    formulasApi,
    generalHrApi,
    loansApi,
    loanTypesApi,
    levyBasesApi,
    deductionLimitsApi,
    type DeductionLimitsDoc,
    type LevyRule,
    perDiemPolicyApi,
    type LoanInput,
    type LoanType,
    type PerDiemPolicy,
    type Formula,
    type GeneralHrSettings,
    type Loan,
    type PayrollComponent
} from '@/lib/api/payroll-settings';

/** What shows components: the settings, and the page of each person. */
const COMPONENT_KEYS = ['pay-components', 'employee-components'];

/** Every earning, deduction or benefit the company sees: the platform's and its own, in one answer. */
export function usePayComponents(category: ComponentCategory) {
    return useQuery({
        queryKey: ['pay-components', category],
        queryFn: () => componentsApi.list({ category, limit: 500 }),
        select: (data) => normalizeList<PayrollComponent>(data).results
    });
}

/** The platform's own values of a component, for a change that reaches all companies. */
export function usePlatformComponent(id: number | string | undefined, enabled: boolean) {
    return useQuery({
        queryKey: ['pay-components', 'platform', id],
        queryFn: () => componentsApi.get(id!, true),
        enabled: enabled && !!id
    });
}

export function useSavePayComponent() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, data, forAll }: { id?: number | string; data: Partial<PayrollComponent>; forAll?: boolean }) => (id ? componentsApi.update(id, data, forAll) : componentsApi.create(data, forAll)),
        onSuccess: (saved, v) => {
            COMPONENT_KEYS.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
            toast.success(v.forAll ? `${saved.name} saved for all companies` : `${saved.name} saved`);
        },
        onError: (e) => toast.error(extractApiError(e, 'The component could not be saved'))
    });
}

export function useDeletePayComponent() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: number | string) => componentsApi.remove(id),
        onSuccess: () => {
            COMPONENT_KEYS.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
            toast.success('Component deleted');
        },
        onError: (e) => toast.error(extractApiError(e, 'The component could not be deleted'))
    });
}

const loans = makeResourceHooks<Loan>('pay-loans', loansApi, 'Loan');
export const useLoans = loans.useList;
export const useSaveLoan = loans.useSave;
export const useDeleteLoan = loans.useRemove;

/** The installment and interest of the terms on the form; null while something is missing. */
export function useLoanSchedule(terms: LoanInput | null) {
    return useQuery({
        queryKey: ['pay-loan-schedule', terms],
        queryFn: () => loansApi.schedule(terms as LoanInput),
        enabled: !!terms,
        placeholderData: (previous) => previous,
        retry: false
    });
}

/** Payroll recoveries of one employee loan. */
export function useLoanRecoveries(id: string | null) {
    return useQuery({
        queryKey: ['pay-loans', 'recoveries', id],
        queryFn: () => loansApi.recoveries(id as string),
        enabled: !!id
    });
}

const loanTypes = makeResourceHooks<LoanType>('pay-loan-types', loanTypesApi, 'Loan type');
export const useLoanTypes = loanTypes.useList;
export const useSaveLoanType = loanTypes.useSave;

/** Deletes a loan type. The page shows why it cannot be deleted, so nothing is said here. */
export function useDeleteLoanType() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: number | string) => loanTypesApi.remove(id),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['pay-loan-types'] });
            toast.success('Loan type deleted');
        }
    });
}

const formulas = makeResourceHooks<Formula>('pay-formulas', formulasApi, 'Formula');
export const useFormulas = formulas.useList;
export const useDeleteFormula = formulas.useRemove;

/** Full formula detail (bands + split) for the band/tier editor. */
export function useFormula(id: string | null) {
    return useQuery({
        queryKey: ['pay-formula', id],
        queryFn: () => formulasApi.get(id!),
        enabled: !!id && id !== 'new'
    });
}

/** Create/update a formula WITH its bands + split (editor save). */
export function useSaveFormulaDetail() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, data, forAll }: { id?: string; data: Partial<Formula>; forAll?: boolean }) => (id && id !== 'new' ? formulasApi.update(id, data, forAll) : formulasApi.create(data)),
        onSuccess: (_r, v) => {
            qc.invalidateQueries({ queryKey: ['pay-formulas'] });
            qc.invalidateQueries({ queryKey: ['pay-formula', v.id] });
            toast.success(v.id && v.id !== 'new' ? 'Formula updated' : 'Formula created');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save formula'))
    });
}

// ---- Platform defaults: switch on/off, customise, revert ----

/** Switch a payroll component on or off for the organisation. */
export function useSetComponentActive() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, active }: { id: number | string; active: boolean }) => componentsApi.setActive(id, active),
        onSuccess: (_r, v) => {
            COMPONENT_KEYS.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
            qc.invalidateQueries({ queryKey: ['general-hr-settings'] });
            toast.success(v.active ? 'Component switched on' : 'Component switched off');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to change the component'))
    });
}

/** Drop the organisation's changes to a platform component. */
export function useRevertComponent() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: number | string) => componentsApi.revert(id),
        onSuccess: () => {
            COMPONENT_KEYS.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
            qc.invalidateQueries({ queryKey: ['general-hr-settings'] });
            toast.success('Platform default restored');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to restore the platform default'))
    });
}

/** Make the organisation's own copy of a platform formula. Resolves to the new formula. */
export function useCustomiseFormula() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: number | string) => formulasApi.customise(id),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['pay-formulas'] });
            toast.success('Your organisation now has its own copy of this formula');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to customise the formula'))
    });
}

/** Remove the organisation's versions of a formula so the platform default applies again. */
export function useRevertFormula() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: number | string) => formulasApi.revert(id),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['pay-formulas'] });
            qc.invalidateQueries({ queryKey: ['pay-formula'] });
            toast.success('Platform formula restored');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to restore the platform formula'))
    });
}

/** Every KRA relief the organisation has, with its on/off state and source. */
export function useReliefs() {
    return useQuery({ queryKey: ['pay-relief', 'all'], queryFn: () => formulasApi.reliefs() });
}

export function useRevertRelief() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (reliefType: string) => formulasApi.revertRelief(reliefType),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['pay-relief'] });
            toast.success('Platform relief restored');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to restore the relief'))
    });
}

// ---- Tax relief management (formulas/relief-status + formula-management) ----
export function useReliefStatus(reliefType: string | null) {
    return useQuery({
        queryKey: ['pay-relief', reliefType],
        queryFn: () => formulasApi.reliefStatus(reliefType!),
        enabled: !!reliefType
    });
}

export function useUpdateRelief() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data: { relief_type: string; is_active: boolean; effective_date?: string }) => formulasApi.updateRelief(data),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['pay-relief'] });
            toast.success('Tax relief updated');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to update relief'))
    });
}

// ---- General HR / statutory settings (singleton) ----
export function useGeneralHrSettings() {
    return useQuery({ queryKey: ['general-hr-settings'], queryFn: () => generalHrApi.get() });
}

/** Resolve the general-hr-settings response (list envelope or plain object) to the singleton. */
export function generalHrSingleton(data: unknown): GeneralHrSettings | undefined {
    if (Array.isArray(data) || (data && typeof data === 'object' && 'results' in (data as object))) {
        return normalizeList<GeneralHrSettings>(data as never).results[0];
    }
    return (data as GeneralHrSettings) || undefined;
}

export function useSaveGeneralHrSettings() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, data }: { id?: number | string; data: Partial<GeneralHrSettings> }) => (id ? generalHrApi.update(id, data) : generalHrApi.create(data)),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['general-hr-settings'] });
            toast.success('Settings saved');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save settings'))
    });
}

export function useLevyBases() {
    return useQuery({ queryKey: ['levy-bases'], queryFn: () => levyBasesApi.list() });
}

export function useSetLevyRule() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ code, rule }: { code: string; rule: LevyRule }) => levyBasesApi.set(code, rule),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['levy-bases'] });
            toast.success('Levy rule saved');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save the levy rule'))
    });
}

export function useCancelLevyRule() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ code, from }: { code: string; from: string }) => levyBasesApi.cancel(code, from),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['levy-bases'] });
            toast.success('Levy rule cancelled');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to cancel the levy rule'))
    });
}

export function useDeductionLimits() {
    return useQuery({ queryKey: ['deduction-limits'], queryFn: () => deductionLimitsApi.get() });
}

export function useSetDeductionLimits() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (doc: DeductionLimitsDoc) => deductionLimitsApi.set(doc),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['deduction-limits'] });
            toast.success('Deduction limits saved');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save the deduction limits'))
    });
}

export function usePerDiemPolicy() {
    return useQuery({ queryKey: ['per-diem-policy'], queryFn: () => perDiemPolicyApi.get() });
}

export function useSavePerDiemPolicy() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data: PerDiemPolicy) => perDiemPolicyApi.save(data),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['per-diem-policy'] });
            toast.success('Per diem policy saved');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save the per diem policy'))
    });
}

/** Earnings, deductions and benefits given to one employee. */
export function useEmployeeComponents(employeeId: number | string | undefined) {
    return useQuery({
        queryKey: ['employee-components', employeeId],
        queryFn: () => employeeComponentsApi.list(employeeId!),
        enabled: !!employeeId
    });
}

export function useSaveEmployeeComponent(employeeId: number | string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, data }: { id?: string; data: EmployeeComponentInput }) => (id ? employeeComponentsApi.update(employeeId, id, data) : employeeComponentsApi.create(employeeId, data)),
        onSuccess: (_r, v) => {
            qc.invalidateQueries({ queryKey: ['employee-components', employeeId] });
            qc.invalidateQueries({ queryKey: ['payroll', 'pay-summary', employeeId] });
            toast.success(v.data.is_active === false ? 'Saved. Payroll leaves this item out for this person' : v.id ? 'Pay item updated' : 'Pay item saved for this person');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to save the assignment'))
    });
}

export function useDeleteEmployeeComponent(employeeId: number | string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => employeeComponentsApi.remove(employeeId, id),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['employee-components', employeeId] });
            qc.invalidateQueries({ queryKey: ['payroll', 'pay-summary', employeeId] });
            toast.success('Saved. Payroll follows this from the next run');
        },
        onError: (e) => toast.error(extractApiError(e, 'Failed to remove the pay item'))
    });
}

/** The organisation's switched-on components that can be given to employees one by one. */
export function useAssignableComponents() {
    return useQuery({
        queryKey: ['pay-components', 'assignable'],
        queryFn: () => componentsApi.list({ active: 'true', limit: 500 }),
        select: (data) => normalizeList<PayrollComponent>(data).results.filter((c) => c.assignable)
    });
}
