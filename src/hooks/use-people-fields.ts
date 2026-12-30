'use client';

import { useMemo } from 'react';

import { useDepartmentOptions, useJobTitleOptions } from '@/hooks/use-option-hooks';
import { type FilterField } from '@/lib/filters';
import { EMPLOYMENT_TYPES } from '@/lib/hrm';

/** The starting values of the people filters. */
export const PEOPLE = { search: '', department_id: '', job_title_id: '', employment_type: '' };

/**
 * The filters that pick people. The API reads them the same way on every HR list (leave, attendance,
 * payroll and so on). The outlet is not among them: the filter in the top bar sets it for every page.
 * Off for somebody who only sees their own records.
 */
export function usePeopleFields(on = true): FilterField[] {
    const { options: departments } = useDepartmentOptions();
    const { options: titles } = useJobTitleOptions('id');
    return useMemo(
        () =>
            on
                ? [
                      { kind: 'search', key: 'search', label: 'Search name or staff number' },
                      { kind: 'choice', key: 'department_id', label: 'Department', options: departments },
                      { kind: 'choice', key: 'job_title_id', label: 'Job title', options: titles },
                      { kind: 'choice', key: 'employment_type', label: 'Employment type', options: EMPLOYMENT_TYPES }
                  ]
                : [],
        [on, departments, titles]
    );
}
