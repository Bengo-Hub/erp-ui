'use client';

import { useState } from 'react';

import { PermissionGate } from '@/components/auth/permission-gate';
import { CrudManager, type CrudFieldDef } from '@/components/crud/crud-manager';
import { InheritedBadge } from '@/components/settings/inherited-badge';
import { Button } from '@/components/ui/base';
import { type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { Select, Switch } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page-header';
import { useDeletePlatformHoliday, useDeletePublicHoliday, usePlatformHolidays, usePublicHolidays, useSavePlatformHoliday, useSavePublicHoliday, useSetHolidayActive } from '@/hooks/use-leave';
import { normalizeList } from '@/lib/api/drf';
import { type PublicHoliday } from '@/lib/api/leave';
import { PAGE_SIZE } from '@/lib/hrm';
import { formatDate } from '@/lib/utils';

const fields: CrudFieldDef[] = [
    { name: 'name', label: 'Name', required: true, placeholder: 'e.g. Mashujaa Day' },
    { name: 'date', label: 'Date', type: 'date', required: true },
    { name: 'is_national', label: 'National holiday', type: 'switch' },
    {
        name: 'county',
        label: 'County',
        required: true,
        placeholder: 'e.g. Mombasa',
        showIf: (v) => !v.is_national
    }
];

/** Dates arrive as RFC 3339; the date input wants YYYY-MM-DD. */
const dateOnly = (v?: string) => (v ? v.slice(0, 10) : '');

const thisYear = new Date().getFullYear();
const YEARS = [thisYear - 1, thisYear, thisYear + 1];

const COPY = {
    organisation: {
        title: 'Public Holidays',
        subtitle:
            "Kenya's national holidays come from the platform calendar; switch one off if your organisation works that day, and add your own. Attendance does not mark anyone absent on a holiday, hours worked on it earn the holiday rate, and it comes off working capacity in project planning.",
        entity: 'Public Holiday',
        empty: 'No public holidays for this period yet.'
    },
    platform: {
        title: 'Platform Holidays',
        subtitle:
            "The national calendar every organisation inherits. A change here reaches every organisation at once; an organisation can only switch a holiday off for itself. Kenya's gazetted holidays are added each year on their own, and a holiday gazetted at short notice is added here.",
        entity: 'Platform Holiday',
        empty: 'No platform holidays for this period yet.'
    }
};

const ORGANISATION_HOOKS = { useList: usePublicHolidays, useSave: useSavePublicHoliday, useRemove: useDeletePublicHoliday };
const PLATFORM_HOOKS = { useList: usePlatformHolidays, useSave: useSavePlatformHoliday, useRemove: useDeletePlatformHoliday };

/**
 * The public holiday list. For an organisation: its own holidays plus the platform's national
 * calendar, which it can switch off for itself. With platform set (platform owner only): the
 * platform calendar itself, edited in place (the API's scope=platform).
 */
export function PublicHolidaysManager({ platform = false }: { platform?: boolean }) {
    const [year, setYear] = useState(String(thisYear));
    const [page, setPage] = useState(1);
    // platform is fixed for a page, so the same hooks run on every render.
    const hooks = platform ? PLATFORM_HOOKS : ORGANISATION_HOOKS;
    // scope is in the params so the two lists are cached apart.
    const { data, isLoading, error, refetch } = hooks.useList({ page, page_size: PAGE_SIZE, ...(year ? { year } : {}), ...(platform ? { scope: 'platform' } : {}) });
    const save = hooks.useSave();
    const del = hooks.useRemove();
    const setActive = useSetHolidayActive();
    const [asking, setAsking] = useState<PublicHoliday | null>(null);
    const switchOff = (everyYear: boolean) => {
        if (asking) setActive.mutate({ id: asking.id, active: false, everyYear });
        setAsking(null);
    };
    const { results: rows, count } = normalizeList<PublicHoliday>(data);
    const copy = platform ? COPY.platform : COPY.organisation;

    const columns: Column<PublicHoliday>[] = [
        {
            header: 'Name',
            cell: (h) => (
                <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{h.name}</span>
                    {platform ? null : <InheritedBadge inherited={h.inherited} />}
                </div>
            )
        },
        { header: 'Date', cell: (h) => formatDate(h.date) },
        { header: 'Applies to', cell: (h) => (h.is_national ? 'Everyone (national)' : `${h.county || '—'} county`) }
    ];
    if (!platform) {
        columns.push({
            // A platform holiday can be switched off for this organisation and back on; an own
            // holiday is edited or deleted instead.
            header: 'Observed',
            cell: (h) =>
                h.inherited ? (
                    <PermissionGate permission="hrm.leave.manage" fallback={h.active === false ? (h.off_every_year ? 'Off every year' : 'Switched off') : 'Yes'}>
                        <div className="flex items-center gap-2">
                            <Switch
                                id={`holiday-${h.id}`}
                                checked={h.active !== false}
                                disabled={setActive.isPending}
                                onChange={(next) => {
                                    // A holiday with a yearly rule asks whether it is off for this
                                    // date or every year; one added by hand is off for its date.
                                    if (!next && h.key) setAsking(h);
                                    else setActive.mutate({ id: h.id, active: next });
                                }}
                            />
                            {h.off_every_year ? <span className="text-xs text-muted-foreground">Every year</span> : null}
                        </div>
                    </PermissionGate>
                ) : (
                    'Yes'
                )
        });
    }

    return (
        <div className="space-y-4 p-4 sm:p-6">
            <PageHeader
                title={copy.title}
                subtitle={copy.subtitle}
                actions={
                    <Select
                        aria-label="Year"
                        value={year}
                        onChange={(e) => {
                            setYear(e.target.value);
                            setPage(1);
                        }}
                    >
                        <option value="">All years</option>
                        {YEARS.map((y) => (
                            <option key={y} value={String(y)}>
                                {y}
                            </option>
                        ))}
                    </Select>
                }
            />
            <CrudManager
                rows={rows}
                columns={columns}
                fields={fields}
                isLoading={isLoading}
                error={error}
                onRetry={refetch}
                entityLabel={copy.entity}
                perms={{ add: 'add_publicholiday', change: 'change_publicholiday', delete: 'delete_publicholiday' }}
                emptyDescription={copy.empty}
                canEdit={(h) => platform || !h.inherited}
                canDelete={(h) => platform || !h.inherited}
                toForm={(h) => ({
                    name: h?.name ?? '',
                    date: dateOnly(h?.date),
                    is_national: h ? Boolean(h.is_national) : true,
                    county: h?.county ?? ''
                })}
                onSave={({ id, data }, done) => {
                    const national = Boolean(data.is_national);
                    save.mutate(
                        {
                            id,
                            data: {
                                name: String(data.name ?? '').trim(),
                                date: String(data.date ?? ''),
                                is_national: national,
                                county: national ? '' : String(data.county ?? '').trim()
                            }
                        },
                        { onSuccess: done }
                    );
                }}
                onDelete={(id, done) => del.mutate(id, { onSuccess: done })}
                saving={save.isPending}
                deleting={del.isPending}
                pagination={{ page, pageSize: PAGE_SIZE, total: count, onPageChange: setPage }}
            />
            <Dialog
                open={asking !== null}
                onClose={() => setAsking(null)}
                title={asking ? `Switch off ${asking.name.replace(/\s*\(observed\)$/i, '')}` : ''}
                description="Your organisation works on this holiday. Switch it off for this date only, or for every year, including years added later. Switching any of its dates on again turns it back on."
                footer={
                    <div className="flex flex-wrap justify-end gap-2">
                        <Button variant="ghost" onClick={() => setAsking(null)}>
                            Cancel
                        </Button>
                        <Button variant="outline" onClick={() => switchOff(false)}>
                            {asking ? `${formatDate(asking.date)} only` : 'This date only'}
                        </Button>
                        <Button onClick={() => switchOff(true)}>Every year</Button>
                    </div>
                }
            >
                {null}
            </Dialog>
        </div>
    );
}
