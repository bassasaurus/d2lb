# Mobile integration verification — December 1, 2026

This change combines the pending device-session/logout and offline-sync work,
React Hooks lint fixes, flight-form refactor and data validation, and local iOS
signing tools. It incorporates current main without changing its 0.21.2 version
metadata. Endorsement navigation remains excluded from mobile.

## Focused verification

At the user's request, verification for this merge is limited to affected areas:

- 224 Node tests across 32 selected test files: authentication/revocation,
  storage/sync, flight and aircraft forms, roles, duration/landings, simulator
  entry, drafts, hook lint, signing preflight, and release metadata.
- Nine screen-test tooling unit tests; no simulator/device screen-test run.
- ESLint on changed JavaScript modules.
- Application version consistency and local-build runner Bash syntax.

All checks passed. The broad automatic GitHub mobile-check/release workflows are
explicitly skipped for this merge, as requested; workflow definitions and future
normal CI behavior are unchanged.

## Earlier native verification

The combined application source was built and installed on the Pixel as
0.21.1 (46), with device-session registration verified against production. The
iOS build 0.21.1 (23) was submitted to TestFlight. Local iOS signing was subsequently
verified by building 0.21.1 (24) in Mac Terminal and checking its exported app with
codesign --verify --deep --strict. Build 24 was not uploaded to TestFlight.
