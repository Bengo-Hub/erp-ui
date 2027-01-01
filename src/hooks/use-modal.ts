'use client';

import { useEffect, useEffectEvent, type RefObject } from 'react';

const FOCUSABLE = 'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** The open dialogs. Only the last one answers to the keyboard, and the page scrolls again once all are closed. */
const stack: object[] = [];

/**
 * What every modal dialog needs from the keyboard (WAI-ARIA dialog pattern): the focus moves in and
 * stays in, Escape closes, and the focus goes back to where it was. `panel` is the dialog element.
 */
export function useModal(open: boolean, panel: RefObject<HTMLElement | null>, onClose: () => void) {
    const close = useEffectEvent(onClose);

    useEffect(() => {
        const element = panel.current;
        if (!open || !element) return;
        const me = {};
        const before = document.activeElement as HTMLElement | null;
        stack.push(me);
        document.body.style.overflow = 'hidden';
        // A field with autoFocus already has the focus.
        if (!element.contains(before)) (element.querySelector<HTMLElement>(FOCUSABLE) ?? element).focus();

        const onKey = (e: KeyboardEvent) => {
            if (stack.at(-1) !== me) return;
            if (e.key === 'Escape') close();
            if (e.key !== 'Tab') return;
            const fields = [...element.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.offsetParent !== null);
            const [from, to] = e.shiftKey ? [fields[0], fields.at(-1)] : [fields.at(-1), fields[0]];
            if (!to || (document.activeElement !== from && document.activeElement !== element)) return;
            e.preventDefault();
            to.focus();
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            stack.splice(stack.indexOf(me), 1);
            if (!stack.length) document.body.style.overflow = '';
            before?.focus?.();
        };
    }, [open, panel]);
}
