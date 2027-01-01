/** Settings a company inherits from the platform until it changes them: the parts that need no screen. */

import type { InheritedRecord } from './api/doc-templates';

/** The fields of a record that `keep` says yes to. */
export const pickFields = <T extends object>(value: Partial<T>, keep: (key: keyof T) => boolean) => Object.fromEntries(Object.entries(value).filter(([key]) => keep(key as keyof T))) as Partial<T>;

/** What differs from the saved values. Only this is sent, so the other fields keep following the platform. */
export const changedFields = <T extends object>(saved: T, draft: T): Partial<T> => pickFields<T>(draft, (key) => JSON.stringify(draft[key]) !== JSON.stringify(saved[key]));

/** The values the company set itself, without the one field that goes back to the platform's. */
export const ownFieldsBut = <T extends object>(record: Pick<InheritedRecord<T>, 'value' | 'sources'>, field: keyof T): Partial<T> =>
    pickFields<T>(record.value, (key) => key !== field && record.sources[key as string] === 'tenant');
