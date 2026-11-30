import 'dart:io';
import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:hive_ce/hive.dart' as cache_hive;
import 'package:food_delivery/core/services/analytics_queue.dart';
import 'package:food_delivery/core/services/backend_analytics.dart';
import 'package:food_delivery/core/network/api_client.dart';

class RecordingAdapter implements HttpClientAdapter {
  int requests = 0;
  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests++;
    return ResponseBody.fromString(
      '{}',
      401,
      headers: {
        Headers.contentTypeHeader: ['application/json'],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late Directory dir;
  setUp(() async {
    dir = await Directory.systemTemp.createTemp('a7-analytics-');
    Hive.init(dir.path);
    cache_hive.Hive.init(dir.path);
  });
  tearDown(() async {
    await Hive.close();
    await cache_hive.Hive.close();
    await dir.delete(recursive: true);
  });

  test('Hive queue survives closing and reopening the on-disk box', () async {
    var box = await Hive.openBox<dynamic>('analytics');
    final transport = BackendAnalytics(
      queue: HiveAnalyticsQueue(box),
      send: (_, _, _) async => const AnalyticsReply(503),
      installationId: BackendAnalytics.uuid(),
      platform: 'ANDROID',
      appVersion: '2.0.1+21',
      locale: () => 'ru',
      currentActor: () => null,
    );
    await transport.capture('PRODUCT_TAP', {
      'productId': BackendAnalytics.uuid(),
    });
    final saved = HiveAnalyticsQueue(box).read().single;
    await box.close();
    box = await Hive.openBox<dynamic>('analytics');
    expect(HiveAnalyticsQueue(box).read().single, saved);
    expect(
      (HiveAnalyticsQueue(box).read().single['event'] as Map)['type'],
      'PRODUCT_TAP',
    );
  });

  test(
    'background 401 never refreshes auth and switched-account request never leaves client',
    () async {
      const userA = '00000000-0000-4000-8000-000000000001';
      const userB = '00000000-0000-4000-8000-000000000002';
      final api = ApiClient();
      final adapter = RecordingAdapter();
      api.raw.httpClientAdapter = adapter;
      var refreshes = 0;
      api.onUnauthorized = () async {
        refreshes++;
        return true;
      };
      String token(String id) =>
          'header.${base64Url.encode(utf8.encode(jsonEncode({'sub': id})))}.signature';
      api.token = token(userA);
      final response = await api.post(
        '/analytics/events',
        data: {},
        bestEffort: true,
        expectedActorId: userA,
      );
      expect(response.statusCode, 401);
      expect(refreshes, 0);
      expect(adapter.requests, 1);
      api.token = token(userB);
      await expectLater(
        api.post(
          '/analytics/events',
          data: {},
          bestEffort: true,
          expectedActorId: userA,
        ),
        throwsA(isA<DioException>()),
      );
      expect(adapter.requests, 1);
      expect(refreshes, 0);
      api.raw.close(force: true);
    },
  );
}
