'use client';

import { BankFileButton } from '@/components/payroll/bank-file-button';

import { PayRecordManager } from '../_pay-record-manager';

export default function AdvancesPage() {
    return <PayRecordManager kind="advances" actions={<BankFileButton source="advances" size="sm" />} />;
}
