'use client';

import { useQuery } from '@tanstack/react-query';

import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { peopleApi, type LookupRow } from '@/lib/api/people';

const toOptions = (rows: LookupRow[]): ComboboxOption[] => rows.map((r) => ({ value: r.id, label: r.name, hint: r.employee_number }));

/**
 * Finds a member of staff by name, staff number or email. HR sees the first names at once; anybody
 * else types at least two letters and gets names only (the API decides).
 */
export function PersonPicker({
    id,
    value,
    valueLabel,
    onChange,
    placeholder = 'Search by name',
    disabled,
    clearable
}: {
    id?: string;
    value: string;
    /** Name of the person already chosen. */
    valueLabel?: string;
    onChange: (employeeId: string, name: string) => void;
    placeholder?: string;
    disabled?: boolean;
    clearable?: boolean;
}) {
    const first = useQuery({ queryKey: ['people', 'first'], queryFn: ({ signal }) => peopleApi.lookup('', signal), staleTime: 300_000, retry: false });
    return (
        <Combobox
            id={id}
            value={value}
            valueLabel={valueLabel}
            onChange={(v, option) => onChange(v, option?.label ?? '')}
            options={toOptions(first.data ?? [])}
            onRemoteSearch={(q, { signal }) => peopleApi.lookup(q, signal).then(toOptions)}
            remoteThreshold={Number.MAX_SAFE_INTEGER}
            placeholder={placeholder}
            searchPlaceholder="Type at least two letters"
            emptyText="Nobody found"
            disabled={disabled}
            clearable={clearable}
        />
    );
}
