/** A column that stays in view while the others scroll sideways. */
export interface Pin {
    side: 'left' | 'right';
    /** In rem. The offset of the next pinned column depends on it, so the column never gets narrower. */
    width: number;
}

export interface PinnedCell {
    className: string;
    style: { left?: string; right?: string; width: string; minWidth: string };
}

/**
 * Where each pinned column stands; `undefined` for the ones that scroll. Give the pins in column order,
 * the left ones first and the right ones last. A phone has room for one: only the first stays there.
 */
export function pinnedCells(pins: (Pin | undefined)[]): (PinnedCell | undefined)[] {
    const at = (side: Pin['side']) => pins.flatMap((p, i) => (p?.side === side ? [i] : []));
    const left = at('left');
    const right = at('right');
    const widths = (columns: number[]) => columns.reduce((all, i) => all + (pins[i]?.width ?? 0), 0);
    return pins.map((pin, i) => {
        if (!pin) return undefined;
        const first = i === left[0];
        // A line marks where the scrolling part begins and ends.
        const edge = i === left[left.length - 1] ? 'md:shadow-[inset_-1px_0_0_hsl(var(--border))]' : i === right[0] ? 'md:shadow-[inset_1px_0_0_hsl(var(--border))]' : '';
        const offset = pin.side === 'left' ? { left: `${widths(left.filter((c) => c < i))}rem` } : { right: `${widths(right.filter((c) => c > i))}rem` };
        return {
            className: [first ? 'sticky' : 'md:sticky', 'z-10 bg-card [overflow-wrap:anywhere]', edge].filter(Boolean).join(' '),
            style: { ...offset, width: `${pin.width}rem`, minWidth: `${pin.width}rem` }
        };
    });
}
