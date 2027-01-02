# ERP UI Backlog

**Last updated:** 2027-01-01. Built by checking `docs/revamp-plan.md`, `docs/sprints/*.md` and `docs/integrations.md` against the code on `main`. Each item names the doc it came from. Backend gaps live in `erp/erp-api/docs/backlog.md`.

## Done (attendance to check before it is paid, 2027-01-02)

- Attendance Records has a "To check" filter and shows which days are flagged or have no clock-out. A manager answers a flagged day with "At work" or "Not at work", and the person gets a message when the answer is no. Check Out asks for the time when the day is over.
- Every page that shows payslips of an open payroll names the people who are paid for days nobody checked, next to who is missing from the run.
- The clock-in card tells apart "outside the work site" and "no work site is set up", and field staff are never stopped by it.
- Rules and sources: `erp/erp-api/docs/time-attendance.md`.

Open:

- A roster that changes also changes how past days look (late, planned). A rule for past days is missing.
- A changed M-Pesa number is not named before a payroll, only a changed bank account.

## Done (emails about pay, 2027-01-01)

- Email Pay Slips lists everybody who was paid in a month, not only people on a salary: payslips, final payslips, consultant vouchers, casual payments and exit documents. Send now, schedule, or mark as handed over. A missing address is typed in the list. The History tab shows every email with its status and reason, with filters, print, stop and send again.
- Payroll Settings, Emails about pay: when the emails go out by themselves, for which papers, the signature and one text per kind of email with a preview. `/platform/hr` has the same card for the defaults.
- Payroll Settings, Attendance & final pay: what a day of absence takes off the pay, also on `/platform/hr`.
- A payroll run nobody was paid from can be deleted, if the API allows it (platform owner only). The month has to be typed first.
- Leave Types shows how many unused days carry over and lets HR change it, and has the rule for people who join during a year: annual leave by month from the start date (default) or the full days at once. `/platform/hr` has the same card for the default. Rules: `erp/erp-api/docs/leave.md`.
- Sending and approving in one step: an attendance correction, overtime and leave for somebody else read "Save and approve" for whoever may approve them, a new casual payment "Create and approve" or "Save only" (`lib/sending.ts`). A request about oneself always waits. A consultant voucher keeps its own approval step, because approving it sends the money.
- An approved casual payment without a date reads "Not paid yet". The date, the phone number and the way of paying can change until it is paid.
- The exit page sends the certificate of service and the final payslip, and shows what became of the last email.
- Dialogs and tabs work with the keyboard and with screen readers.

Open:

- These pages have not been used in a browser yet, and no email was sent from them.
- erp-api resets an inherited setting only as a whole. "Back to the default text" therefore resets and stores the other own values again, in two calls.

## Done (payroll records, 2026-12-31)

- Advances, losses and damages, staff purchases, casual payments, consultant vouchers, claims, attendance deductions, project allocations and labour cost use the same list as the employees page: filters that apply at once, pages from the server where the API has them, and printing to PDF, Excel and CSV.
- Casual Employees and Consultants show the people of that employment type with their pay from the one payroll run. Payments outside the run are on a second tab, and a payment to somebody without a staff record can repeat every month.
- One form for earnings, deductions and benefits, and one for the terms of a loan type. Both send only what was changed.
- Attendance Deductions says whether absent days come off the pay by themselves, from the setting under Payroll Settings, Attendance & final pay.
- A claim cannot change after it was approved. Settings pages show an error in place of an empty form when loading fails, so a save cannot wipe what was there.

Open:

- Project allocations and their filters are worked out in the browser, because the API returns the whole list without pages. Start and end dates are not in the API yet.
- Employees cannot open the lines of their own claim: those two addresses need `hrm.payroll.view`.
- None of these pages has been used in a browser against the new erp-api release yet.

## Done (bank payment files, 2026-12-31)

- Payroll, Bank Payment Files: pick what to pay, the month and the bank, see the first lines, the totals and who is left out with a link to fix it, then download. The Templates tab changes the columns, headings and format for the own company, and `/platform/hr` changes the defaults every company inherits.
- Bank File buttons on the payroll run, casual payments and consultant vouchers. The employee's bank account has a bank code and a branch code.
- Casual payments go to an employee, to a person without a staff record or back to the employee who paid the worker. A payment can be edited until it is approved.
- API rules: `erp/erp-api/docs/bank-payment-files.md`.

## Done (C16: exits, grievances, staffing plan, succession, 2026-12-29)

- Employees group: Exits (list, one exit with clearance, final pay, interview and certificate), Grievances, Staffing Plan and Succession. The employee page opens an exit in place of "Mark as exited", and its tabs follow `hrm.payroll.view` and `hrm.employee.view_private`.
- My Dashboard for everybody, without any permission: own payslips and P9A, own grievances, resignation and the handovers a person has to sign off (`/ess/payslips`, `/ess/grievances`, `/ess/exit`).
- Settings: checklists and grievances under HR Settings, part-month and final pay rates under Payroll Settings, and `/platform/hr` for the defaults every organisation inherits. One card (`components/settings/inherited-setting-card.tsx`) shows the source and the Reset for each.
- `ErrorState` shows the message erp-api sends, and `todayISO` uses the Nairobi day (the copies used the UTC day, wrong between midnight and 03:00).
- API rules: `erp/erp-api/docs/people-lifecycle.md`.

## Done (approver signatures, 2026-12-14)

- Every approve dialog (`ApprovalActions` for leave, timesheets, appraisals, reviews, regularisations and overtime; the payroll run; consultant vouchers) carries the approver's signature. Someone with a saved signature sees it with "will be attached"; someone without one can draw or upload it, and it is saved to their Codevertex account in auth-api before the approval is sent, because erp-api reads it from there and keeps its own fixed copy. Signing is never required. The ESS home has a "My signature" card to replace or delete it, and approvers are asked once (`SignatureRequestPrompt`, only for users holding an approval permission). All of it uses `@bengo-hub/shared-ui-lib/signature` v0.1.166; ERP keeps no copy in the browser.

## Done (budgets plan and 2026-10-15)

- HRM and executive dashboards from erp-api `/reports/hrm-analytics` (headcount, hires and exits, turnover, expiring contracts, payroll trend, overtime, leave liability); the mislabelled `new_hires` and `expiring_contracts` fields are fixed. Commits `7d46378`, `6ffac85`.
- Department cost-centre picker (`7d46378`); Labour Cost by Project page, claim over-budget toast with approver override, Treasury Budgets menu link (`6ffac85`).
- Live payroll run progress: the process wizard starts a background run and follows it over Server-Sent Events (`apiClient.stream`, fetch based so the Authorization header is sent; reconnects across short server windows, falls back to polling), then moves on to disbursement; failed or interrupted runs show why with Run Again; a run already in progress is followed. Replaces the planned WebSocket. Commit `33c9ef1`.
- Payroll, Attendance Deductions page: work a month's lateness and absence out from attendance, review each row's basis and amount, approve, waive with a note, or reopen in bulk. Commit `33c9ef1`.

## Dashboards and analytics

- `/hrm/analytics` page and ICT dashboard page. Source: sprint-4 Dashboards.

## Payroll

- Editable pay-components spreadsheet grid. Source: sprint-2 deferred.
- Overtime page. Source: sprint-2 scope.
- Import column mapping for employee import. Source: sprint-2 deferred.
- A button to record that the payments of a bank file were paid. It needs the step in erp-api first (see its backlog). Source: 2026-12-31, bank payment files.

## Attendance

- Interactive shift-planner editor (roster is read-only today). Source: sprint-3 deviations.

## Reports

- Approvers, CBS and custom reports. Source: sprint-4 Reports.
- Snapshot tests of statutory PDF and Excel output against the Vue app. Source: sprint-4, sprint-5.

## Users and security

- User profile and account pages. Source: sprint-4.
- Security dashboard and security settings pages, 2FA, password policy. Source: sprint-4, component-inventory.md.

## Settings

- General HR, expense-claims and business settings pages. Source: sprint-4 Settings.
- HRM settings for projects, unions, holidays, ESS and appraisals. Source: sprint-4 Settings.
- Payroll settings for defaults, banks, payslip customization and scheduled runs. Source: sprint-4 Settings.

## Cutover

- Full parity sign-off against `component-inventory.md`, confirm ingress cutover and retire the Vue app. Source: sprint-5.
