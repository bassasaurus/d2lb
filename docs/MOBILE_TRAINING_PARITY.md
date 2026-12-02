# Mobile Training Parity

Work is isolated on `feature/mobile-training-parity`; supporting Django APIs are on `feature/mobile-training-parity-api`. Neither branch is a mobile release. Deploy the supporting APIs before releasing this client.

## Implemented

- Certificate Progress uses Django's existing Part 61 calculations for each supported category/class/path. It displays logged amounts, remaining requirements, matching flight links, manual confirmations, and knowledge/practical-test confirmations. Completion marks come from Django. Calculation notes are expandable. Historical flight links cache one record without replacing the account cache, refresh server-owned lesson locks, and preserve pending edits, deletions, and retry identities.
- Ground Training has its own tab, separate received/given totals, paginated signed records, pending invitations, form editing/resending, on-device instructor signing, PDF viewing/sharing, and signed replacement history. Ground records never add flight or simulator time. Live polling stops while backgrounded, on another screen, or when requests expire or need corrections; Django supplies the awaiting-signature flag.
- Endorsements have one shared creation entry point. The issuing-instructor checkbox appears only when Instructor Features are enabled. Student and instructor drafts stay separate while shared training details survive mode changes. Returning from Settings refreshes saved instructor credentials without discarding entered student details or the retry identity. Corrections and replacements keep their original issuing mode.
- Date appears above aligned student/instructor sections. Saved instructor expiration/recency remains visible with an Update in Settings action. Signing choices read Sign On This Device and Send a Signing Link.
- The issued-records tab is Instructor Records and has no separate New Endorsement action. Flight references read Index. Route precedes Duration in the shared flight form, including its narrow layout. Flight Detail has responsive facts and a dash for unrecorded Night Full Stops.
- Existing flight-list performance work is included through the branch's ancestry. Route-history drill-down and social map exports remain web-only.
- Scrolling a dismiss-on-drag form releases the prior input focus, preventing validation-driven height changes from pulling the form back to that input. A Done control provides keyboard dismissal for numeric and multiline training inputs. Login supports Next from Email to Password. Drawer labels and root-level headers use bounded navigation-chrome scaling while screen content retains full accessibility scaling.

## Server contract

New authenticated, uncached endpoints:

- `GET/POST /api/mobile/certificate-progress/`: shared web calculations and owner-scoped, idempotent confirmations.
- `GET /api/mobile/ground-training/`: paginated owner-scoped ground records, pending requests, separate received/given totals.
- `GET /api/mobile/ground-training/<id>/`: signed snapshot and replacement history.

The existing endorsement form endpoint accepts Ground Training context and trusted replacement IDs. Existing signing endpoints, encrypted signature queue, retry identities, stale-review protection, and PDF endpoints are reused. The APIs add no database fields or migrations. Legacy native lists continue excluding ground records.

## Validation

Native scenarios `ios-training-parity` and `android-training-parity` run against disposable databases and synthetic credentials. They save/clear a Certificate Progress confirmation, enter Ground Training as an instructor, sign it, and verify the stored record, ground hours, account-authenticated audit, and absence of flight credit or duplicate records. The runner refuses ordinary simulators/emulators and cleans up its own servers/database.

Validation:

- 148 focused Django tests, including shared catalog save/audit, ground training, native form APIs, instructor signing, lesson APIs, PDF access, and invitation polling eligibility.
- 499 mobile unit tests and lint, including four real-SQLite regressions for historical-flight caching, durable deletion after cache eviction, pending-operation preservation, and account isolation.
- iOS full native parity flow: passed all three server checkpoints (confirmation saved/cleared; exactly one signed 1.5-hour ground lesson; no flight credit or duplicate records).
- iOS accessibility: passed at the largest accessibility text size in dark mode, including confirmations, date selection, student text entry, keyboard dismissal, and instructor fields.
- Android native parity: passed all three server checkpoints with 1.5× text and dark mode, including form entry, landscape drawing/consent, on-device signing, and exactly one 1.5-hour signed ground record. The test uses ADB-forwarded API access to avoid emulator NAT interruptions.
- Final iOS and Android production bundle exports succeeded.


The new native ground-training scenarios run online. Offline signing, interrupted retries, duplicate protection, stale reviews, and account fencing are covered by the existing mobile and API regression suites; a new native airplane-mode ground-training scenario was not run.

All screen-test databases and temporary servers were removed. Dedicated test devices were restored and stopped; localhost:8000 and other pre-existing services were preserved. No real instructors or students received test emails. Neither feature branch was pushed, merged, or deployed, and no mobile build was published.
