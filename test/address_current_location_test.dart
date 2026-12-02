import 'package:flutter_test/flutter_test.dart';
import 'package:latlong2/latlong.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:food_delivery/core/data/address_repository.dart';
import 'package:food_delivery/core/services/geocoding_service.dart';
import 'package:food_delivery/core/services/location_service.dart';
import 'package:food_delivery/modules/checkout/address_provider.dart';

class _FakeLocation extends LocationService {
  _FakeLocation(this.point) : super();
  final LatLng? point;
  @override
  Future<LatLng?> fetch() async => point;
}

class _FakeGeocoder implements GeocodingService {
  _FakeGeocoder(this.line);
  final String? line;
  @override
  Future<String?> reverseGeocode(LatLng point) async => line;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _NoRepository implements AddressRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  AddressProvider build() => AddressProvider(repository: _NoRepository());

  setUp(() => SharedPreferences.setMockInitialValues({}));

  test(
    'the phone position becomes the address with its geocoded line',
    () async {
      final provider = build();
      final ok = await provider.useCurrentLocation(
        location: _FakeLocation(const LatLng(37.95, 58.38)),
        geocoder: _FakeGeocoder('Parahat 7,  Görogly köçesi'),
      );
      expect(ok, isTrue);
      expect(provider.isCurrentLocation, isTrue);
      expect(provider.address!.district, 'Parahat 7, Görogly köçesi');
      expect(provider.address!.point, const LatLng(37.95, 58.38));
      expect(provider.locating, isFalse);
    },
  );

  test('coordinates stand in when the geocoder has no line', () async {
    final provider = build();
    await provider.useCurrentLocation(
      location: _FakeLocation(const LatLng(37.95, 58.38)),
      geocoder: _FakeGeocoder(null),
    );
    expect(provider.address!.district, '37.95000, 58.38000');
  });

  test('no fix leaves the existing address untouched', () async {
    final provider = build();
    final ok = await provider.useCurrentLocation(
      location: _FakeLocation(null),
      geocoder: _FakeGeocoder('x'),
    );
    expect(ok, isFalse);
    expect(provider.address, isNull);
    expect(provider.isCurrentLocation, isFalse);
  });
}
