# A7-tagam 2.0.3 (23)

Release source is versioned by pubspec.yaml. Android and iOS use the production
API https://a7-tagam.com.tm/api/v1/ with mock data disabled.

This source includes fractional loyalty values and wallet refreshes, single-hour
same-day delivery selection, delivery-hour-only order cards, and the current
customer analytics, checkout, rating and product-detail updates. Loyalty is
credited after delivery; staff wallet permissions remain backend-owned.

Release preparation passed Flutter analysis and all 63 tests (one explicit local
integration case skipped). The release was validated with Flutter 3.50.0 / Dart
3.14.0; iOS packaging uses Xcode 27.2. Signing properties, keystores, authentication
sessions and generated artifacts remain outside Git.

The signed Android AAB and iOS archive/IPA are generated from the pushed source.
Uploading an iOS build to App Store Connect does not publish it on the App Store.
Store submission/review status is tracked separately from source versioning.
