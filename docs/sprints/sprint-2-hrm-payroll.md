# Sprint 2 — HRM & Payroll

> **Status: Partially done** (re-verified against code on `main` 2026-09-27). Contracts, org chart, training, recruitment and email payslips from the deferred list below have since shipped. Still open: the editable pay-components spreadsheet grid, scheduled payslip emails, the overtime page and import column mapping. Live payroll progress shipped on 2026-10-15 over Server-Sent Events from a background run (not the WebSocket sketched below). See `docs/backlog.md`.

**Goal:** Port the core HR and payroll surfaces — the highest-value, highest-traffic part of the app.

## Scope (from component-inventory.md §3, §5)
**Employees & HR**
- `[orgSlug]/hrm/employees` (list + CRUD), `/[id]` (profile with tabs: core, contact, bank, kin, basic pay, benefits, deductions, earnings, loans, HR/personal/payment data).
- Add employee (multi-step RHF wizard) + import employees (file upload).
- `[orgSlug]/hrm/contracts` (manage + bulk actions), `[orgSlug]/hrm/org-chart` (React org-chart lib).
- Training: `courses`, `enrollments`, `evaluations`. Recruitment: `jobs`, `candidates`, `applications`, `onboarding`.

**Payroll** (from payrollRoutes.js)
- `[orgSlug]/payroll/process/[employmentType]` — multi-step wizard with **realtime progress** (`use-payroll-progress` over `/ws/payroll/`).
- `payroll/payslips/{view, print/[fromDate]/[toDate]}` (jsPDF batch print), `email-payslips`, `scheduled-emails`.
- `payroll/advances`, `claims`, `losses-damages`, `casual`, `consultants`, `overtime`, `formulas`.
- `payroll/spreadsheet/[employmentType]/[components]/[filter]` — editable pay-components grid (Basic Pay/Benefits/Deductions/Earnings/Loans).

## API hooks needed
`use-employees`, `use-employee`, `use-contracts`, `use-org-chart`, `use-training-*`, `use-recruitment-*`, `use-payroll` (process/payslips/audits), `use-advances`, `use-claims`, `use-losses-damages`, `use-formulas`, `use-payroll-spreadsheet`, `use-payroll-progress` (WS). Endpoints: `/hrm/employees`, `/hrm/contracts`, `/hrm/training`, `/hrm/recruitment`, `/hrm/payroll/*` (see integrations.md §5).

## Components to build/port
DataTable views, multi-step RHF forms, `PayslipPreview`, `ProcessPayrollStepper`, pay-component tables (Earnings/Deductions/Benefits/Loans), `FormulaSelector`, file upload, PDF/Excel export utilities.

## Acceptance criteria
- Employee CRUD + import + profile tabs work end-to-end against erp-api.
- Payroll process wizard runs a period and shows live progress; payslips view/print/email/schedule work; PDFs match current output (snapshot).
- Spreadsheet grid edits persist per component/employment-type/filter.
- All data via TanStack Query hooks; permission-gated; outlet/tenant headers correct.

## Dependencies
Sprint 1 (auth, ApiClient, layout, RBAC, WS-capable client). Pick org-chart + rich-text libs in Sprint 1/early here.

---

## Progress (revamp branch)

**Done ✅**
- **Data layer** (all TanStack Query, no inline fetch): `src/lib/api/{employees,hrm-settings,payroll,payroll-settings,drf,error}.ts`; hooks `use-employees`, `use-hrm-settings`, `use-payroll`, `use-payroll-settings`, `use-debounce`. Mutations invalidate queries + sonner toasts; 403 sub-gating via shared `apiClient`.
- **Shared UI primitives**: `form` (Input/Select/Textarea/Switch/Field), `dialog`, `data-table` + `Pagination`, `tabs`, `stepper`, `page-header`, `search-input`, `states` (Loading/Empty/Error), `crud/crud-manager` (reusable list+dialog-form+ConfirmDialog-delete).
- **HRM — Employees**: directory (`/hrm/employees`) with debounced search, department/status/outlet filters, pagination, row→profile, **import dialog**. Create/edit RHF form (`/new`, `/[id]/edit`). Profile (`/[id]`) tabs: Overview, Salary (upsert), Bank accounts CRUD, Next-of-kin CRUD.
- **HRM — Org structure** (`/settings/hrm/{departments,job-titles,job-groups}`): tabbed CRUD.
- **Payroll — Process** (`/payroll/process`): stepper Period→Preview→Run→Disburse; preview shows PAYE/NSSF/SHIF/housing/net + totals; Run and Disburse behind PermissionGate + ConfirmDialog; wrapped in SubscriptionGate.
- **Payroll — Payslips**: list (`/payroll/payslips`, search/period filter/paginate) + detail (`/[id]`) with gross/PAYE/NSSF/SHIF/net breakdown + browser **print/PDF** view.
- **Payroll — Settings** (`/settings/payroll/{earnings,deductions,benefits,loans,formulas,statutory}`): components CRUD, loans, formulas, and **tax/statutory config** (relief + rate toggles, ERP-owned/tenant-configurable).
- **Payroll — Claims / Advances / Losses & Damages**: CRUD pages (shared `PayRecordManager`).
- Sidebar menu extended with HR Settings + Payroll Settings sections. `pnpm build` green at each commit.

**Deferred (kept as PageStub / later sprint, build stays green)**
- Employee **contracts** (`/hrm/contracts`), **org chart** (needs an org-chart lib), **import column mapping** UI (current dialog posts file only).
- Training / recruitment screens (Sprint 2 stretch — left as stubs).
- Editable **pay-components spreadsheet grid** (`/payroll/spreadsheet/...`) — large bespoke surface, deferred.
- **Realtime `use-payroll-progress`** over `/ws/payroll/`: process flow currently uses request/response (`process-with-formulas` + optional `task_status`); WS progress to be wired when the socket contract is confirmed.

**Per diem for staff trips (2026-10-13)**
- Settings, Payroll, Per diem edits the erp-api policy (`GET|PUT /hrm/payroll/per-diem-policy`): on or off, default daily rate, rates by job group, minimum trip distance, most days per claim, auto-approve. Logistics raises the claims when a staff rider finishes a trip.
- The claims list shows where an external claim came from ("From a logistics trip", days, distance) using the `source` and `source_details` erp-api now returns.

**Bank payment files (2026-12-31)**
- `/payroll/bank-files` makes the file a company uploads to its bank for salaries, casual work, consultants or advances. `?source=casual&month=2026-12` opens it with that choice. Parts: `components/payroll/{bank-file-button,bank-file-lines,bank-file-templates,paying-account}.tsx`, `hooks/use-bank-files.ts`, `lib/bank-files.ts` with node tests.
- The Templates tab uses `useInheritedSetting`, so only the changed fields are saved and Reset goes back to the platform default. The example under the columns comes from the API, so it shows exactly what the file will hold.
- Casual payments: the form is in `payroll/casual-labor/_casual-dialog.tsx` and its rules are in `lib/casual-payment.ts` with node tests.
- Open: the page has not been used with a file on a bank's website yet, and there is no step to record payments as paid.

**Payroll records (2026-12-31)**
- Lists are built with `FilteredTable`, `useFilters` and `usePeopleFields`; the filters stand in the address. The rules of each form are plain functions in `src/lib` with node tests: `pay-records`, `staff-purchase`, `casual-payment`, `consultant-voucher`, `claim`, `project-allocation`, `pay-component`, `loan-type`.
- Advances and losses: Waiting, Scheduled, Recovered and Declined. A record payroll already took money for cannot be deleted.
- Casual Employees and Consultants: `components/payroll/people-on-payroll.tsx` lists the people by employment type with the amounts of the payroll run. `?tab=payments` and `?tab=vouchers` open the payments outside the run.
- Claims: filters, print and a question before approving or deleting. An approved claim and its lines are locked, and it is paid with the next payslip.
- Attendance deductions: `lib/attendance-pay.ts` holds the address and the shape of the rule `/hrm/payroll-settings/attendance-pay`. With pay by attendance only late arrivals wait on the page; with a fixed pay absent days wait there too.
- Piece output: lines the API refuses stay in the form, and the recorded ones leave it, so saving again never records a line twice.
- Payroll settings: earnings, deductions and benefits share `components/payroll/pay-component-dialog.tsx`, loan types have `loan-type-dialog.tsx`, and the names of the formula kinds are in `formulas/_kinds.ts`.

**Emails about pay (2027-01-01)**
- Contract: `erp/erp-api/docs/pay-emails.md`. Page `/payroll/email-payslips`, settings `/settings/payroll/pay-emails`. It takes the place of the old page that only knew people on a salary; `useEmailPayslips`, `useEmailConsultantVouchers` and their two API calls are gone.
- The people of a month come in one answer and are filtered in the browser, except by department and outlet. The history is paged by the API. Month, tab and filters stand in the address (`?tab=history&month=2026-12&status=failed`).
- The page looks again by itself every 15 seconds only while an email is being sent or is due, and once when the next one is due (`refreshIn` in `lib/pay-emails.ts`).
- Times are on the clock of the company, whatever zone the browser is in (`lib/zone.ts`).
- Rules with node tests: `lib/{pay-emails,pay-email-kinds,pay-email-settings,payroll-month,casual-payment,attendance-pay}.ts`.
- Read for this: Next.js `useSearchParams` (<https://nextjs.org/docs/app/api-reference/functions/use-search-params>), React `useEffect` (<https://react.dev/reference/react/useEffect>), WAI-ARIA tabs, modal dialog and table (<https://www.w3.org/WAI/ARIA/apg/patterns/tabs/>, <https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/>, <https://www.w3.org/WAI/ARIA/apg/patterns/table/>).
