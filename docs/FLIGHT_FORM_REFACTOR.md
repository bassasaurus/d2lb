# Flight form boundaries

FlightForm remains the shared create/update coordinator. It owns aircraft loading,
date selection, draft completion, save/error handling, and the existing entry
preparation before calling the supplied save method. That method still controls
local saving and queuing for sync; this refactor does not change storage or the
Aircraft → Tailnumbers → Flights synchronization sequence.

The extracted modules are:

- `app/forms/flightSchema.mjs`: the existing Yup schema and its field-specific
  feedback, using the existing role/device/launch/airport helpers. The airport
  check remains a live ref, so asynchronous results are read when validating.
- `flightForm/SimulatorFields.js`: device/program/ATD and training-credit inputs.
- `flightForm/DurationFields.js`: duration and the existing add-leg/undo controls.
- `flightForm/useDurationLegs.js`: per-form leg history and reset state.
- `flightForm/ExperienceFields.js`: role controls, landings, instrument and night
  inputs and their existing warnings.
- `flightForm/ApproachFields.js`: the same four possible approach rows, expressed
  as a keyed iteration. Add/remove writes retain their original field paths.
- `flightForm/styles.js`: the original shared styles.

Form layout, field names, test IDs, placeholders, save callbacks, calendar
behavior, and draft ownership remain unchanged. In particular, hidden leg entry
still reserves its layout space, manual duration edits clear leg undo, and undo
removes the newest addition first. Draft-resumed approach visibility and the
four-row limit remain unchanged. Extra imported approach data is not truncated
by this refactor.

Django remains authoritative for currency calculations and qualifying full-stop
validation. Existing client-side feedback is retained; no regulatory rule or API
contract is added.

## Evidence

- All 398 Node tests pass, including schema and real presentational-component
  callback tests for the extracted sections. The section tests use the actual
  JSX with native leaf controls stubbed, rather than a native screen renderer.
- A separate comparison against the pre-refactor schema matched all 150 cases
  across ordinary flights, simulators, glider capability, new/historical records,
  required fields and numeric boundaries.
- React Hooks lint and both iOS/Android Expo exports pass.
- This session's CoreSimulator connection is refused. A Mac Terminal native run
  (`063641c269b4`) launched successfully and authenticated, but the iOS Passwords
  save sheet blocked the first scenario before flight entry. The runner now
  enables its existing dismissal fallback for every scenario on the inspected
  dedicated iPhone 17 / iOS 27.2 device. A rerun is required; native flight-form
  verification remains outstanding.

The completed Hooks lint changes are the parent commit, so this branch's diff
contains the form refactor, its tests and native-runner prompt handling. No mobile binary was built or
installed by this refactor.
