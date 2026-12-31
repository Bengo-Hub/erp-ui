/** The first lines of a payment file, as the bank gets them. */
export function BankFileLines({ rows, head }: { rows: string[][]; head: number }) {
    return (
        <div className="overflow-x-auto rounded-lg border border-border bg-muted/30" tabIndex={0} role="region" aria-label="First lines of the file">
            <table className="w-full whitespace-nowrap font-mono text-xs">
                <tbody>
                    {rows.map((row, i) => (
                        <tr key={i} className={i < head ? 'border-b border-border bg-muted font-semibold' : 'border-b border-border last:border-0'}>
                            {row.map((cell, j) => (
                                <td key={j} className="border-r border-border px-2 py-1.5 last:border-0">
                                    {cell || <span className="text-muted-foreground/40">·</span>}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
