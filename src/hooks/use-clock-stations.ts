'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { stationsApi } from '@/lib/api/clock-station';
import { extractApiError } from '@/lib/api/error';

const DEVICES = ['attendance-devices'];

/** Creates a station, or gives an existing one a new link when `id` is set. */
export function useLinkStation() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, name, outlet_id }: { id?: string; name: string; outlet_id?: string }) => (id ? stationsApi.relink(id) : stationsApi.create({ name, outlet_id })),
        onSuccess: () => qc.invalidateQueries({ queryKey: DEVICES }),
        onError: (e) => toast.error(extractApiError(e, 'Could not set up the clock-in station'))
    });
}

export function useResetClockPin() {
    return useMutation({
        mutationFn: (employeeId: string) => stationsApi.resetPin(employeeId),
        onSuccess: () => toast.success('PIN cleared. They choose a new one at their next clock-in.'),
        onError: (e) => toast.error(extractApiError(e, 'Could not clear the PIN'))
    });
}
