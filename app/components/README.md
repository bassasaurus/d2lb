# Shared controls and form composition

Use these components together; keep screen-specific workflows in their existing owners.
Prop contracts are documented with JSDoc and do not require a TypeScript migration.

- `AppButton` owns action styling, native Glass/Material rendering and accessibility.
  `variant` is `filled`, `outlined`, `text` or `link`; `tone` is `default`, `positive`
  or `danger`. Pass `state="saved"` explicitly for a disabled saved action. Labels
  never determine action state. `PrimaryActionButton` and `PlatformActionButton`
  remain small semantic wrappers.
- `SaveButton` maps `changed`, `busy` and `disabled` to the existing Save / Saving… /
  Saved presentation. Callers retain responsibility for validation and persistence.
- `FormField` composes `AppTextInput`, an optional label below it, and optional
  feedback. Pass controlled `value`, `onChangeText`, `error` and/or `isValid`.
  Its `style` applies to the outer field; `inputStyle` applies to the input.
  It adds no margins of its own and does not run validation or save values.
- `FormSection` owns the shared border and optional floating legend. Normal groups
  retain the existing 10-point top margin; groups with a legend use 12 points.
  Use `style` for the section-specific padding and spacing. Theme colors and
  large-text legend placement come from the component's existing context.
- `DateField` composes the existing flight date input and native calendar UI.
  It uses the controlled string value and returns that format through `onChange`.
  Android commits on Set. iOS defaults to Done/Cancel; `commitOnSelection` retains
  the immediate-selection behavior used by flight creation. Other date controls
  with different presentation or commit rules remain unchanged.

Behavioral regression coverage lives in `tests/formComponents.test.mjs`,
`tests/themeControls.test.mjs` and `tests/flightFormSections.test.mjs`.

# Flight editor ownership

`FlightForm` renders fields and delegates reference loading to
`useFlightReferences`, explicit draft actions to `useFlightDraftActions`, and
submission to `useFlightSubmission`. `DraftForm` still owns encrypted draft
persistence and restoration. Screens provide `onSave` and navigation callbacks;
the form does not decide where a screen should navigate.

Flight navigation passes `{localId, flightId}`. `useFlightRecord` reads the active
account's local store, observes committed changes, and discards results after an
account change or screen blur. The edit screen checks the latest server-supplied
lesson lock flags again before saving and pins the write to that same account.
Older persisted routes can provide IDs through `item`, but its fields are never
used as the record's current values. Stats and Certificate Progress keep their
existing fetch/cache behavior before opening a flight by ID.

# Application state and sync ownership

`app/context/AppProviders` exposes four independent contexts: auth session state,
login activity, form navigation guards, and training notifications. Use the
specific hook a component needs. Flight data lives in the account-scoped offline
store, not in a second context collection. Providers never hold the auth token.

`useAutoSync` is mounted once by `App` and owns automatic retry timing, network
and foreground triggers. Screens request sync via `app/api/requestSync`; they do
not start queue engines or automatic retry timers. The coordinator shares work
per account/session and orders logbook dependencies before offline lesson
requests and signatures. Explicit logbook retry waits for any normal attempt.
Completion events are emitted centrally, after releasing the active job.

`syncFlightData`, `offlineLessons`, and `offlineSigning` retain their persistence,
idempotency, encryption, conflict and retry rules. The coordinator neither writes
nor deletes queued records. Account changes stop subsequent stages and suppress
old-session completion events. Cache downloads and screen refreshes stay with
their existing screen-level owners; a sync completion is not a second upload.
