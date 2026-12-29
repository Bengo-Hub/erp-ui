'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { PersonPicker } from '@/components/hrm/person-picker';
import { Button } from '@/components/ui/base';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/form';
import { useRaiseGrievance } from '@/hooks/use-grievances';
import { useInheritedValue } from '@/hooks/use-inherited-setting';
import { INHERITED_PATHS, type GrievanceSettings } from '@/lib/api/inherited';

export function RaiseGrievanceDialog({ onClose }: { onClose: () => void }) {
    const settings = useInheritedValue<GrievanceSettings>(INHERITED_PATHS.grievances).data?.value;
    const raise = useRaiseGrievance();
    const [form, setForm] = useState({ category: '', subject: '', details: '', anonymous: false });
    const [about, setAbout] = useState({ id: '', name: '' });
    const [reference, setReference] = useState('');
    const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
    const ready = form.category && form.subject.trim() && form.details.trim();

    const send = () =>
        raise.mutate(
            { ...form, subject: form.subject.trim(), details: form.details.trim(), about_employee_id: about.id || undefined },
            {
                onSuccess: (r) => {
                    // An anonymous one cannot be looked up afterwards, so its reference stays on screen.
                    if (r.anonymous) return setReference(r.reference);
                    toast.success(`Sent to HR as ${r.reference}`);
                    onClose();
                }
            }
        );

    if (reference) {
        return (
            <Dialog open onClose={onClose} title="Sent without your name" footer={<Button size="sm" onClick={onClose}>Done</Button>}>
                <p className="text-sm">
                    HR received it as <strong>{reference}</strong>. Write the reference down if you want to ask about it: nothing links it to you, so it is not in your list and HR cannot reply.
                </p>
            </Dialog>
        );
    }

    return (
        <Dialog
            open
            onClose={onClose}
            title="Raise a grievance"
            description={settings ? `HR answers within ${settings.answer_days} days. A person you name cannot see it, whatever their role.` : undefined}
            maxWidth="max-w-xl"
            footer={
                <>
                    <Button variant="outline" size="sm" onClick={onClose} disabled={raise.isPending}>
                        Back
                    </Button>
                    <Button size="sm" onClick={send} disabled={!ready || raise.isPending}>
                        {raise.isPending ? 'Sending' : 'Send to HR'}
                    </Button>
                </>
            }
        >
            <div className="space-y-4">
                <Field label="What is it about" htmlFor="g-category" required>
                    <Select id="g-category" value={form.category} onChange={(e) => set({ category: e.target.value })}>
                        <option value="">Choose</option>
                        {settings?.categories.map((c) => (
                            <option key={c} value={c}>
                                {c}
                            </option>
                        ))}
                    </Select>
                </Field>
                <Field label="Subject" htmlFor="g-subject" required>
                    <Input id="g-subject" maxLength={200} value={form.subject} onChange={(e) => set({ subject: e.target.value })} />
                </Field>
                <Field label="What happened" htmlFor="g-details" required help="Say when and where, and what you would like to change.">
                    <Textarea id="g-details" rows={6} value={form.details} onChange={(e) => set({ details: e.target.value })} />
                </Field>
                <Field label="Does it concern somebody" htmlFor="g-about" help="Leave empty when it is about the company.">
                    <PersonPicker id="g-about" clearable value={about.id} valueLabel={about.name} onChange={(id, name) => setAbout({ id, name })} />
                </Field>
                <label className="flex items-start gap-3 text-sm" htmlFor="g-anonymous">
                    <Switch id="g-anonymous" checked={form.anonymous} onChange={(anonymous) => set({ anonymous })} />
                    <span>
                        Send without my name
                        <span className="block text-xs text-muted-foreground">HR does not learn who wrote it, and so cannot ask back or send you the answer.</span>
                    </span>
                </label>
            </div>
        </Dialog>
    );
}
