'use client';

import { Copy, KeyRound, Link2, Plus, Tablet, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { PermissionGate } from '@/components/auth/permission-gate';
import { Badge, Button, Card } from '@/components/ui/base';
import { Combobox } from '@/components/ui/combobox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { IconButton } from '@/components/ui/tooltip';
import { useDeleteDevice, useDevices } from '@/hooks/use-attendance-devices';
import { useLinkStation, useResetClockPin } from '@/hooks/use-clock-stations';
import { useEmployeeOptions } from '@/hooks/use-employee-options';
import { useOutletOptions } from '@/hooks/use-option-hooks';
import { type AttendanceDevice } from '@/lib/api/attendance-devices';
import { stationToken, stationUrl } from '@/lib/api/clock-station';
import { timeAgo } from '@/lib/date-range';

/** The page the station opens. Opened in a new tab, so this one can be signed out. */
const openStation = () => window.open('/clock', '_blank', 'noopener');

/** A linked station: open it on this device, or copy the link for another one. */
function LinkedDialog({ token, name, onClose }: { token: string; name: string; onClose: () => void }) {
    const useHere = () => {
        stationToken.set(token);
        openStation();
        onClose();
    };
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(stationUrl(token));
            toast.success('Link copied. Open it on the device at work.');
        } catch {
            toast.error('The browser did not allow copying. Use this device instead.');
        }
    };
    return (
        <Dialog
            open
            onClose={onClose}
            title={`${name} is ready`}
            description="Set it up now: the link is shown only once. A new link can be made at any time."
            footer={
                <Button variant="outline" size="sm" onClick={onClose}>
                    Close
                </Button>
            }
        >
            <div className="space-y-3">
                <button type="button" onClick={useHere} className="flex w-full items-center gap-4 rounded-xl border-2 border-primary p-4 text-left hover:bg-accent">
                    <Tablet className="size-8 shrink-0 text-primary" />
                    <span>
                        <span className="block font-bold text-foreground">Use this device</span>
                        <span className="block text-sm text-muted-foreground">Opens the clock-in page in a new tab. Afterwards sign out of the ERP here, because staff will use this device.</span>
                    </span>
                </button>
                <button type="button" onClick={() => void copy()} className="flex w-full items-center gap-4 rounded-xl border border-border p-4 text-left hover:bg-accent">
                    <Copy className="size-8 shrink-0 text-muted-foreground" />
                    <span>
                        <span className="block font-bold text-foreground">Copy the link for another device</span>
                        <span className="block text-sm text-muted-foreground">Whoever has the link can open the clock-in page, so open it only on the device that stays at work.</span>
                    </span>
                </button>
            </div>
        </Dialog>
    );
}

function NewStationDialog({ onClose, onLinked }: { onClose: () => void; onLinked: (token: string, name: string) => void }) {
    const outlets = useOutletOptions();
    const link = useLinkStation();
    const [name, setName] = useState('');
    const [chosen, setChosen] = useState<string | null>(null);
    const outlet = chosen ?? outlets.defaultId;
    const label = name.trim() || outlets.options.find((o) => o.value === outlet)?.label || '';
    const submit = () => link.mutate({ name: label, outlet_id: outlet || undefined }, { onSuccess: (r) => onLinked(r.token, r.station.name) });
    return (
        <Dialog
            open
            onClose={onClose}
            title="New clock-in station"
            description="A tablet, phone or computer that stays at work."
            footer={
                <>
                    <Button variant="outline" size="sm" onClick={onClose} disabled={link.isPending}>
                        Cancel
                    </Button>
                    <Button size="sm" onClick={submit} disabled={!label || link.isPending}>
                        {link.isPending ? 'Creating' : 'Create station'}
                    </Button>
                </>
            }
        >
            <div className="grid gap-4">
                <Field label="Branch" htmlFor="station-outlet" help="Only staff of this branch, and staff without a branch, are listed. Leave it empty to list everyone.">
                    <Combobox id="station-outlet" value={outlet} onChange={setChosen} options={outlets.options} loading={outlets.isLoading} placeholder="All branches" clearable />
                </Field>
                <Field label="Name" htmlFor="station-name" required={!outlet}>
                    <Input id="station-name" value={name} maxLength={80} placeholder={label || 'e.g. Kitchen entrance'} onChange={(e) => setName(e.target.value)} />
                </Field>
            </div>
        </Dialog>
    );
}

function ResetPinDialog({ onClose }: { onClose: () => void }) {
    const employees = useEmployeeOptions();
    const reset = useResetClockPin();
    const [employee, setEmployee] = useState('');
    return (
        <Dialog
            open
            onClose={onClose}
            title="Clear a clock-in PIN"
            description="For someone who forgot their PIN. They choose a new one at their next clock-in."
            footer={
                <>
                    <Button variant="outline" size="sm" onClick={onClose} disabled={reset.isPending}>
                        Cancel
                    </Button>
                    <Button size="sm" disabled={!employee || reset.isPending} onClick={() => reset.mutate(employee, { onSuccess: onClose })}>
                        {reset.isPending ? 'Clearing' : 'Clear PIN'}
                    </Button>
                </>
            }
        >
            <Field label="Employee" htmlFor="pin-employee" required>
                <Combobox id="pin-employee" value={employee} onChange={setEmployee} options={employees.options} loading={employees.isLoading} placeholder="Select an employee" />
            </Field>
        </Dialog>
    );
}

/** Shared tablets and computers staff clock in on with their name and a PIN, for places without a fingerprint or face terminal. */
export default function ClockStationsPage() {
    const { data, isLoading, error, refetch } = useDevices({ mode: 'kiosk', limit: 100 });
    const outlets = useOutletOptions();
    const link = useLinkStation();
    const del = useDeleteDevice();
    const [creating, setCreating] = useState(false);
    const [resetting, setResetting] = useState(false);
    const [linked, setLinked] = useState<{ token: string; name: string } | null>(null);
    const [relinking, setRelinking] = useState<AttendanceDevice | null>(null);
    const [removing, setRemoving] = useState<AttendanceDevice | null>(null);
    const outletName = useMemo(() => new Map(outlets.options.map((o) => [o.value, o.label])), [outlets.options]);

    const columns: Column<AttendanceDevice>[] = [
        { header: 'Station', cell: (d) => <span className="font-medium text-foreground">{d.name}</span> },
        { header: 'Branch', cell: (d) => (d.outlet_id ? (outletName.get(d.outlet_id) ?? '…') : <span className="text-muted-foreground">All branches</span>) },
        { header: 'Status', cell: (d) => <Badge variant={d.online ? 'success' : 'secondary'}>{d.online ? 'Open' : 'Not open'}</Badge> },
        { header: 'Last seen', cell: (d) => timeAgo(d.last_seen_at) },
        { header: 'Punches today', className: 'text-right tabular-nums', headerClassName: 'text-right', cell: (d) => d.punch_count_today ?? 0 },
        {
            header: '',
            className: 'text-right',
            cell: (d) => (
                <PermissionGate permission="hrm.attendance.manage">
                    <div className="flex justify-end gap-1">
                        <IconButton label={`New link for ${d.name}`} onClick={() => setRelinking(d)}>
                            <Link2 className="size-4" />
                        </IconButton>
                        <IconButton label={`Remove ${d.name}`} onClick={() => setRemoving(d)}>
                            <Trash2 className="size-4 text-destructive" />
                        </IconButton>
                    </div>
                </PermissionGate>
            )
        }
    ];

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title="Clock-in stations"
                subtitle="One shared tablet or computer at work: staff tap their name and enter a PIN"
                actions={
                    <PermissionGate permission="hrm.attendance.manage">
                        <Button size="sm" variant="outline" onClick={() => setResetting(true)}>
                            <KeyRound className="mr-1.5 size-4" /> Clear a PIN
                        </Button>
                        <Button size="sm" onClick={() => setCreating(true)}>
                            <Plus className="mr-1.5 size-4" /> New station
                        </Button>
                    </PermissionGate>
                }
            />
            <Card>
                <DataTable
                    columns={columns}
                    rows={data?.data ?? []}
                    rowKey={(d) => d.id}
                    isLoading={isLoading}
                    error={error}
                    onRetry={refetch}
                    ariaLabel="Clock-in stations"
                    emptyTitle="No clock-in station yet"
                    emptyDescription="Open this page on the device that stays at work, create a station and choose Use this device."
                />
            </Card>

            {creating && (
                <NewStationDialog
                    onClose={() => setCreating(false)}
                    onLinked={(token, name) => {
                        setCreating(false);
                        setLinked({ token, name });
                    }}
                />
            )}
            {resetting && <ResetPinDialog onClose={() => setResetting(false)} />}
            {linked && <LinkedDialog token={linked.token} name={linked.name} onClose={() => setLinked(null)} />}
            <ConfirmDialog
                open={!!relinking}
                title="Make a new link?"
                description="The device that uses this station now stops working until the new link is opened on it. Do this when the device was replaced or lost."
                confirmLabel="Make a new link"
                loading={link.isPending}
                onCancel={() => setRelinking(null)}
                onConfirm={() =>
                    relinking &&
                    link.mutate(
                        { id: relinking.id, name: relinking.name },
                        {
                            onSuccess: (r) => {
                                setRelinking(null);
                                setLinked({ token: r.token, name: r.station.name });
                            }
                        }
                    )
                }
            />
            <ConfirmDialog
                open={!!removing}
                title="Remove this station?"
                description="The device stops working as a station. Everything recorded on it stays."
                confirmLabel="Remove station"
                destructive
                loading={del.isPending}
                onCancel={() => setRemoving(null)}
                onConfirm={() => removing && del.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
            />
        </div>
    );
}
