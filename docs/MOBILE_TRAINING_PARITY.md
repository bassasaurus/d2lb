# Mobile Training Parity

Work is isolated on `feature/mobile-training-parity`; supporting Django APIs are on `feature/mobile-training-parity-api`. Neither branch is a mobile release. Deploy the supporting APIs before releasing this client.

## Implemented

- Certificate Progress uses Django's existing Part 61 calculations for each supported category/class/path. It displays logged amounts, remaining requirements, matching flight links, manual confirmations, and knowledge/practical-test confirmations. Completion marks come from Django. Calculation notes are expandable. Historical flight links cache one record without replacing the account cache, refresh server-owned lesson locks, and preserve pending edits, deletions, and retry identities.
- Ground Training has its own tab, separate received/given totals, paginated signed records, pending invitations, form editing/resending, on-device instructor signing, PDF viewing/sharing, and signed replacement history. Ground records never add flight or simulator time. Live polling stops while backgrounded, on another screen, or when requests expire or need corrections; Django supplies the awaiting-signature flag.
- Endorsements have one shared creation entry point. The issuing-instructor checkbox appears only when Instructor Features are enabled. Student and instructor drafts stay separate while shared training details survive mode changes. Returning from Settings refreshes saved instructor credentials without discarding entered student details or the retry identity. Corrections and replacements keep their original issuing mode.
- Date appears above aligned student/instructor sections. Saved instructor expiration/recency remains visible with an Update in Settings action. Signing choices read Sign On This Device and Send a Signing Link.
- The issued-records tab is Instructor Records and has no separate New Endorsement action. Flight references read Index. Route precedes Duration in the shared flight form, including its narrow layout. Flight Detail has responsive facts and a dash for unrecorded Night Full Stops.
- Shared Django navigation now supplies seven collapsible endorsement groups: Solo, Knowledge Tests, Practical Tests, Reviews and Checks, Aircraft and Operating Privileges, Instructor Qualifications, and Administrative. Ambiguous cross-country, controlled-airspace, and spin-training titles identify their purpose or audience. Navigation grouping leaves regulatory/test classifications unchanged. 149 focused Django catalog/form/instructor tests passed, including complete nonduplicated web/mobile group parity; the seven headings were confirmed in the iOS review simulator.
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
- iOS ground replacement/PDF flow: passed six server checkpoints. The original stays unchanged while a new signature is pending; the signed 2.0-hour replacement retains the 1.5-hour original in history and totals count only 2.0 hours. Native history navigation, PDF rendering, and share-sheet opening/dismissal passed. Both versions remain downloadable and neither creates flight credit. Sharing stops at the sheet without choosing a recipient.
- Final visual review passed in normal light mode and dark mode at the largest iOS accessibility text size. It checks portrait forms (the app locks ordinary forms to portrait), category/path selection, confirmation save/clear, instructor credentials and Settings link, and both signing methods. Larger text wraps and remains reachable by scrolling. The FAA Requirements/Eligibility links align left/right and wrap onto separate rows when needed. A further 36 focused mobile tests and screen lint passed.
- Final iOS and Android production bundle exports succeeded.


The new `ios-training-offline` native scenario passed seven server checkpoints: a prepared review was signed with the test API disconnected, the encrypted pending signature survived an app restart, reconnection produced exactly one signed 1.5-hour ground record, and a second restart confirmed no duplicate record or flight credit. This simulates API unavailability while leaving Metro reachable; it does not toggle iOS airplane mode. Existing mobile/API regressions also cover stale-review rejection, account fencing, and retry handling.

Screen-test input targeting centers fields before typing and dismisses the keyboard only when its Done control is visible, supporting both software- and hardware-keyboard simulator settings.

Each automated run removed its disposable database and temporary servers. Device appearance and text size were restored afterward. The separate manual-review database, local review services, and iOS review simulator remain available. Localhost:8000 and pre-existing services were preserved. No real instructors or students received test emails, and no mobile build was published during this verification.
