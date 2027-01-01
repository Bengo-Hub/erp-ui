import { Banknote, Briefcase, Building2, CalendarClock, ClipboardCheck, ClipboardList, Clock, DoorOpen, Fingerprint, FileBarChart, FileText, GraduationCap, LayoutDashboard, MessageSquareWarning, Receipt, Settings, Star, UserCog, Users, type LucideIcon } from 'lucide-react';

import { EXTERNAL_SERVICES } from '@/config/external-services';

export interface MenuLink {
    label: string;
    /** Path relative to /{orgSlug} (leading slash). */
    to: string;
    icon?: LucideIcon;
    /** Any of these permissions grants visibility. Omit = always visible. */
    permissions?: string[];
    /**
     * Subscription feature code that unlocks this item (e.g. "payroll"). Show-don't-hide:
     * the item stays visible; when the tenant's plan lacks the feature it renders inside
     * <FeatureLock mode="badge"> — a locked chip whose click opens the UpgradeDialog.
     */
    feature?: string;
    /**
     * A page in another app, opened in a new tab ("{org}" becomes the current organisation); `to` is
     * then only a key. For a specific page: whole apps live in the apps drawer, not the sidebar.
     */
    externalUrl?: string;
    /** Auth-api permission resource prefixes (e.g. "treasury"): the user needs any permission under one. */
    resourcePrefixes?: string[];
}

export interface MenuGroup {
    label: string;
    icon: LucideIcon;
    children: MenuLink[];
    /** Subscription feature code that unlocks this whole group (see MenuLink.feature). */
    feature?: string;
}

export interface MenuSection {
    label: string;
    items: (MenuLink | MenuGroup)[];
}

export function isMenuGroup(item: MenuLink | MenuGroup): item is MenuGroup {
    return 'children' in item;
}

/** HR + internal-operations IA, ported (data-driven) from the Vue AppMenu. */
export const APP_MENU: MenuSection[] = [
    {
        label: 'Home',
        items: [
            { label: 'Dashboard', to: '', icon: LayoutDashboard },
            { label: 'My Dashboard', to: '/ess', icon: Users },
            // Anybody can be named as an approver, so no permission: the API answers with what is theirs.
            { label: 'Approvals', to: '/approvals', icon: ClipboardCheck },
            // Everybody's own records: no permission needed, the API answers only with theirs.
            { label: 'My Payslips', to: '/ess/payslips', icon: Receipt, feature: 'payroll' },
            { label: 'My P9', to: '/ess/p9', icon: FileText, feature: 'payroll' },
            { label: 'My Grievances', to: '/ess/grievances', icon: MessageSquareWarning },
            { label: 'Leaving & Handover', to: '/ess/exit', icon: DoorOpen }
        ]
    },
    {
        label: 'HRM',
        items: [
            { label: 'Overview', to: '/hrm', icon: LayoutDashboard, permissions: ['hrm.employee.view'] },
            {
                label: 'Employees',
                icon: Users,
                children: [
                    { label: 'Manage Employees', to: '/hrm/employees', permissions: ['hrm.employee.view'] },
                    { label: 'Contracts', to: '/hrm/contracts', permissions: ['hrm.employee.view'] },
                    { label: 'Org Chart', to: '/hrm/org-chart', permissions: ['hrm.employee.view'] },
                    { label: 'Staffing Plan', to: '/hrm/headcount', permissions: ['hrm.headcount.view'] },
                    { label: 'Succession', to: '/hrm/succession', permissions: ['hrm.succession.view'] },
                    { label: 'Grievances', to: '/hrm/grievances', permissions: ['hrm.grievance.view'] },
                    { label: 'Exits', to: '/hrm/exits', permissions: ['hrm.exit.view'] }
                ]
            },
            {
                label: 'Payroll',
                icon: Banknote,
                // ERP tier 3 feature per the use-case PowerSuite matrix (tier 2 = hr/leave/attendance only).
                feature: 'payroll',
                children: [
                    { label: 'Process Payroll', to: '/payroll/process', permissions: ['hrm.payroll.process', 'hrm.payroll.manage'] },
                    { label: 'Payslips', to: '/payroll/payslips', permissions: ['hrm.payroll.view'] },
                    { label: 'Email Pay Slips', to: '/payroll/email-payslips', permissions: ['hrm.payroll.view'] },
                    { label: 'P9 Cards', to: '/payroll/p9', permissions: ['hrm.payroll.view'] },
                    { label: 'Bank Payment Files', to: '/payroll/bank-files', permissions: ['hrm.payroll.manage'] },
                    { label: 'Casual Employees', to: '/payroll/casual-labor', permissions: ['hrm.payroll.view'] },
                    { label: 'Consultants', to: '/payroll/consultants', permissions: ['hrm.payroll.view'] },
                    { label: 'Piece Output', to: '/payroll/piece-output', permissions: ['hrm.payroll.view', 'hrm.payroll.manage'] },
                    { label: 'Advances', to: '/payroll/advances', permissions: ['hrm.payroll.view'] },
                    { label: 'Employee Loans', to: '/payroll/loans', permissions: ['hrm.payroll.view'] },
                    { label: 'Attendance Deductions', to: '/payroll/attendance-deductions', permissions: ['hrm.payroll.view'] },
                    { label: 'Claims', to: '/payroll/claims', permissions: ['hrm.payroll.view'] },
                    { label: 'Labour Cost by Project', to: '/payroll/labour-cost', permissions: ['hrm.payroll.view'] },
                    { label: 'Project Allocations', to: '/payroll/project-allocations', permissions: ['hrm.payroll.view'] },
                    { label: 'Losses & Damages', to: '/payroll/losses-damages', permissions: ['hrm.payroll.view'] },
                    { label: 'Staff Purchases', to: '/payroll/staff-purchases', permissions: ['hrm.payroll.view'] },
                    { label: 'Formulas', to: '/settings/payroll/formulas', permissions: ['hrm.payroll.manage'] },
                    // Budgets live in Treasury.
                    { label: 'Budgets', to: 'treasury-budgets', externalUrl: `${EXTERNAL_SERVICES.finance}/{org}/budgets`, resourcePrefixes: ['treasury'] }
                ]
            },
            {
                label: 'Leave',
                icon: CalendarClock,
                children: [
                    { label: 'Requests', to: '/hrm/leave/requests', permissions: ['hrm.leave.view'] },
                    { label: 'Balances', to: '/hrm/leave/balances', permissions: ['hrm.leave.view'] },
                    { label: 'Entitlement', to: '/hrm/leave/entitlement', permissions: ['hrm.leave.view'] },
                    { label: 'Types', to: '/hrm/leave/types', permissions: ['hrm.leave.manage'] },
                    { label: 'Public Holidays', to: '/hrm/leave/holidays', permissions: ['hrm.leave.view'] },
                    { label: 'Logs', to: '/hrm/leave/logs', permissions: ['hrm.leave.view'] }
                ]
            },
            {
                label: 'Attendance',
                icon: ClipboardList,
                // Granted from ERP tier 2 per the use-case PowerSuite matrix.
                feature: 'attendance',
                children: [
                    { label: 'Shift Planner', to: '/hrm/attendance/shift-planner', permissions: ['hrm.attendance.manage'] },
                    { label: 'Records', to: '/hrm/attendance/records', permissions: ['hrm.attendance.view'] },
                    { label: 'Month Sheet', to: '/hrm/attendance/register', permissions: ['hrm.attendance.view'] },
                    { label: 'Corrections', to: '/hrm/attendance/regularisations', permissions: ['hrm.attendance.view'] },
                    { label: 'Overtime Requests', to: '/hrm/attendance/overtime-requests', permissions: ['hrm.attendance.view'] },
                    { label: 'Timesheets', to: '/hrm/attendance/timesheets', permissions: ['hrm.attendance.view'] },
                    { label: 'Work Shifts', to: '/hrm/attendance/work-shifts', permissions: ['hrm.attendance.manage'] },
                    { label: 'Rosters', to: '/hrm/attendance/rosters', permissions: ['hrm.attendance.manage'] },
                    { label: 'Overrides', to: '/hrm/attendance/overrides', permissions: ['hrm.attendance.manage'] },
                    { label: 'Off Days', to: '/hrm/attendance/off-days', permissions: ['hrm.attendance.manage'] },
                    { label: 'Work Sites', to: '/hrm/attendance/work-sites', permissions: ['hrm.attendance.manage'] },
                    { label: 'Attendance Rules', to: '/hrm/attendance/rules', permissions: ['hrm.attendance.manage'] },
                    { label: 'Attendance Settings', to: '/hrm/attendance/settings', permissions: ['hrm.attendance.manage'] }
                ]
            },
            {
                label: 'Devices & Access',
                icon: Fingerprint,
                feature: 'attendance',
                children: [
                    { label: 'Clock-in Stations', to: '/hrm/attendance/stations', permissions: ['hrm.attendance.manage'] },
                    { label: 'Devices', to: '/hrm/attendance/devices', permissions: ['hrm.attendance.manage'] },
                    { label: 'Punches', to: '/hrm/attendance/punches', permissions: ['hrm.attendance.manage'] },
                    { label: 'Access Log', to: '/hrm/attendance/access-log', permissions: ['hrm.attendance.manage'] }
                ]
            },
            {
                label: 'Appraisals',
                icon: Star,
                // ERP tier 3 feature per the use-case PowerSuite matrix.
                feature: 'appraisals',
                children: [
                    { label: 'Appraisals', to: '/hrm/appraisals', permissions: ['hrm.appraisal.view'] },
                    { label: 'Cycles', to: '/hrm/appraisals/cycles', permissions: ['hrm.appraisal.manage'] },
                    { label: 'Templates', to: '/hrm/appraisals/templates', permissions: ['hrm.appraisal.manage'] },
                    { label: 'Questions', to: '/hrm/appraisals/questions', permissions: ['hrm.appraisal.manage'] },
                    { label: 'Goals', to: '/hrm/appraisals/goals', permissions: ['hrm.performance.view'] },
                    { label: 'Reviews', to: '/hrm/performance/reviews', permissions: ['hrm.performance.view'] },
                    { label: 'Metrics', to: '/hrm/performance/metrics', permissions: ['hrm.performance.view'] },
                    { label: 'Targets & Scores', to: '/hrm/performance/targets', permissions: ['hrm.performance.view'] }
                ]
            },
            {
                label: 'Training',
                icon: GraduationCap,
                // ERP tier 3 feature per the use-case PowerSuite matrix.
                feature: 'training',
                children: [
                    { label: 'Courses', to: '/hrm/training/courses', permissions: ['hrm.training.view'] },
                    { label: 'Enrollments', to: '/hrm/training/enrollments', permissions: ['hrm.training.view'] },
                    { label: 'Evaluations', to: '/hrm/training/evaluations', permissions: ['hrm.training.view'] }
                ]
            },
            {
                label: 'Recruitment',
                icon: Briefcase,
                // ERP tier 3 feature per the use-case PowerSuite matrix.
                feature: 'recruitment',
                children: [
                    { label: 'Jobs', to: '/hrm/recruitment/jobs', permissions: ['hrm.recruitment.view'] },
                    { label: 'Candidates', to: '/hrm/recruitment/candidates', permissions: ['hrm.recruitment.view'] },
                    { label: 'Applications', to: '/hrm/recruitment/applications', permissions: ['hrm.recruitment.view'] },
                    { label: 'Onboarding', to: '/hrm/recruitment/onboarding', permissions: ['hrm.recruitment.manage'] }
                ]
            }
        ]
    },
    {
        label: 'Reports',
        items: [
            { label: 'All Reports', to: '/reports', icon: FileBarChart, permissions: ['reports.view'] },
            {
                label: 'Statutory (KRA)',
                icon: Receipt,
                children: [
                    { label: 'P9 Tax Card', to: '/reports/p9', permissions: ['reports.view'] },
                    { label: 'P9A Tax Card (12-month)', to: '/reports/p9a', permissions: ['reports.view'] },
                    { label: 'P10 Employer Return', to: '/reports/p10', permissions: ['reports.view'] },
                    { label: 'P10A Annual Return', to: '/reports/p10a', permissions: ['reports.view'] },
                    { label: 'Housing Levy', to: '/reports/housing-levy', permissions: ['reports.view'] },
                    { label: 'Withholding Tax', to: '/reports/withholding-tax', permissions: ['reports.view'] },
                    { label: 'NSSF', to: '/reports/nssf', permissions: ['reports.view'] },
                    { label: 'NSSF Portal Upload', to: '/reports/nssf-upload', permissions: ['reports.view'] },
                    { label: 'NHIF (SHA)', to: '/reports/nhif', permissions: ['reports.view'] },
                    { label: 'NITA', to: '/reports/nita', permissions: ['reports.view'] }
                ]
            },
            {
                label: 'Payroll Reports',
                icon: FileBarChart,
                children: [
                    { label: 'Bank Net Pay', to: '/reports/bank-net-pay', permissions: ['reports.view'] },
                    { label: 'Muster Roll', to: '/reports/muster-roll', permissions: ['reports.view'] },
                    { label: 'Variance', to: '/reports/variance', permissions: ['reports.view'] },
                    { label: 'HELB Remittance', to: '/reports/remittance-helb', permissions: ['reports.view'] },
                    { label: 'SACCO Remittance', to: '/reports/remittance-sacco', permissions: ['reports.view'] },
                    { label: 'Union Dues Remittance', to: '/reports/remittance-union_dues', permissions: ['reports.view'] },
                    { label: 'Pension Remittance', to: '/reports/remittance-pension', permissions: ['reports.view'] },
                    { label: 'Court Order Remittance', to: '/reports/remittance-court_order', permissions: ['reports.view'] }
                ]
            },
            {
                label: 'Attendance Reports',
                icon: Clock,
                feature: 'attendance',
                children: [
                    { label: 'Attendance Register', to: '/reports/attendance-register', permissions: ['reports.view'] },
                    { label: 'Absenteeism', to: '/reports/absenteeism', permissions: ['reports.view'] },
                    { label: 'Lateness', to: '/reports/lateness', permissions: ['reports.view'] },
                    { label: 'Early Leave', to: '/reports/early-leave', permissions: ['reports.view'] },
                    { label: 'Overtime', to: '/reports/overtime', permissions: ['reports.view'] },
                    { label: 'Piece Output & QC', to: '/reports/piece-output', permissions: ['reports.view'] },
                    { label: 'Access Log', to: '/reports/access-log', permissions: ['reports.view'] },
                    { label: 'Device Health', to: '/reports/device-health', permissions: ['reports.view'] },
                    { label: 'Management Summary', to: '/reports/attendance-summary', permissions: ['reports.view'] }
                ]
            }
        ]
    },
    {
        label: 'Administration',
        items: [
            {
                label: 'Users & Security',
                icon: UserCog,
                children: [
                    { label: 'Users', to: '/users', permissions: ['rbac.view'] },
                    { label: 'Roles', to: '/users/roles', permissions: ['rbac.view'] },
                    { label: 'Permissions', to: '/users/permissions', permissions: ['rbac.view'] }
                ]
            },
            {
                label: 'HR Settings',
                icon: Building2,
                children: [
                    { label: 'Departments', to: '/settings/hrm/departments', permissions: ['hrm.employee.manage'] },
                    { label: 'Job Titles', to: '/settings/hrm/job-titles', permissions: ['hrm.employee.manage'] },
                    { label: 'Job Groups', to: '/settings/hrm/job-groups', permissions: ['hrm.employee.manage'] },
                    { label: 'Checklists', to: '/settings/hrm/checklists', permissions: ['hrm.recruitment.manage', 'hrm.exit.manage'] },
                    { label: 'Grievances', to: '/settings/hrm/grievances', permissions: ['hrm.grievance.manage'] }
                ]
            },
            {
                label: 'Payroll Settings',
                icon: Banknote,
                children: [
                    { label: 'Earnings', to: '/settings/payroll/earnings', permissions: ['hrm.payroll.manage'] },
                    { label: 'Deductions', to: '/settings/payroll/deductions', permissions: ['hrm.payroll.manage'] },
                    { label: 'Benefits', to: '/settings/payroll/benefits', permissions: ['hrm.payroll.manage'] },
                    { label: 'Loans', to: '/settings/payroll/loans', permissions: ['hrm.payroll.manage'] },
                    { label: 'Formulas', to: '/settings/payroll/formulas', permissions: ['hrm.payroll.manage'] },
                    { label: 'Tax & Statutory', to: '/settings/payroll/statutory', permissions: ['hrm.payroll.manage'] },
                    { label: 'Per Diem', to: '/settings/payroll/per-diem', permissions: ['hrm.payroll.manage'] },
                    { label: 'Piece Rates', to: '/settings/payroll/piece-rates', permissions: ['hrm.payroll.manage'] },
                    { label: 'Attendance & final pay', to: '/settings/payroll/final-pay', permissions: ['hrm.payroll.manage'] },
                    { label: 'Emails about Pay', to: '/settings/payroll/pay-emails', permissions: ['hrm.payroll.manage'] }
                ]
            },
            {
                label: 'Settings',
                icon: Settings,
                children: [
                    { label: 'Company', to: '/settings', permissions: ['business.manage'] },
                    { label: 'Currency & Time', to: '/settings/currency-time', permissions: ['business.manage'] },
                    { label: 'Document Numbering', to: '/settings/document-numbering', permissions: ['business.manage'] },
                    { label: 'Branding', to: '/settings/branding', permissions: ['business.manage'] },
                    { label: 'Documents & Pay Policy', to: '/settings/documents', permissions: ['business.manage', 'business.view'] },
                    { label: 'Approval Workflows', to: '/settings/approvals', permissions: ['approvals.manage', 'approvals.view'] }
                ]
            }
        ]
    }
];

/** Platform-admin section — only rendered for platform owners. */
export const PLATFORM_MENU: MenuLink[] = [
    { label: 'Platform Holidays', to: '/platform/holidays', icon: CalendarClock },
    { label: 'Platform Documents', to: '/platform/documents', icon: FileText },
    { label: 'Platform HR Defaults', to: '/platform/hr', icon: Users }
];
