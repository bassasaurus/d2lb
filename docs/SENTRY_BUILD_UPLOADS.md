# Source maps for every native release build

The Expo Sentry plugin and Sentry Metro configuration produce and upload maps from the same native build that creates the signed app. Android uploads the composed Hermes map; iOS uses the Sentry Xcode bundle phase. Do not rebuild bundles separately for upload or reuse maps from a previous build.

Every EAS build runs `scripts/check-sentry-build.mjs` before dependency installation. Non-development-client builds stop if the private Sentry token is missing, automatic upload is disabled, upload failures are allowed, the destination project is overridden, or release/dist overrides could attach stale build identifiers. Native plugin upload failures then stop the release build. Development clients do not need release uploads.

Local releases must use `scripts/with-sentry` (or the existing local iOS build launcher), which reads the private mode-600 credential file. Cloud builds require `SENTRY_AUTH_TOKEN` in the private EAS build environment; never put it in an EXPO_PUBLIC variable, app config, or Git. Production, TestFlight, beta, and preview profiles require uploads. The check is read-only and never prints the token.

For each release, retain the native build log and confirm its Source Map Upload Report includes the app version, native build number, and matching bundle/map debug IDs. Upload before store submission. The existing native hooks derive release and dist from that build, so no manual version update is needed.

A successful upload does not alone prove symbolication. After installing a new release, use the existing controlled Sentry verification action and confirm a fresh event has original file/function/line information. Old JavaScript events do not become readable retroactively. If a new event is unreadable despite a successful upload, investigate debug-ID or bundle-path matching rather than uploading unrelated maps.

References: [Sentry Expo source maps](https://docs.sentry.io/platforms/react-native/guides/expo/sourcemaps/uploading/expo/) and [EAS build lifecycle hooks](https://docs.expo.dev/build-reference/npm-hooks/).
