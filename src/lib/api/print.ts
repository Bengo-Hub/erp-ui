import { apiClient } from '@/lib/api/client';
import { type PrintFormat, type PrintSheet } from '@/lib/print-sheet';

/** The file of a print-out, with the company's letterhead. */
export function printSheet(sheet: PrintSheet, format: PrintFormat): Promise<{ blob: Blob; fileName: string }> {
    return apiClient.postBlob(`/documents/sheet?format=${format}`, `print-out.${format}`, sheet);
}
