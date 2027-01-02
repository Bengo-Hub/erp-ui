# Sprint 8: Clock-in on one shared device, staff from the logins, and rosters (2026-12-30)

Follows [Sprint 7](./sprint-7-hardening.md). A small business without a fingerprint or face terminal
needs a simple way to record who came in and when. One tablet, laptop or desktop at the entrance is
enough. The rules are described in erp-api `docs/time-attendance.md`.

## Built
| Area | Change |
|---|---|
| Clock-in station | HR, Attendance, Clock-in Stations: an admin adds a station for an outlet and links a device to it ("Use this device", or a link for another device). The device then stays on `/clock`, with nobody signed in |
| Clocking | A person taps their name, chooses a 4-digit PIN the first time and uses it after that. The same two taps clock them out. No photo is taken unless a company switches that on. Five wrong PINs lock the name for five minutes, and HR can clear a forgotten PIN |
| Till | A shift somebody starts on the POS clocks them in when they have not clocked in yet, and ending it clocks them out. The station has the last word. Only for companies whose plan has ERP; a shift the system closes by itself is not counted |
| Month sheet | HR, Attendance, Month Sheet: present, off and absent per person per day, to enter a paper register or correct a month. A day with real clock times is never overwritten |
| Settings | Attendance settings are inherited from the platform. A company changes only what differs and can go back, for one field or for all. The page has one card for each subject over the full width, with a link to the page where the things themselves are set up, and a save bar that stays in view (`SettingsBoard`). Only a value of the company's own is marked. The platform's own values are under Platform, HR |
| Staff | Employees, "Staff logins" (`/hrm/employees/logins`) lists every staff login with its record. A login that may be somebody on the list waits there: link it, or add it as a new employee. "Add everybody new" creates the other records and brings in the outlets, as happens by itself when a company first gets a plan with ERP |
| Attendance per person | "Clocks in at work", "Clocks in anywhere" or "Not followed" on the employee form. An owner is normally the last one: not on the station and never marked absent |
| Exit | Completing an exit closes the person's login in auth-api, which ends their sessions and closes them in the other services. Taking them back opens it again. The company's only admin is never locked out |
| Rosters | A roster is one page (`rosters/[id]`) with the people down the side and the days of the cycle across. A click on a day offers the shifts, a straight day (from the start of the first shift to the end of the last, with the next day off when wanted), other hours or a day off. Every row says in words what the person gets, with the hours a week and a warning after more than 6 days without rest; the bottom rows count who is there for each shift. One Save stores the whole plan |
| Rotations | Merged into the roster page as "Fill with a rotation": steps such as 5 days early, 1 straight day, 1 day off, for the people who are ticked, with an option that spreads the days off. The ready patterns are platform defaults; a company can keep its own. The Shift Rotations page is gone and its address leads to the rosters |
| Shift planner | Shows what the rosters and usual shifts give for a week, date by date. A change is for one date only, is marked with a dot and can be taken back. The columns used to be one day behind the calendar in Kenya |
| Staff and document numbers | Add Employee shows the next staff number, which can be changed. A welfare fund's member number starts as the staff number. Settings, Document Numbering lists every kind of number with the one that comes next, and only offers a restart the date in the number allows (1 January 2027) |
| Who is missing from a payroll | Process Payroll, Payslips, Muster Roll, Bank Payment Files and Email Pay Slips share one notice (`components/payroll/run-coverage.tsx`): who has no payslip for the month, who cannot be paid yet and why, and which payslips have an old amount, with a button that runs the payroll for everyone. Sending, approving and disbursing repeat it in the confirmation. The Payslips page lists the months with totals added up by the API and opens one month with filters, pages and a print-out; before, it loaded 500 payslips and added them up in the browser (1 January 2027) |
| Current shift | The staff page shows the shift somebody works now, where it comes from and when it changes next. It follows the clock-in and the roster by itself. The picker of the standard shift starts on it while none is set. Attendance Records has a Shift column, also in print, with the planned shift when somebody came for another one. The dashboard names a public holiday and then only counts who came (1 January 2027) |

The words for a shift are in `src/lib/shift-text.ts` (tests in `node-tests/shift-text.test.ts`). The day logic is in `src/lib/roster.ts` and `src/lib/iso-date.ts` (tests in `node-tests/roster.test.ts`),
the shared day buttons and choices in `src/components/attendance/day-picker.tsx`.

## Open
- The station needs a connection. A clock-in during an outage is entered on the month sheet.
- A company that switches photos on has no retention limit for them yet. They are personal data, so
  they need a period after which they are removed (Data Protection Act, 2019).
- `RemoveTenantMember` in auth-api (an admin removing a member by hand) sends no event, so other
  services learn of it only when the session ends.
- ESS settings still have one row per company and do not inherit from the platform.
