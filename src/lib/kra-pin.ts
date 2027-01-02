/** The KRA PIN of a company: "P", nine digits and a letter. A sole trader uses their own, which starts with "A". */
export const KRA_PIN = /^[AP]\d{9}[A-Z]$/;

/** What somebody types, the way KRA writes it. */
export const tidyPin = (text: string) => text.replace(/\s+/g, '').toUpperCase();

/** What is wrong with the PIN of a company, or nothing. */
export function companyPinProblem(pin: string | undefined): 'missing' | 'wrong' | null {
    const tidy = tidyPin(pin ?? '');
    if (!tidy) return 'missing';
    return KRA_PIN.test(tidy) ? null : 'wrong';
}
