# Native mobile sign-in

This branch adds native Sign in with Apple on iOS and Google Credential Manager on Android. Email/password sign-in is retained for existing accounts. New provider accounts confirm first/last name and explicitly accept Terms before creation. Existing linked identities sign in directly. Matching email alone never links accounts; existing email owners sign in normally and connect the provider on the website.

The app calls `/api/mobile/auth/challenge/`, obtains a provider-signed identity token containing that nonce, then posts to `/api/mobile/auth/provider/`. Django verifies RS256, provider keys, issuer, audience, expiry, subject and nonce. A database lock consumes each five-minute challenge once. Only nonce hashes are stored; provider credentials are never persisted. The existing allauth signup adapter/signals supply profile, totals, verified email, access rules, enrollment and notices. Device sessions and post-login refresh use the existing offline-safe installation flow.

## Configuration before live testing

- Apply Django migration `api.0009_mobile_social_challenge` before releasing this mobile version.
- `MOBILE_APPLE_CLIENT_ID` defaults to the existing `com.direct2lobook.mobile` bundle ID. Enable Sign in with Apple for that App ID and use the correct provisioning profile. Confirm the website Services ID and native App ID are grouped appropriately so existing Apple accounts retain the same provider subject.
- `MOBILE_GOOGLE_CLIENT_ID` is the public **web/server** OAuth client ID, not a secret or Android client ID. When unset, the API uses the sole Google SocialApp client ID; missing or ambiguous configuration fails closed.
- Register the existing Android package and its development/upload and Play App Signing SHA-1 fingerprints in the same Google Cloud OAuth project as that web client. Confirm the OAuth consent screen allows intended testers/users. Existing Firebase messaging credentials do not prove this OAuth setup is complete.
- Google uses `react-native-nitro-google-signin` with an explicit web client ID and server nonce, with no extra Google API scopes. iOS autolinking for that package is disabled because iOS uses Apple. No Firebase Authentication service is introduced.
- Expo Go renders a provider preview that explains a development build is required when tapped. Its app identity is different, and Google needs native code. A signed development build is required to test actual provider accounts. No provider-token verification bypass or mock production login exists.

## Verification

Automated tests use signed synthetic RSA tokens and exercise both providers, explicit signup confirmation, existing linked users, verified email, existing-email collisions, disabled accounts, audience/issuer/nonce/signature failures, expiration/replay, rate limits, diagnostics redaction, cancellation, duplicate taps and session installation. Real-device checks remain: Google and Apple existing/new users, Apple Hide My Email, provider cancellation, name supplied only on first authorization, expired challenge retry, existing web account linking, and restored login with offline edits intact. Never perform these using a personal account without the user's participation.

Production release requires deploying these APIs and applying the challenge migration before the mobile update is released. Native prompts were verified; complete provider signup remains unverified because the manual Google test stopped before two-factor authentication and the simulator has no Apple Account.

## Provider settings reviewed on December 17, 2026

- Apple native App ID `com.direct2lobook.mobile` has Sign in with Apple enabled as a primary App ID. Website Services ID `com.direct2logbook.web` is grouped with that same App ID. No Apple configuration changes were required.
- Google Auth Platform project `direct2logbook` (37495931571) has an External, In production audience. The existing web client remains the token audience. An approved Android client was added for the existing package and upload-key SHA-1 `B9:1D:0B:88:E1:F5:CC:78:6B:70:03:C8:BF:0C:02:44:5C:38:FA:89`.
- Both platforms use standard development clients for Metro live reload. EAS injects the configured upload signing key into Android debug builds too; a release-mode override is not required for Google OAuth. The first self-contained Android test APK remains an earlier artifact. The approved Google Play client was registered for the Play signing SHA-1 0D:74:C5:AE:A5:0D:3F:0C:F9:D8:8D:39:22:47:16:EF:F2:10:76:23 (client ID 37495931571-aeuqbqqkdbrq0vk04dkt1hpgqdj3upah.apps.googleusercontent.com).
- The Android development network policy permits HTTP only to localhost, 127.0.0.1 and the emulator host 10.0.2.2. Other hosts retain HTTPS requirements; store profiles do not include this plugin.
- Development builds omit dotenv loading and retain the emulator/simulator local API defaults. They do not deploy Django or submit to either store.

Interrupted provider activity recovery: native authentication now has a four-minute deadline, below the server challenge lifetime, and a Cancel Sign-In action. Canceling discards the wait and ignores late native proofs before any token submission. Focused tests cover timeout, cancellation, late responses and retry. Development Android Gradle memory is bounded at 4 GiB heap / 1536 MiB metadata to avoid the observed metadata-GC loop; store profiles are unchanged.
