import 'dart:async';
import 'package:flutter_test/flutter_test.dart';
import 'package:food_delivery/core/services/backend_analytics.dart';

class MemoryQueue implements AnalyticsQueue {
  final values = <String, Map<String, dynamic>>{};
  @override
  List<Map<String, dynamic>> read() => values.values.toList();
  @override
  Future<void> put(String id, Map<String, dynamic> value) async {
    values[id] = value;
  }

  @override
  Future<void> remove(Iterable<String> ids) async {
    for (final id in ids) {
      values.remove(id);
    }
  }
}

void main() {
  const userA = '00000000-0000-4000-8000-000000000001';
  const userB = '00000000-0000-4000-8000-000000000002';
  late MemoryQueue queue;
  String? actor;
  late DateTime now;
  final requests = <Map<String, dynamic>>[];
  late AnalyticsSender sender;
  BackendAnalytics client() => BackendAnalytics(
    queue: queue,
    send: (path, body, expectedActor) async {
      requests.add({'path': path, ...body, 'expectedActor': expectedActor});
      return sender(path, body, expectedActor);
    },
    installationId: userB,
    platform: 'ANDROID',
    appVersion: '2.0.1+21',
    locale: () => 'ru',
    currentActor: () => actor,
    clock: () => now,
  );
  AnalyticsReply accept(Map<String, dynamic> body) => AnalyticsReply(
    200,
    (body['events'] as List).map((e) => e['eventId'] as String).toList(),
  );
  setUp(() {
    queue = MemoryQueue();
    actor = null;
    requests.clear();
    now = DateTime.utc(2026, 11, 29);
    sender = (_, body, _) async => accept(body);
  });

  test(
    'retains stable UUIDs across lost acknowledgements and app restart',
    () async {
      final a = client();
      await a.capture('PRODUCT_TAP', {'productId': userA});
      final id = (queue.read().single['event'] as Map)['eventId'];
      sender = (_, _, _) async => throw StateError('offline');
      await a.flush();
      expect(queue.read(), hasLength(1));
      final b = client();
      sender = (_, body, _) async => accept(body);
      await b.flush();
      expect(queue.read(), isEmpty);
      expect((requests.last['events'] as List).single['eventId'], id);
      expect(requests.last['path'], '/analytics/guest-events');
    },
  );

  test(
    'snapshots identities and never sends A observations as B or guest',
    () async {
      final a = client();
      await a.capture('APP_OPEN');
      actor = userA;
      await a.capture('CART_VIEW');
      actor = userB;
      await a.capture('CHECKOUT_START');
      await a.flush();
      expect(requests.map((r) => r['expectedActor']), [null, userB]);
      expect(queue.read(), hasLength(1));
      actor = null;
      await a.flush();
      expect(queue.read(), hasLength(1));
      actor = userA;
      await a.flush();
      expect(queue.read(), isEmpty);
      expect(requests.last['expectedActor'], userA);
    },
  );

  test(
    'rechecks identity between batches and passes expected account to HTTP',
    () async {
      actor = userA;
      final a = client();
      for (var i = 0; i < 51; i++) {
        await a.capture('SCREEN_VIEW', {'screen': 'home'});
      }
      sender = (_, body, expected) async {
        expect(expected, userA);
        actor = userB;
        return accept(body);
      };
      await a.flush();
      expect(requests, hasLength(1));
      expect(queue.read(), hasLength(1));
    },
  );

  test(
    'isolates permanent 400 failures and retains transient and old-server failures',
    () async {
      final a = client();
      await a.capture('APP_OPEN');
      await a.capture('PRODUCT_TAP', {'productId': userA});
      sender = (_, body, _) async =>
          (body['events'] as List).any((e) => e['type'] == 'PRODUCT_TAP')
          ? const AnalyticsReply(400)
          : accept(body);
      await a.flush();
      expect(queue.read(), isEmpty);
      expect(a.droppedEvents, 1);
      for (final status in [401, 404, 503]) {
        await a.capture('APP_OPEN');
        sender = (_, _, _) async => AnalyticsReply(status);
        await a.flush();
        expect(
          queue.read(),
          hasLength(
            status == 401
                ? 1
                : status == 404
                ? 2
                : 3,
          ),
        );
      }
    },
  );

  test(
    'does not overlap flushes and removes only acknowledged events',
    () async {
      final a = client();
      await a.capture('APP_OPEN');
      final pending = Completer<AnalyticsReply>();
      sender = (_, _, _) => pending.future;
      final first = a.flush();
      await Future<void>.delayed(Duration.zero);
      await a.flush();
      expect(requests, hasLength(1));
      await a.capture('CART_VIEW');
      pending.complete(accept({'events': requests.single['events']}));
      await first;
      expect(queue.read(), hasLength(1));
      expect((queue.read().single['event'] as Map)['type'], 'CART_VIEW');
    },
  );

  test(
    'expires only unsent events after 30 days and rotates idle sessions',
    () async {
      final a = client();
      await a.capture('APP_OPEN');
      final oldSession = (queue.read().first['event'] as Map)['sessionId'];
      now = now.add(const Duration(minutes: 31));
      await a.capture('CART_VIEW');
      expect(
        (queue.read().last['event'] as Map)['sessionId'],
        isNot(oldSession),
      );
      now = now.add(const Duration(days: 31));
      await a.capture('APP_OPEN');
      await a.flush();
      expect(queue.read(), isEmpty);
      expect(a.droppedEvents, 2);
    },
  );

  test(
    'bounded queue evicts oldest while serializing simultaneous captures',
    () async {
      final a = BackendAnalytics(
        queue: queue,
        send: (_, body, _) async => accept(body),
        installationId: userB,
        platform: 'IOS',
        appVersion: '1',
        locale: () => 'tk',
        currentActor: () => null,
        capacity: 2,
      );
      await Future.wait([
        a.capture('APP_OPEN'),
        a.capture('CART_VIEW'),
        a.capture('CART_CLEAR'),
      ]);
      expect(queue.read(), hasLength(2));
      expect(a.droppedEvents, 1);
      expect((queue.read().first['event'] as Map)['type'], 'CART_VIEW');
    },
  );
}
