/** How the numbers of one kind look and when they start again at one (erp-api docs/sequence). */
export interface NumberFormat {
    prefix: string;
    separator: string;
    date_format: string;
    padding: number;
    reset_freq: string;
}

/** What each number is called on screen. */
export const NUMBER_KINDS: Record<string, string> = {
    employee_number: 'Staff number',
    payslip: 'Payslip',
    payroll_report: 'Payroll report',
    payment_voucher: 'Payment voucher',
    grievance: 'Grievance'
};

/** How fine a date or a restart is: 1 a year, 2 a month, 3 a day. */
export const DATE_FORMATS = [
    { value: '', label: 'No date', fine: 0 },
    { value: 'YYYY', label: 'Year', fine: 1 },
    { value: 'MMYY', label: 'Month and year', fine: 2 },
    { value: 'YYMMDD', label: 'Year, month, day (short)', fine: 3 },
    { value: 'YYYYMMDD', label: 'Year, month, day', fine: 3 },
    { value: 'DDMMYY', label: 'Day, month, year', fine: 3 }
] as const;

export const RESTARTS = [
    { value: 'never', label: 'Never', fine: 0 },
    { value: 'yearly', label: 'Every year', fine: 1 },
    { value: 'monthly', label: 'Every month', fine: 2 },
    { value: 'daily', label: 'Every day', fine: 3 }
] as const;

/** The restarts a date allows. Starting again more often than the date changes gives a number twice. */
export function restartsFor(dateFormat: string) {
    const fine = DATE_FORMATS.find((d) => d.value === dateFormat)?.fine ?? 0;
    return RESTARTS.filter((r) => r.fine <= fine);
}

/** One number in this format. The day is YYYY-MM-DD. */
export function sampleNumber(f: NumberFormat, value: number, day: string): string {
    const [year, month, date] = day.split('-');
    const short = year.slice(2);
    const dates: Record<string, string> = { YYYY: year, MMYY: month + short, YYMMDD: short + month + date, YYYYMMDD: year + month + date, DDMMYY: date + month + short };
    return [f.prefix.trim(), dates[f.date_format] ?? '', String(value).padStart(f.padding, '0')].filter(Boolean).join(f.separator);
}
