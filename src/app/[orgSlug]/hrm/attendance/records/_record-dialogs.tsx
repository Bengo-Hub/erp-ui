"use client";

import { useState } from "react";

import { Button } from "@/components/ui/base";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { useAnswerFlag, useCheckOut } from "@/hooks/use-attendance";
import { type AttendanceRecord } from "@/lib/api/attendance";
import { type ReviewNote } from "@/lib/attendance-review";
import { formatDate, formatTime } from "@/lib/format";

const who = (r: AttendanceRecord) => r.employee_name || "this person";

/** Checks somebody out by hand. For a day that is over the time has to be given. */
export function CheckOutDialog({ record, onClose }: { record: AttendanceRecord; onClose: () => void }) {
  const checkOut = useCheckOut();
  const [time, setTime] = useState("");
  const forgotten = !!record.review?.includes("no_clock_out");
  return (
    <Dialog
      open
      onClose={onClose}
      title={`When did ${who(record)} leave?`}
      description={`${formatDate(record.date)}, clocked in at ${formatTime(record.check_in)}.`}
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={checkOut.isPending}>
            Cancel
          </Button>
          <Button size="sm" disabled={(forgotten && !time) || checkOut.isPending} onClick={() => checkOut.mutate({ id: record.id, time }, { onSuccess: onClose })}>
            {checkOut.isPending ? "Checking out…" : "Check Out"}
          </Button>
        </>
      }
    >
      <Field label="Time" htmlFor="check-out-time" required={forgotten} help={forgotten ? "A time before the clock-in counts for the next morning." : "Leave it empty to check out now."}>
        <Input id="check-out-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      </Field>
    </Dialog>
  );
}

/** A manager's answer to a clock-in away from work. The day is paid unless the answer is no. */
export function AnswerFlagDialog({ record, reasons, onClose }: { record: AttendanceRecord; reasons: ReviewNote[]; onClose: () => void }) {
  const answer = useAnswerFlag();
  const [note, setNote] = useState("");
  const save = (at_work: boolean) => answer.mutate({ id: record.id, at_work, note: note.trim() || undefined }, { onSuccess: onClose });
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Was ${who(record)} at work on ${formatDate(record.date)}?`}
      description={reasons.map((r) => r.detail).join(" ")}
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={answer.isPending}>
            Cancel
          </Button>
          <Button variant="destructive" size="sm" onClick={() => save(false)} disabled={answer.isPending}>
            Not at work
          </Button>
          <Button size="sm" onClick={() => save(true)} disabled={answer.isPending}>
            At work
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          At work keeps the day as it is. Not at work takes the clock-in back: the day counts as absent, and the person gets a message and can ask for a correction.
        </p>
        <Field label="Note" htmlFor="flag-note" help="The person reads it in the message when the answer is no.">
          <Input id="flag-note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  );
}
