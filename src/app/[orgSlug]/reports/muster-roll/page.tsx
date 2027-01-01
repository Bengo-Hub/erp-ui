'use client';

import { RunCoverageNotice } from '@/components/payroll/run-coverage';

import { ReportPage } from '../_report-page';

export default function MusterRollPage() {
    return <ReportPage reportKey="muster-roll" notice={({ year, month }) => year && month && <RunCoverageNotice month={`${year}-${month.padStart(2, '0')}`} />} />;
}
