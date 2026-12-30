# Sprint 8: Clock-in on one shared tablet, and staff from the logins (2026-12-30)

Follows [Sprint 7](./sprint-7-hardening.md). A small business without a fingerprint or face terminal
needs a simple way to record who came in and when. One tablet at the entrance is enough. The rules
are described in erp-api `docs/time-attendance.md`.

## Built
| Area | Change |
|---|---|
| Clock-in station | HR, Attendance, Clock-in Stations: an admin adds a station for an outlet and links the tablet to it ("Use this device", or a link for another device). The tablet then stays on `/clock`, with nobody signed in |
| Clocking | A person taps their name, chooses a 4-digit PIN the first time and uses it after that. The tablet takes a photo for HR. The same two taps clock them out. Five wrong PINs lock the name for five minutes, and HR can clear a forgotten PIN |
| Till | A shift somebody starts on the POS clocks them in when they have not clocked in yet, and ending it clocks them out. Only for companies whose plan has ERP; a shift the system closes by itself is not counted |
| Month sheet | HR, Attendance, Month Sheet: present, off and absent per person per day, to enter a paper register or correct a month. A day with real clock times is never overwritten |
| Settings | Attendance settings are inherited from the platform. A company changes only what differs and can go back. The platform's own values are under Platform, HR |
| Staff | Employees, "Bring in staff logins" creates the employee records and outlets from the logins a company already has. It also runs by itself when a company first gets a plan with ERP |
| Attendance per person | "Clocks in at work", "Clocks in anywhere" or "Not followed" on the employee form. An owner is normally the last one: not on the tablet and never marked absent |
| Exit | Completing an exit closes the person's login in auth-api, which ends their sessions and closes them in the other services. Taking them back opens it again. The company's only admin is never locked out |

## Open
- Photos have no retention limit yet. They are personal data, so a company needs a period after which
  they are removed (Data Protection Act, 2019). Staff should be told that a photo is taken.
- The station needs a connection. A clock-in during an outage is entered on the month sheet.
- `RemoveTenantMember` in auth-api (an admin removing a member by hand) sends no event, so other
  services learn of it only when the session ends.
- ESS settings still have one row per company and do not inherit from the platform.
