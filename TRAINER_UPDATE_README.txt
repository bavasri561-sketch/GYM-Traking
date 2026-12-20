PULSEGYM - TRAINER MODULE UPDATE
================================

START (WINDOWS)
1. Extract the entire archive to a new folder. Keep a backup of the old project/database.
2. Use Node.js 22 or 24 (required by the SQLite backend).
3. Double-click START_GYM_SYSTEM_WINDOWS.bat, or open two terminals:
   server: npm install --no-audit --no-fund && npm run dev
   client: npm install --no-audit --no-fund && npm run dev
4. Open http://localhost:3000 and sign in using your existing trainer account.
   Do NOT run RESET_ALL_DATA_WINDOWS.bat if you want to retain existing accounts/data.

WHAT CHANGED
- Workout Assigner automatically loads the editable Beginner Full Body draft when
  assigning a new member. Five programme templates include name, description,
  exercise names, sets, reps, days and optional notes. Zero weight represents no
  external load prescribed: the trainer should review and set individual loads.
  Exercise name suggestions include catalogue and custom library entries.
- Monitor Member Progress uses a parameterized SQLite-compatible member-role
  query, displays loading/error/retry states, handles empty logs and shows the
  most recent 30 weight and calorie records in chronological order.
- Exercise Library contains 34 initial catalogue items, selectable presets, and
  editable exercise name/muscle group/equipment/difficulty. Coaching instructions
  remain blank for new presets. Defaults are inserted once; existing custom
  exercises are retained and deleted items do not return after a restart.
- The supplied SQLite database and its WAL were consolidated into one verified
  database; existing accounts, assignments and records were retained.
- Original Windows dependencies are included unchanged. Reinstall dependencies
  on a different operating system.

VERIFICATION
- Parsed all 37 JavaScript/JSX source files without syntax errors.
- Backend started successfully with SQLite under Node 24.
- Tested progress for both existing members on a separate database copy.
- Tested latest 30 logs, missing/non-member access, role rejection, all five
  assignments, member latest plan, exercise library create/edit/delete, invalid
  assignment rejection, catalogue seed idempotence and final SQLite integrity.
- No dummy progress or test assignments were written to the delivery database.
- Production frontend build could not be run to completion in the Linux test
  environment: supplied Windows-only Rollup/esbuild binaries require Linux
  versions, and the package registry returned HTTP 403 when reinstalling.
  Full browser interaction and a Windows production build remain to be checked.

SECOND UPDATE: EXERCISE ROUTINE DROPDOWNS
- Exercise Name is now a native dropdown grouped by muscle category. All 34
  default exercises are available even before the library API loads; existing
  custom library entries merge into the list automatically.
- Selecting an exercise fills its draft sets, reps, weight (0 = not prescribed),
  programme-specific training day and notes. Sets, Reps, Weight, Training Day,
  and Notes are individual dropdowns too; trainers may choose different values.
- The Add Exercise action adds a new row with the same dropdown controls.
  Custom name, sets, reps, weight and notes options reveal a custom entry input.
- The original programme templates and progress/library fixes are unchanged.
  No database records were modified in this second update.
- Verified default selection and valid values for all built-in exercise/template
  combinations and an additional custom-library exercise, React server-rendered
  dropdowns, callback bindings, payload serialization, real backend assignment and retrieval
  on an isolated database copy, and database integrity.
  Full browser interaction and production frontend build could not be tested in
  this environment (local Chromium binary unavailable and Windows-only build
  dependencies).

THIRD UPDATE: TRAINER PERFORMANCE ANALYTICS
-----------------------------------------
Trainer Dashboard > Performance Analytics now includes:
* Eight live metrics: assigned members, all-time plans created, completed
  smart workout sessions, average completion, active members, recorded
  training volume, average completed session duration and appointment rate.
* Date range (all recorded history, last 30/90/180 days) and Refresh.
  Reporting dates follow the dates recorded in the database. All-time
  assignment counts remain visible; dated activity is filtered through today.
* Monthly completed session and appointment chart (up to 12 calendar
  months, including zero-activity months).
* Appointment breakdown (completed, scheduled, cancelled, other), rate and
  upcoming appointment count.
* Member-level performance table with search/sort and CSV export, plus the
  latest 12 completed sessions in the range.
* Loading, inline failure/retry and accurate no-data states. No demo analytics
  are generated. The completion rates show a dash if no records exist.
  Appointment rate is completed divided by all appointments due in the range.
  Smart sessions count only records linked to this trainer's workout plans.
* GET /api/trainer-pro/performance?period=all|30|90|180 uses the authenticated
  trainer identifier, never a trainer ID provided by a client.
* Existing project database, trainer dropdown update and previous fixes
  are preserved. No test records or database changes included.

VERIFICATION
- Run the included unit tests from the server folder:
    node --test tests/trainerPerformance.test.js
- Five aggregation tests passed, including range boundaries, zero data,
  invalid link exclusion, sorting, and 12-month/12-session limits.
- Actual authenticated local API tested on an isolated database copy:
  existing trainer, separate trainers, member role rejection, invalid range
  rejection, numerical summary, period filtering and empty records.
- React server rendering tested with nonempty and empty fixtures; verified
  the eight metrics, chart, tables, load state and filter controls.
- Frontend utility tests verified search, sort, display formatting and
  spreadsheet-safe CSV escaping.
- All application and test JavaScript/JSX parsed successfully.
- Original Windows-only native dependencies remain unchanged. The production
  frontend build and live browser interaction are not verified in this
  Linux environment (Linux Rollup binary and local Chromium unavailable).

FOURTH UPDATE: ADMIN EQUIPMENT INVENTORY
---------------------------------------
Admin Dashboard > Equipment Management now includes:
* 28 preloaded gym equipment types with a total of 125 example units. These
  are labelled STARTER inventory, not verified real-world stock. All initial
  conditions are operational examples and service dates are not assumed.
* Quantity fields in the register/edit form and on each equipment card.
* Total, operational, maintenance and out-of-service KPIs sum physical units
  rather than counting the number of records. Category totals are clickable.
* Search across equipment names, asset/batch codes, categories, locations,
  and statuses, with status/category filters and quantity sorting. Search
  results display the number of matching units and records.
* Each record is a batch sharing a condition/location; separate batches with
  unique codes can represent mixed conditions. Quantity may be zero.
* Edit sample quantities and confirm checked stock to remove the starter
  label. Add/edit/delete are persisted and audited.
* Additive migration extends existing SQLite equipment records with quantity
  (default 1) and is_sample (default 0). Starter entries are inserted only
  into an empty inventory on first migration. Reopening the app does not
  duplicate or restore deleted items. Existing nonempty inventories are
  preserved instead of mixing sample counts with actual stock.

VERIFICATION
- 4 equipment unit tests + 5 prior performance tests passed:
    node --test tests/equipmentInventory.test.js tests/trainerPerformance.test.js
- Actual backend API tested on a separate database copy, including admin-only
  authorization, 28 seeded rows/125 units, quantity edits, status totals,
  duplicate codes, invalid quantities, creation, deletion and reinitialization.
- React rendering checked for all equipment, search results, correct matching
  quantities, empty states and stock verification control.
- All project JavaScript/JSX parsed. Original Windows dependencies retained;
  production build and full live browser interaction could not be verified on
  this Linux host because native Linux Rollup / Chromium are unavailable.
- The delivered database has the starter inventory already initialized;
  all prior non-equipment records are preserved. No QA fixtures are included.
  Back up any newer local database before replacing the project files.

FIFTH UPDATE: EQUIPMENT DASHBOARD CLEANUP
-----------------------------------------
* Removed the large yellow starter inventory information banner from the
  Equipment Management page. The KPI cards now flow directly into Stock by
  category. A separate warning for genuinely unrecognized statuses remains.
* Sample units are still identified in the total KPI detail and per-record
  starter labels. The stock verification checkbox remains available in Edit.
* No backend or database changes. All counts, quantity controls, search,
  filters, and earlier trainer changes are preserved.

SIXTH UPDATE: ADMIN TRAINER MANAGEMENT
-------------------------------------
Admin Dashboard > Trainer Management:
* Replaced the compressed three-line JSX with named, readable React
  components, a responsive trainer directory and a focused profile editor.
* Real registered trainers loaded from SQLite; no sample trainer accounts.
  KPIs show all trainers, active accounts, distinct trainer/member plan
  links (not necessarily globally unique members) and average recorded
  ratings. Missing or zero ratings are not included in the average.
* Search by name, email, phone or specialty; filter by status and capacity;
  sort by name, highest rating or assigned members. Capacity is based on
  distinct registered members linked through workout plans.
* Edit specialties, max clients, experience, rating, bio and account status.
  Commas remain editable until submission; zero years and unrated (0)
  ratings are preserved. Draft changes never alter saved KPI/filter values
  before successful save. New profiles use editable capacity 30, experience
  0 and unrated 0. No trainer or workout records are created by viewing.
* Admin-only backend endpoints validate every profile field and trainer ID,
  reject member/admin IDs, upsert one profile per trainer and audit changes.
  Saved changes persist in the database. Suspension follows the existing
  login status restriction; already-issued JWTs are not revoked by this update.
* No schema migration or changes to the supplied database. Existing account
  registration, member records, prior trainer fixes and equipment features
  are preserved.

VERIFICATION
- 12 server unit tests and 3 frontend data/validation tests passed:
  server: node --test tests/*.test.js
  client: node --test tests/trainerManagement.test.js
- Real admin API tested against an isolated SQLite copy: list, role access,
  invalid target/values, zero fields, suspension/reactivation, insert/update,
  persistent profile and audit logs.
- React server-side rendering verified directory, KPI/capacity, search,
  empty/loading state and profile editor. Project JSX transpilation checked.
- Windows-specific native dependencies are unchanged. A full Windows build
  and interactive browser run have not been verified in this environment.
- Back up newer local data before replacing project files. Test changes were
  made only on a separate copy and are not included in the supplied database.

SEVENTH UPDATE: TRAINER TO MEMBER APPOINTMENTS
-------------------------------------------
* When a trainer schedules an appointment for an assigned member, the same
  persisted appointments row is displayed on the member's Overview and the
  new My Appointments navigation page. No duplicate appointment database.
* Overview shows up to three appointments (upcoming first, then recent
  history); My Appointments displays all saved appointments, with status
  filters, trainer name, purpose, date, time, duration and status.
* Member data is loaded immediately when the appointment panel opens, and
  refreshed every 15 seconds while visible, on focus/visibility change, or
  with the Refresh button. Date/time is shown in Sri Lanka gym-local time.
* New appointment and changed public schedule/status create in-app member
  notifications. Private trainer notes are not exposed in the member API.
* GET /api/member/appointments requires a member JWT and uses only the
  authenticated member ID. Other member records cannot be requested using
  query parameters. Trainer appointment creation checks assigned membership;
  updates check trainer ownership and validate fields. Member history remains
  available for scheduled, completed and cancelled appointments.
* No schema migration required. The supplied database and previous admin
  equipment/trainer management, performance and workout fixes are unchanged.

VERIFICATION
- 16 backend and 6 frontend unit tests passed.
- Actual HTTP API verified on a separate SQLite database copy: scheduling,
  member-only data access, wrong-member and wrong-trainer isolation,
  status synchronization, valid dates, notifications and private notes.
- JSX transpilation and server-side rendering verified the member overview,
  My Appointments page, date/time, coach details, filters and loading/error
  states. Full live Windows browser testing is not verified here.
- Test appointments were not saved into the supplied project database.

EIGHTH UPDATE: REAL EMAIL OTP ACTIVATION
---------------------------------------
Registration and pending login now use Resend's HTTPS API, a required
email address, 15-minute expiration, resend with a 60-second cooldown,
five tries per code and a five-send hourly per-account limit. OTP is
cryptographically generated and stored only as a keyed digest. A signed,
scoped activation ticket is required to resend and verify; verified members
sign in normally. The frontend has a reusable verification page. The
original database is unmodified; startup adds a table and clears obsolete
plaintext OTP-only records. SMS is not included. Refer to EMAIL_OTP_SETUP.md
for mandatory private provider settings and Vercel/backend deployment
instructions. Real inbox delivery has not been tested without provider keys.
