'use client';

import { ChevronDown, FileSpreadsheet, FileText, Loader2, Printer, Share2, Table2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import { AnchoredPopover } from '@bengo-hub/shared-ui-lib/data-table';

import { Button } from '@/components/ui/base';
import { printSheet } from '@/lib/api/print';
import { extractApiError } from '@/lib/api/error';
import { downloadBlob } from '@/lib/download';
import { type PrintFormat, type PrintSheet } from '@/lib/print-sheet';

const FILES: { format: PrintFormat; label: string; hint: string; icon: typeof FileText }[] = [
    { format: 'pdf', label: 'PDF', hint: 'To print or read', icon: FileText },
    { format: 'xlsx', label: 'Excel', hint: 'To work on', icon: FileSpreadsheet },
    { format: 'csv', label: 'CSV', hint: 'For other systems', icon: Table2 }
];

const canShare = (file: File) => typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [file] });

const itemClass = 'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none';

/**
 * Prints what a page shows: PDF, Excel or CSV with the company's letterhead, or the PDF straight into
 * WhatsApp, email and so on from the device's share sheet. `sheet` builds the print-out when somebody
 * asks for it, so it can load all pages of a list first.
 */
export function PrintMenu({ sheet, disabled, label = 'Print' }: { sheet: () => PrintSheet | Promise<PrintSheet>; disabled?: boolean; label?: string }) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const anchorRef = useRef<HTMLSpanElement | null>(null);

    const build = async (format: PrintFormat, deliver: (blob: Blob, fileName: string) => Promise<void> | void) => {
        setOpen(false);
        setBusy(true);
        try {
            const content = await sheet();
            if (!content.tables.some((t) => t.rows.length)) {
                toast.info('There is nothing to print here yet.');
                return;
            }
            const { blob, fileName } = await printSheet(content, format);
            await deliver(blob, fileName);
        } catch (err) {
            toast.error(extractApiError(err, 'The file could not be made. Try again.'));
        } finally {
            setBusy(false);
        }
    };

    const share = async (blob: Blob, fileName: string) => {
        const file = new File([blob], fileName, { type: blob.type || 'application/pdf' });
        if (!canShare(file)) {
            downloadBlob(blob, fileName);
            toast.info('This browser cannot share files, so the PDF was downloaded. Attach it to your message.');
            return;
        }
        const send = async () => {
            try {
                await navigator.share({ files: [file], title: fileName });
            } catch (err) {
                // Closing the share sheet is not an error.
                if ((err as DOMException)?.name === 'AbortError') return;
                // Making the file took longer than the browser lets a click count, so it needs a new one.
                if ((err as DOMException)?.name === 'NotAllowedError') {
                    toast('The PDF is ready.', { duration: 20000, action: { label: 'Share now', onClick: () => void send() } });
                    return;
                }
                downloadBlob(blob, fileName);
                toast.info('Sharing did not work, so the PDF was downloaded.');
            }
        };
        await send();
    };

    return (
        <span ref={anchorRef} className="inline-flex">
            <Button type="button" variant="outline" size="sm" disabled={disabled || busy} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
                {busy ? <Loader2 className="mr-2 size-4 animate-spin" aria-hidden /> : <Printer className="mr-2 size-4" aria-hidden />}
                {busy ? 'Preparing' : label}
                <ChevronDown className="ml-1.5 size-3.5 opacity-60" aria-hidden />
            </Button>
            <AnchoredPopover open={open} onClose={() => setOpen(false)} anchorRef={anchorRef} align="end" width={240}>
                <div role="menu" className="p-1.5">
                    {FILES.map((f) => (
                        <button key={f.format} type="button" role="menuitem" className={itemClass} onClick={() => void build(f.format, downloadBlob)}>
                            <f.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                            <span className="flex-1 font-medium">{f.label}</span>
                            <span className="text-xs text-muted-foreground">{f.hint}</span>
                        </button>
                    ))}
                    <div className="my-1 border-t border-border" />
                    <button type="button" role="menuitem" className={itemClass} onClick={() => void build('pdf', share)}>
                        <Share2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        <span className="flex-1 font-medium">Share</span>
                        <span className="text-xs text-muted-foreground">WhatsApp, email</span>
                    </button>
                </div>
            </AnchoredPopover>
        </span>
    );
}
