"use client";

import {
  SavedSignatureField,
  useMySignature,
  type SignatureCaptureValue,
} from "@bengo-hub/shared-ui-lib/signature";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/base";
import { Dialog } from "@/components/ui/dialog";
import { useSignatureApi } from "@/hooks/use-signature-api";

interface ApproveSignatureDialogProps {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  loading?: boolean;
  onCancel: () => void;
  /** Runs after a newly drawn signature is saved to the user's account. */
  onConfirm: () => void;
}

/**
 * Approve confirmation that carries the approver's signature. The signature belongs to the
 * user's Codevertex account (auth-api) and erp-api reads it from there when it records the
 * approval, so a new signature is saved to the account before the approval is sent. A user with a
 * saved signature sees it with a note that it will be attached. Signing is never required: an
 * approval without a signature goes ahead and its documents show a blank signature line.
 */
export function ApproveSignatureDialog({
  open,
  title,
  description,
  confirmLabel = "Approve",
  loading = false,
  onCancel,
  onConfirm,
}: ApproveSignatureDialogProps) {
  const api = useSignatureApi();
  const signature = useMySignature({ ...api, withImage: false, enabled: open });
  const [value, setValue] = useState<SignatureCaptureValue | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Reset when the dialog closes, during render (React's pattern for state that follows a prop).
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (!open) {
      setValue(null);
      setError(null);
    }
  }

  const busy = loading || signature.isSaving;
  const unsavedDrawing = !!value?.dataUrl && !value.saveToProfile;

  async function confirm() {
    setError(null);
    if (value?.dataUrl && value.saveToProfile) {
      try {
        await signature.save(value.dataUrl);
      } catch {
        setError("Your signature could not be saved. Try again, or clear it to approve without a signature.");
        return;
      }
    }
    onConfirm();
  }

  return (
    <Dialog
      open={open}
      onClose={busy ? () => undefined : onCancel}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button size="sm" onClick={confirm} disabled={busy}>
            {signature.isSaving ? "Saving signature…" : loading ? "Approving…" : confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        {open && (
          <SavedSignatureField
            {...api}
            mode="capture"
            label="Your signature"
            disabled={busy}
            onChange={setValue}
            onError={setError}
          />
        )}
        {value?.useSaved && (
          <p className="text-xs text-muted-foreground">Your saved signature will be attached to this approval.</p>
        )}
        {signature.isReady && !signature.exists && !value?.dataUrl && (
          <p className="text-xs text-muted-foreground">
            Sign once and it is saved to your account, then attached to this and every later approval.
            You can also approve without signing.
          </p>
        )}
        {unsavedDrawing && (
          <p className="text-xs text-amber-700 dark:text-amber-400">
            Only a signature saved to your account can be attached. Keep &ldquo;Save to my account&rdquo; ticked to sign this approval.
          </p>
        )}
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
