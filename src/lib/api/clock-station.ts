/**
 * Clock-in stations: a shared tablet staff clock in on with a PIN.
 *
 * HR creates and links stations with their own login (`stationsApi`). The tablet itself has no
 * login: it sends its own token (`clockStation`), which is kept on the device.
 */

import { type AttendanceDevice } from '@/lib/api/attendance-devices';
import { apiClient, resolveApiBaseUrl } from '@/lib/api/client';

const STATIONS = '/hrm/attendance/stations';

/** The token is readable only in this answer. */
export interface StationLink {
    station: AttendanceDevice;
    token: string;
}

export const stationsApi = {
    create: (data: { name: string; outlet_id?: string }) => apiClient.post<StationLink>(STATIONS, data),
    /** A new token; the tablet with the old one stops working. */
    relink: (id: string) => apiClient.post<StationLink>(`${STATIONS}/${id}/link`, {}),
    /** The person chooses a new PIN at their next clock-in. */
    resetPin: (employeeId: string) => apiClient.delete<void>(`${STATIONS}/pins/${employeeId}`)
};

const TOKEN_KEY = 'clock-station-token';

export const stationToken = {
    get: () => window.localStorage.getItem(TOKEN_KEY),
    set: (token: string) => window.localStorage.setItem(TOKEN_KEY, token),
    clear: () => window.localStorage.removeItem(TOKEN_KEY)
};

/** Address that turns the device it is opened on into the station. The part after # stays on the device. */
export function stationUrl(token: string): string {
    return `${window.location.origin}/clock#${token}`;
}

export interface StationPerson {
    id: string;
    name: string;
    state: 'out' | 'in' | 'done';
    in?: string;
    out?: string;
    has_pin: boolean;
    /** Planned hours, HH:MM. */
    shift_start?: string;
    shift_end?: string;
    away?: 'leave' | 'day_off';
}

export interface StationView {
    name: string;
    outlet?: string;
    timezone: string;
    now: string;
    ask_pin: boolean;
    photo: boolean;
    staff: StationPerson[];
}

export interface StationClockResult {
    name: string;
    out: boolean;
    at: string;
    late_minutes: number;
    seconds_worked: number;
}

/** A refused station call. `code` is what the page acts on; `offline` when nothing was reached. */
export class StationError extends Error {
    constructor(
        public code: string,
        message: string
    ) {
        super(message);
    }
}

async function call<T>(path: string, token: string, init?: RequestInit): Promise<T> {
    let res: Response;
    try {
        res = await fetch(`${resolveApiBaseUrl().replace(/\/$/, '')}/api/v1/clock-station${path}`, {
            ...init,
            headers: { Authorization: `Station ${token}` },
            cache: 'no-store',
            signal: AbortSignal.timeout(20_000)
        });
    } catch {
        throw new StationError('offline', 'No connection. Check the internet on this device and try again.');
    }
    const body = (await res.json().catch(() => null)) as (T & { code?: string; error?: string }) | null;
    if (!res.ok || !body) throw new StationError(body?.code ?? 'failed', body?.error ?? 'Something went wrong. Please try again.');
    return body;
}

export const clockStation = {
    view: (token: string) => call<StationView>('', token),
    clock: (token: string, data: { employeeId: string; action: 'in' | 'out'; pin?: string; newPin?: string; photo?: Blob | null }) => {
        const form = new FormData();
        form.append('employee_id', data.employeeId);
        form.append('action', data.action);
        if (data.pin) form.append('pin', data.pin);
        if (data.newPin) form.append('new_pin', data.newPin);
        if (data.photo) form.append('photo', data.photo, 'clock.jpg');
        return call<StationClockResult>('/clock', token, { method: 'POST', body: form });
    }
};
