/** What a formula is for: the "type:category" pair the payroll engine looks up, and its name for people. */
export const FORMULA_KINDS = [
    { value: 'income:primary', label: 'PAYE (primary employee)' },
    { value: 'income:secondary', label: 'PAYE (secondary employee)' },
    { value: 'deduction:social_security_fund', label: 'NSSF' },
    { value: 'deduction:shif', label: 'SHIF' },
    { value: 'deduction:nhif', label: 'NHIF (legacy)' },
    { value: 'deduction:housing_levy', label: 'Housing Levy' },
    { value: 'deduction:nita', label: 'NITA' }
];

/** Name of a formula's kind. */
export const formulaKind = (type?: string, category?: string) => FORMULA_KINDS.find((k) => k.value === `${type}:${category}`)?.label ?? [type, category].filter(Boolean).join(' / ');
