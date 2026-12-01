# Local signed iOS builds on this Mac

Run signed local iOS builds in **Mac Terminal**:

```sh
./scripts/build-ios-local --setup --check-only
./scripts/build-ios-local --non-interactive --output /absolute/path/D2LB.ipa
```

The first command installs Fastlane and CocoaPods through Homebrew if needed,
then checks Keychain access and the local toolchain. Homebrew's binary directory
is preferred over the older system-Ruby CocoaPods wrapper. The existing
`.local-node-path` remains supported for Node 24.

The build runner keeps the existing Sentry credential loader and the TestFlight
build profile. It creates a local signed archive only; it does not automatically
upload a duplicate to TestFlight. Existing Apple signing credentials continue to
come from Expo's managed credentials service.

## Verified cause

The identical `/usr/bin/security create-keychain` operation fails with exit 50
inside the restricted Codex execution session, both in the macOS temporary folder
and in a temporary subdirectory of ~/Library/Keychains. It reports:

> The specified keychain could not be found.

The user ran the same empty-keychain creation/deletion check in Mac Terminal;
both creation and cleanup passed. This establishes a session-specific access
problem rather than a broken login keychain or an invalid signing certificate.
Creating an empty keychain does not use signing certificates.

File permissions do not resolve this observed difference. This workflow does not
change the login/default keychain, certificate ACLs, macOS security policy, or
Codex sandbox settings.

## Preflight and safety

`scripts/ios-signing-preflight.mjs` first creates and deletes an empty private
keychain at a unique temporary path. It then checks Xcode, Fastlane and CocoaPods.
Failure stops the runner before EAS credentials are downloaded or its remote
build number is incremented. The temporary password is never printed. If macOS
rejects deletion, the runner reports its own empty test keychain path for cleanup
instead of silently removing the backing file.

The preflight's automated tests cover successful cleanup, denied creation,
password redaction, failed deletion, missing tools and unsupported hosts.

Expo documents the local build prerequisites and separate local credential
handling here:

- https://docs.expo.dev/build-reference/local-builds/
- https://docs.expo.dev/build-reference/ios-builds/
