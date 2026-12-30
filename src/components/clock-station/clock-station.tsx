'use client';

import { CloudOff, MapPin, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ClockPanel } from '@/components/clock-station/clock-panel';
import { clockStation, StationError, stationToken, type StationPerson, type StationView } from '@/lib/api/clock-station';
import { LOCALE } from '@/lib/format';
import { cn } from '@/lib/utils';

const REFRESH_MS = 60_000;

/** Reads the token from the address (a station link) once, then keeps it on the device only. */
function takeToken(): string | null {
    const fromLink = window.location.hash.slice(1);
    if (fromLink) {
        stationToken.set(fromLink);
        window.history.replaceState(null, '', window.location.pathname);
    }
    return stationToken.get();
}

function Message({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
    return (
        <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-background p-8 text-center">
            <h1 className="text-2xl font-bold text-foreground">{title}</h1>
            <p className="max-w-md text-base text-muted-foreground">{text}</p>
            {action}
        </main>
    );
}

function PersonButton({ person, formatTime, onSelect }: { person: StationPerson; formatTime: (iso?: string) => string; onSelect: () => void }) {
    const status = {
        in: `In since ${formatTime(person.in)}`,
        done: `Out at ${formatTime(person.out)}`,
        out: person.away === 'leave' ? 'On leave' : person.away === 'day_off' ? 'Day off' : person.shift_start ? `${person.shift_start} to ${person.shift_end}` : 'Not in yet'
    }[person.state];
    return (
        <button
            type="button"
            onClick={onSelect}
            className={cn(
                'flex min-h-24 flex-col items-start justify-between gap-2 rounded-2xl border-2 p-4 text-left active:scale-[0.98]',
                person.state === 'in' ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950' : 'border-border bg-card',
                person.state === 'done' && 'opacity-60'
            )}
        >
            <span className="text-lg font-bold leading-tight text-foreground sm:text-xl">{person.name}</span>
            <span className={cn('text-sm tabular-nums sm:text-base', person.state === 'in' ? 'font-semibold text-emerald-800 dark:text-emerald-200' : 'text-muted-foreground')}>{status}</span>
        </button>
    );
}

/** The clock-in station: the clock, everyone's name with today's state, and the panel of the person who taps. */
export function ClockStation() {
    const [token, setToken] = useState<string | null | undefined>(undefined);
    const [view, setView] = useState<StationView | null>(null);
    const [refused, setRefused] = useState<StationError | null>(null);
    const [offline, setOffline] = useState(false);
    const [failure, setFailure] = useState('');
    const [selected, setSelected] = useState<StationPerson | null>(null);
    // The company's clock: the server's time at the last refresh plus the time since.
    const [skew, setSkew] = useState(0);
    const [now, setNow] = useState<number | null>(null);

    // eslint-disable-next-line react-hooks/set-state-in-effect -- the token lives in the browser only
    useEffect(() => setToken(takeToken()), []);

    const load = useCallback(async () => {
        if (!token) return;
        try {
            const v = await clockStation.view(token);
            setView(v);
            setSkew(new Date(v.now).getTime() - Date.now());
            setOffline(false);
            setFailure('');
            setRefused(null);
        } catch (e) {
            const err = e as StationError;
            if (err.code === 'unknown_station' || err.code === 'feature_not_in_plan') setRefused(err);
            else if (err.code === 'offline') setOffline(true);
            else setFailure(err.message);
        }
    }, [token]);

    useEffect(() => {
        if (!token) return;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the station, then keeps it fresh
        void load();
        const refresh = setInterval(() => void load(), REFRESH_MS);
        const onVisible = () => document.visibilityState === 'visible' && void load();
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('online', onVisible);
        return () => {
            clearInterval(refresh);
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('online', onVisible);
        };
    }, [token, load]);

    useEffect(() => {
        const tick = () => setNow(Date.now() + skew);
        tick();
        const t = setInterval(tick, 1000);
        return () => clearInterval(t);
    }, [skew]);

    // Keep the tablet's screen on while the station is open.
    useEffect(() => {
        if (!token || !('wakeLock' in navigator)) return;
        let lock: WakeLockSentinel | null = null;
        const hold = async () => {
            if (document.visibilityState !== 'visible') return;
            lock = await navigator.wakeLock.request('screen').catch(() => null);
        };
        void hold();
        document.addEventListener('visibilitychange', hold);
        return () => {
            document.removeEventListener('visibilitychange', hold);
            void lock?.release();
        };
    }, [token]);

    const zone = view?.timezone;
    const { clock, day, hm } = useMemo(
        () => ({
            clock: new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: zone }),
            day: new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', timeZone: zone }),
            hm: new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: zone })
        }),
        [zone]
    );
    const formatTime = (iso?: string) => (iso ? hm.format(new Date(iso)) : '');

    if (token === undefined) return null;
    if (!token) {
        return (
            <Message
                title="This device is not a clock-in station yet"
                text="Sign in to the ERP on this device as a manager, open HR, Attendance, Clock-in stations, and choose Use this device. Or open the station's link here."
            />
        );
    }
    if (refused) {
        return (
            <Message
                title="Clock-in is off on this device"
                text={refused.message}
                action={
                    <button type="button" onClick={() => void load()} className="mt-2 flex min-h-12 items-center gap-2 rounded-xl border border-border px-5 text-base font-medium">
                        <RefreshCw className="size-5" /> Try again
                    </button>
                }
            />
        );
    }
    if (!view) {
        return <Message title={offline || failure ? 'Not connected' : 'Opening the clock'} text={offline ? 'Waiting for the internet. This page connects by itself.' : failure || 'One moment.'} />;
    }

    return (
        <main className="min-h-dvh select-none bg-background px-4 py-5 sm:px-8">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-5xl font-bold tabular-nums tracking-tight text-foreground sm:text-7xl">{now === null ? '' : clock.format(now)}</p>
                    <p className="mt-1 text-base text-muted-foreground sm:text-lg">{now === null ? '' : day.format(now)}</p>
                </div>
                <div className="text-right">
                    <p className="flex items-center justify-end gap-1.5 text-base font-semibold text-foreground sm:text-lg">
                        <MapPin className="size-5 text-primary" /> {view.outlet || view.name}
                    </p>
                    <p className="text-sm text-muted-foreground sm:text-base">Tap your name to clock in or out</p>
                </div>
            </header>
            {(offline || failure) && (
                <p className="mt-4 flex items-center gap-2 rounded-xl bg-amber-100 px-4 py-3 text-base font-medium text-amber-900" role="status">
                    <CloudOff className="size-5" /> {offline ? 'No internet. Clocking in works again when the connection is back; until then tell your manager your time.' : failure}
                </p>
            )}
            {view.staff.length === 0 ? (
                <p className="mt-16 text-center text-lg text-muted-foreground">No staff at this branch yet. Add them in the ERP under HR, Employees.</p>
            ) : (
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                    {view.staff.map((p) => (
                        <PersonButton key={p.id} person={p} formatTime={formatTime} onSelect={() => setSelected(p)} />
                    ))}
                </div>
            )}
            {selected && (
                <ClockPanel
                    key={selected.id}
                    token={token}
                    person={selected}
                    askPin={view.ask_pin}
                    photo={view.photo}
                    formatTime={formatTime}
                    onClose={() => {
                        setSelected(null);
                        void load();
                    }}
                    onStationError={(e) => {
                        setSelected(null);
                        setRefused(e);
                    }}
                />
            )}
        </main>
    );
}
