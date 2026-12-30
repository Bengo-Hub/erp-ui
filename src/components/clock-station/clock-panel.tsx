'use client';

import { Camera, Check, Delete, LogIn, LogOut, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { useStationCamera } from '@/components/clock-station/use-station-camera';
import { clockStation, StationError, type StationClockResult, type StationPerson } from '@/lib/api/clock-station';
import { cn } from '@/lib/utils';

const PIN_LENGTH = 4;
/** The panel closes by itself, so the next person never lands on someone else's name. */
const IDLE_MS = 45_000;
const RESULT_MS = 4_000;

type PinStep = 'enter' | 'choose' | 'repeat';

function hoursWorked(seconds: number): string {
    const minutes = Math.round(seconds / 60);
    return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

function Keypad({ onDigit, onDelete, disabled }: { onDigit: (d: string) => void; onDelete: () => void; disabled: boolean }) {
    const key =
        'flex h-16 items-center justify-center rounded-2xl border border-border bg-background text-2xl font-semibold tabular-nums text-foreground active:bg-primary active:text-primary-foreground disabled:opacity-40 sm:h-[4.5rem]';
    return (
        <div className="grid w-full max-w-xs grid-cols-3 gap-3">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button key={d} type="button" className={key} disabled={disabled} onClick={() => onDigit(d)}>
                    {d}
                </button>
            ))}
            <span aria-hidden />
            <button type="button" className={key} disabled={disabled} onClick={() => onDigit('0')}>
                0
            </button>
            <button type="button" className={key} disabled={disabled} onClick={onDelete} aria-label="Delete the last digit">
                <Delete className="size-6" />
            </button>
        </div>
    );
}

/** One person clocking in or out: PIN, photo, answer. */
export function ClockPanel({
    token,
    person,
    askPin,
    photo,
    formatTime,
    onClose,
    onStationError
}: {
    token: string;
    person: StationPerson;
    askPin: boolean;
    photo: boolean;
    formatTime: (iso?: string) => string;
    onClose: () => void;
    /** The station itself was refused; the page takes over. */
    onStationError: (e: StationError) => void;
}) {
    const done = person.state === 'done';
    const action = person.state === 'in' ? 'out' : 'in';
    const [step, setStep] = useState<PinStep>(person.has_pin ? 'enter' : 'choose');
    const [pin, setPin] = useState('');
    const [chosen, setChosen] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState<StationClockResult | null>(null);
    const { video, ready, snap } = useStationCamera(photo && !done && !result);
    const close = useRef(onClose);
    useEffect(() => {
        close.current = onClose;
    }, [onClose]);

    // Any tap (pin) or answer (error, result) starts the wait again.
    useEffect(() => {
        if (busy) return;
        const t = setTimeout(() => close.current(), result ? RESULT_MS : IDLE_MS);
        return () => clearTimeout(t);
    }, [pin, step, error, busy, result]);

    const send = async (data: { pin?: string; newPin?: string }) => {
        setBusy(true);
        setError('');
        try {
            const picture = photo ? await snap() : null;
            setResult(await clockStation.clock(token, { employeeId: person.id, action, photo: picture, ...data }));
        } catch (e) {
            const err = e instanceof StationError ? e : new StationError('failed', 'Something went wrong. Please try again.');
            if (err.code === 'unknown_station' || err.code === 'feature_not_in_plan') {
                onStationError(err);
                return;
            }
            if (err.code === 'pin_not_set') setStep('choose');
            else if (data.newPin) setStep('choose');
            setChosen('');
            setError(err.message);
        } finally {
            setPin('');
            setBusy(false);
        }
    };

    const complete = (value: string) => {
        if (step === 'enter') {
            void send({ pin: value });
            return;
        }
        if (step === 'choose') {
            if (new Set(value).size === 1) {
                setError('Choose a PIN with different digits.');
                setPin('');
                return;
            }
            setChosen(value);
            setPin('');
            setStep('repeat');
            return;
        }
        if (value !== chosen) {
            setError('The two PINs are not the same. Choose your PIN again.');
            setChosen('');
            setPin('');
            setStep('choose');
            return;
        }
        void send({ newPin: value });
    };

    const digit = (d: string) => {
        if (busy || pin.length >= PIN_LENGTH) return;
        setError('');
        const next = pin + d;
        setPin(next);
        if (next.length === PIN_LENGTH) complete(next);
    };

    const prompt = { enter: 'Enter your PIN', choose: 'Choose a PIN of 4 digits. You will use it every day.', repeat: 'Enter the same PIN again' }[step];

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-background" role="dialog" aria-modal="true" aria-label={`Clock ${action} ${person.name}`}>
            <div className="mx-auto flex min-h-full max-w-lg flex-col items-center gap-5 px-5 py-6">
                <div className="flex w-full items-start justify-between gap-4">
                    <div>
                        <p className="text-2xl font-bold text-foreground sm:text-3xl">{person.name}</p>
                        {!result && !done && (
                            <p className="mt-1 text-base text-muted-foreground">
                                {action === 'in'
                                    ? person.shift_start
                                        ? `Planned ${person.shift_start} to ${person.shift_end}`
                                        : 'Clocking in'
                                    : `Clocked in at ${formatTime(person.in)}`}
                            </p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        className="flex min-h-12 shrink-0 items-center gap-2 rounded-xl border border-border px-4 text-base font-medium text-foreground disabled:opacity-40"
                    >
                        <X className="size-5" /> {result || done ? 'Close' : 'Not me'}
                    </button>
                </div>

                {result ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center" role="status">
                        <span className="flex size-24 items-center justify-center rounded-full bg-emerald-600 text-white">
                            <Check className="size-12" strokeWidth={3} />
                        </span>
                        <p className="text-3xl font-bold text-foreground">
                            Clocked {result.out ? 'out' : 'in'} at {formatTime(result.at)}
                        </p>
                        {result.out ? (
                            <p className="text-lg text-muted-foreground">You worked {hoursWorked(result.seconds_worked)}.</p>
                        ) : (
                            result.late_minutes > 0 && <p className="text-lg text-amber-700">{result.late_minutes} minutes after your start time.</p>
                        )}
                    </div>
                ) : done ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
                        <p className="text-2xl font-bold text-foreground">You are done for today</p>
                        <p className="text-lg text-muted-foreground">
                            In at {formatTime(person.in)}, out at {formatTime(person.out)}. If that is wrong, tell your manager.
                        </p>
                    </div>
                ) : (
                    <>
                        {photo && (
                            <div className="relative size-32 overflow-hidden rounded-full border-4 border-border bg-muted sm:size-36">
                                <video ref={video} muted playsInline className="size-full scale-x-[-1] object-cover" />
                                {!ready && (
                                    <span className="absolute inset-0 flex items-center justify-center text-muted-foreground" aria-hidden>
                                        <Camera className="size-8" />
                                    </span>
                                )}
                            </div>
                        )}
                        {askPin ? (
                            <>
                                <p className="text-center text-lg font-medium text-foreground">{busy ? 'Saving' : prompt}</p>
                                <div className="flex gap-4" aria-label={`${pin.length} of ${PIN_LENGTH} digits entered`}>
                                    {Array.from({ length: PIN_LENGTH }, (_, i) => (
                                        <span key={i} className={cn('size-5 rounded-full border-2 border-primary', i < pin.length && 'bg-primary')} />
                                    ))}
                                </div>
                                <p className="min-h-6 text-center text-base font-medium text-destructive" role="alert">
                                    {error}
                                </p>
                                <Keypad onDigit={digit} onDelete={() => setPin((p) => p.slice(0, -1))} disabled={busy} />
                            </>
                        ) : (
                            <>
                                <p className="min-h-6 text-center text-base font-medium text-destructive" role="alert">
                                    {error}
                                </p>
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void send({})}
                                    className="flex min-h-20 w-full items-center justify-center gap-3 rounded-2xl bg-primary text-2xl font-bold text-primary-foreground disabled:opacity-50"
                                >
                                    {action === 'in' ? <LogIn className="size-7" /> : <LogOut className="size-7" />}
                                    {busy ? 'Saving' : action === 'in' ? 'Clock in' : 'Clock out'}
                                </button>
                            </>
                        )}
                        {photo && <p className="text-center text-sm text-muted-foreground">A photo is taken when you clock {action}, so your employer can see it was you.</p>}
                    </>
                )}
            </div>
        </div>
    );
}
