'use client';

import { useState } from 'react';

import { PersonPicker } from '@/components/hrm/person-picker';
import { Button, Card } from '@/components/ui/base';
import { Field, Input, Textarea } from '@/components/ui/form';
import { useExitStep } from '@/hooks/use-exits';
import { type ExitDetail } from '@/lib/api/exits';

/** The exit interview: the company's questions, plus any older question that already has an answer. */
export function InterviewTab({ exit, canManage }: { exit: ExitDetail; canManage: boolean }) {
    const step = useExitStep(exit.id);
    const saved = exit.interview;
    const [heldOn, setHeldOn] = useState(saved?.held_on ?? '');
    const [by, setBy] = useState({ id: saved?.held_by ?? '', name: exit.interviewer ?? '' });
    const [note, setNote] = useState(saved?.note ?? '');
    const [answers, setAnswers] = useState<Record<string, string>>(() => Object.fromEntries((saved?.answers ?? []).map((a) => [a.question, a.answer])));
    const questions = [...new Set([...(exit.questions ?? []), ...(saved?.answers ?? []).map((a) => a.question)])];
    const editable = canManage && (exit.status === 'open' || exit.status === 'closed');

    const save = () =>
        step.mutate({
            do: 'interview',
            interview: {
                held_on: heldOn || undefined,
                held_by: by.id || undefined,
                note: note.trim() || undefined,
                answers: questions.filter((q) => answers[q]?.trim()).map((question) => ({ question, answer: answers[question].trim() }))
            }
        });

    return (
        <Card>
            <div className="border-b border-border p-4">
                <h3 className="text-sm font-bold text-foreground">Exit interview</h3>
                <p className="text-xs text-muted-foreground">Only people who may see exits can read this. Leave a question empty when it was not asked.</p>
            </div>
            <div className="space-y-4 p-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Held on" htmlFor="held-on">
                        <Input id="held-on" type="date" value={heldOn} disabled={!editable} onChange={(e) => setHeldOn(e.target.value)} />
                    </Field>
                    <Field label="Held by" htmlFor="held-by">
                        <PersonPicker id="held-by" clearable disabled={!editable} value={by.id} valueLabel={by.name} onChange={(id, name) => setBy({ id, name })} />
                    </Field>
                </div>
                {questions.map((q, i) => (
                    <Field key={q} label={q} htmlFor={`answer-${i}`}>
                        <Textarea id={`answer-${i}`} value={answers[q] ?? ''} disabled={!editable} onChange={(e) => setAnswers((a) => ({ ...a, [q]: e.target.value }))} />
                    </Field>
                ))}
                <Field label="Anything else" htmlFor="interview-note">
                    <Textarea id="interview-note" value={note} disabled={!editable} onChange={(e) => setNote(e.target.value)} />
                </Field>
                {editable && (
                    <Button size="sm" onClick={save} disabled={step.isPending}>
                        {step.isPending ? 'Saving' : 'Save interview'}
                    </Button>
                )}
            </div>
        </Card>
    );
}
