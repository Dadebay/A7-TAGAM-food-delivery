# A7-tagam Android 2.0.4 (24)

Prepared on 2026-12-02 from an isolated snapshot of the current application
source. This includes the current checkout/address search, current-location and
saved-address selection changes, plus the updated optional-update sheet.
Shared source files were unchanged during verification and packaging.

Production API: `https://a7-tagam.com.tm/api/v1/`; mock data is disabled by
default. No local API override was passed to the Android release build.

Verification:

- Flutter analysis: no issues.
- Standalone Flutter suite: 66 passed; the opt-in live rating case is separate.
- Focused local API integration: six passed, zero skipped, including that real
  Flutter/API/PostgreSQL rating case. Only the isolated test database/Redis were
  used; production orders/settings were not changed.
- Signed release AAB build passed using Flutter 3.50.0 / Dart 3.14.0.
- Bundletool 1.18.3 validation, manifest version/package checks and ZIP CRC
  checks passed. JAR signature verified and its certificate matches the prior
  2.0.3 (23) upload certificate.

Build with the regular `flutter build appbundle --release` flow after tests.
The initial `--no-pub` attempt retained the test plugin registrant; running the
regular release flow regenerated it without the development-only integration
plugin. No generated Java source or SDK code was edited.

Artifact: `a7-tagam-2.0.4-24.aab`, 107,064,180 bytes.
SHA-256: `e9c50e49d9a6ed5c4497bce83b8ac8f82054dead05c4f5bc1709cf3acc9e657b`.
Package: `com.gurbanov.alowalow`; versionName `2.0.4`; versionCode `24`;
min SDK 24; target SDK 36; release is not debuggable. ABIs: arm64-v8a,
armeabi-v7a and x86_64.

The bundle is ready for manual Google Play upload. This task did not upload or
publish a Play release, change production version policies, or build/submit iOS.
Keystore/signing properties, tokens and generated artifacts stay outside Git.
