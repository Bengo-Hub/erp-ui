'use client';

import { useState } from 'react';

import { PersonPicker } from '@/components/hrm/person-picker';
import { Button } from '@/components/ui/base';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { useExitStep } from '@/hooks/use-exits';
import { EXIT_KINDS, type ExitDetail, type ExitKind } from '@/lib/api/exits';

/**
 * Starts an exit, or corrects the dates and reason of an open one. The person stays on staff until
 * the last working day has passed; erp-api then marks them as left by itself.
 */
export function ExitDialog({
    exit,
    person,
    onClose,
    onDone
}: {
    /** The exit to correct; leave out to start one. */
    exit?: ExitDetail;
    /** The person leaving, when the page already knows. */
    person?: { id: string; name: string };
    onClose: () => void;
    onDone?: (exit: ExitDetail) => void;
}) {
    const step = useExitStep(exit?.id);
    const [employee, setEmployee] = useState(exit ? { id: exit.employee.id, name: exit.employee.name } : (person ?? { id: '', name: '' }));
    const [kind, setKind] = useState<ExitKind>(exit?.kind ?? 'resignation');
    const [noticeDate, setNoticeDate] = useState(exit?.notice_date ?? '');
    const [lastDay, setLastDay] = useState(exit?.last_working_day ?? '');
    const [reason, setReason] = useState(exit?.reason ?? '');
    const fixed = !!exit || !!person;

    const submit = () => {
        const input = { kind, notice_date: noticeDate, last_working_day: lastDay, reason: reason.trim() };
        step.mutate(exit ? { do: 'update', input } : { do: 'open', input: { ...input, employee_id: employee.id } }, {
            onSuccess: (saved) => {
                onDone?.(saved);
                onClose();
            }
        });
    };

    return (
        <Dialog
            open
            onClose={onClose}
            title={exit ? 'Change the exit' : fixed ? `${employee.name} is leaving` : 'Start an exit'}
            description={exit ? undefined : 'Sets up the clearance list and the final pay. They stay on staff until their last working day has passed.'}
            footer={
                <>
                    <Button variant="outline" size="sm" onClick={onClose} disabled={step.isPending}>
                        Back
                    </Button>
                    <Button size="sm" onClick={submit} disabled={!employee.id || !lastDay || step.isPending}>
                        {step.isPending ? 'Saving' : exit ? 'Save' : 'Start exit'}
                    </Button>
                </>
            }
        >
            <div className="space-y-4">
                {!fixed && (
                    <Field label="Who is leaving" htmlFor="exit-person" required>
                        <PersonPicker id="exit-person" value={employee.id} valueLabel={employee.name} onChange={(id, name) => setEmployee({ id, name })} />
                    </Field>
                )}
                <Field label="How the employment ends" htmlFor="exit-kind" required help="Decides which payments the law gives: notice, severance or service pay.">
                    <Select id="exit-kind" value={kind} onChange={(e) => setKind(e.target.value as ExitKind)}>
                        {EXIT_KINDS.map((k) => (
                            <option key={k.value} value={k.value}>
                                {k.label}
                            </option>
                        ))}
                    </Select>
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Notice given on" htmlFor="exit-notice" help="Leave empty when no notice was given.">
                        <Input id="exit-notice" type="date" value={noticeDate} max={lastDay || undefined} onChange={(e) => setNoticeDate(e.target.value)} />
                    </Field>
                    <Field label="Last working day" htmlFor="exit-last" required>
                        <Input id="exit-last" type="date" value={lastDay} min={noticeDate || undefined} onChange={(e) => setLastDay(e.target.value)} />
                    </Field>
                </div>
                <Field label="Reason" htmlFor="exit-reason" help="For HR's file. It is not printed on the certificate of service.">
                    <Textarea id="exit-reason" value={reason} maxLength={4000} onChange={(e) => setReason(e.target.value)} />
                </Field>
            </div>
        </Dialog>
    );
}
