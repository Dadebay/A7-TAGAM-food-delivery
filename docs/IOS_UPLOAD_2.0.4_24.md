# iOS 2.0.4 (24) upload — 2026-12-02

Apple accepted the App Store Connect upload at **14:25:20 Asia/Ashgabat**.
Xcode returned `Upload succeeded.`, `Uploaded Runner` and
`** EXPORT SUCCEEDED **` with exit code 0.

- Bundle ID: `com.gurbanov.alowalow`.
- Marketing version: `2.0.4`; build number: `24`.
- Team: `V793RH49BX`; App Store distribution, production push entitlement and
  disabled debugging verified. Automatic build-number management was disabled.
- Source: `41379b90279bfdb000058c165dff8ae27efad912`, the same source snapshot
  as the Android 2.0.4 (24) AAB. Flutter 3.50.0 / Dart 3.14.0 / Xcode 27.2.
- IPA: 67,470,478 bytes; SHA-256
  `4f5967bc79ebf66fb03362fec96d4b28b5daaa3d0672fdb1302c5b0cfb73172e`.
- Archive/IPA version, device platform, provisioning profile, signature and ZIP
  CRC checks passed before upload. Common Flutter analysis and tests are
  recorded in `RELEASE_2.0.4_24.md`.

Recovery artifacts are retained locally under
`build/ios/archive/A7-TAGAM-2.0.4-24.xcarchive`,
`build/releases/2.0.4-24/a7-tagam-2.0.4-24.ipa` and
`build/ios/distribution/2.0.4-24/`. The private upload receipt/log records Apple's
acceptance. Credentials, provisioning data and artifacts remain outside Git.

## Non-blocking warnings and scope

Apple reported missing vendor dSYMs for `FirebaseAnalytics.framework`,
`GoogleAdsOnDeviceConversion.framework`, `GoogleAppMeasurement.framework` and
`GoogleAppMeasurementIdentitySupport.framework`. These warnings did not prevent
upload acceptance; symbolication inside those SDKs can be limited.
Flutter also reported the existing default launch-image asset warning.

This operation uploaded the build; it did not submit an App Store review or
publish a public store release. Subsequent Apple processing was not separately
verified. No backend version policy or production application data changed.
