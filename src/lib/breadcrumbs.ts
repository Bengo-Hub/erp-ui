/** Parts of the page address that group pages but have no page of their own, so they are never a link. */
export const SECTIONS_WITHOUT_PAGE = new Set(['hrm/attendance', 'hrm/leave', 'hrm/performance', 'hrm/recruitment', 'hrm/training', 'payroll', 'settings/hrm']);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface Crumb {
    /** The path below the organisation, such as "hrm/employees". */
    path: string;
    label: string;
    /** False for the page itself and for a section without a page. */
    link: boolean;
}

/** The steps to a page, from its path below the organisation. */
export function crumbsOf(path: string): Crumb[] {
    const segments = path.split('/').filter(Boolean);
    return segments.map((segment, i) => {
        const upTo = segments.slice(0, i + 1).join('/');
        // A record id (uuid or number) is not a place name: show "Details" instead of the raw id.
        const isId = UUID.test(segment) || /^\d+$/.test(segment);
        return {
            path: upTo,
            label: isId ? 'Details' : segment.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
            link: i < segments.length - 1 && !SECTIONS_WITHOUT_PAGE.has(upTo)
        };
    });
}
