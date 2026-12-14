"use client";

import { SavedSignatureField } from "@bengo-hub/shared-ui-lib/signature";
import { toast } from "sonner";

import { Card } from "@/components/ui/base";
import { useSignatureApi } from "@/hooks/use-signature-api";

/**
 * The signed-in user's saved signature, managed on their Codevertex account (auth-api). The same
 * signature is used on ERP approvals and in every other Codevertex app.
 */
export function MySignatureCard() {
  const api = useSignatureApi();
  if (!api.userKey) return null;
  return (
    <Card className="p-4">
      <h3 className="text-sm font-bold text-foreground">My signature</h3>
      <p className="mt-0.5 mb-3 text-xs text-muted-foreground">
        Attached when you approve payroll, leave, vouchers and other requests. It is kept on your Codevertex account, so
        every Codevertex app uses the same one.
      </p>
      <SavedSignatureField
        {...api}
        mode="manage"
        label="Signature"
        onSaved={() => toast.success("Signature saved")}
        onDeleted={() => toast.success("Signature deleted")}
        onError={(message) => toast.error(message)}
      />
    </Card>
  );
}
