import 'dart:async';
import '../utils/uuid_v4.dart';

/// Storage and HTTP seams keep retry/identity behaviour testable without Firebase.
abstract interface class AnalyticsQueue {
  List<Map<String, dynamic>> read();
  Future<void> put(String id, Map<String, dynamic> value);
  Future<void> remove(Iterable<String> ids);
}

class AnalyticsReply {
  const AnalyticsReply(this.status, [this.acceptedEventIds = const []]);
  final int status;
  final List<String> acceptedEventIds;
}

typedef AnalyticsSender =
    Future<AnalyticsReply> Function(
      String path,
      Map<String, dynamic> body,
      String? expectedActorId,
    );

class BackendAnalytics {
  BackendAnalytics({
    required this.queue,
    required this.send,
    required this.installationId,
    required this.platform,
    required this.appVersion,
    required this.locale,
    required this.currentActor,
    DateTime Function()? clock,
    this.capacity = 5000,
  }) : _clock = clock ?? DateTime.now;

  final AnalyticsQueue queue;
  final AnalyticsSender send;
  final String installationId, platform, appVersion;
  final String Function() locale;
  final String? Function() currentActor;
  final DateTime Function() _clock;
  final int capacity;
  String _sessionId = uuid();
  DateTime? _lastActivity;
  Timer? _timer;
  bool _flushing = false;
  Future<void> _writes = Future.value();
  int droppedEvents = 0;

  static String uuid() => uuidV4();

  void start() {
    _timer ??= Timer.periodic(
      const Duration(seconds: 30),
      (_) => unawaited(flush()),
    );
    unawaited(capture('APP_OPEN'));
    unawaited(flush());
  }

  void resume() {
    unawaited(capture('APP_OPEN'));
    unawaited(flush());
  }

  Future<void> capture(String type, [Map<String, dynamic> fields = const {}]) {
    // Snapshot identity before any async work or account switch.
    final now = _clock().toUtc();
    if (_lastActivity != null &&
        now.difference(_lastActivity!) >= const Duration(minutes: 30)) {
      _sessionId = uuid();
    }
    _lastActivity = now;
    final id = uuid();
    final entry = <String, dynamic>{
      'actorId': currentActor(),
      'platform': platform,
      'appVersion': appVersion,
      'locale': locale(),
      'event': <String, dynamic>{
        'eventId': id,
        'sessionId': _sessionId,
        'type': type,
        'occurredAt': now.toIso8601String(),
        ...fields,
      },
    };
    // Serialize disk writes, including eviction, rather than rewriting a shared
    // preferences blob from several taps at once. Errors never reach the UI.
    _writes = _writes
        .then((_) async {
          final all = queue.read();
          if (all.length >= capacity) {
            final excess = all
                .take(all.length - capacity + 1)
                .map(_id)
                .toList();
            await queue.remove(excess);
            droppedEvents += excess.length;
          }
          await queue.put(id, entry);
        })
        .catchError((Object _) {
          droppedEvents++;
        });
    return _writes;
  }

  static String _id(Map<String, dynamic> e) =>
      (e['event'] as Map)['eventId'] as String;

  Future<void> flush() async {
    if (_flushing) return;
    _flushing = true;
    try {
      await _writes;
      final now = _clock().toUtc();
      final entries = queue.read();
      final expired = entries
          .where((e) {
            final at = DateTime.tryParse(
              (e['event'] as Map)['occurredAt'] as String? ?? '',
            );
            return at == null || now.difference(at) >= const Duration(days: 30);
          })
          .map(_id)
          .toList();
      if (expired.isNotEmpty) {
        await queue.remove(expired);
        droppedEvents += expired.length;
      }
      final actor = currentActor();
      final ready = queue
          .read()
          .where((e) => e['actorId'] == null || e['actorId'] == actor)
          .toList();
      // Bound each background pass to four batches. More waits for the next tick.
      for (var pass = 0; pass < 4 && ready.isNotEmpty; pass++) {
        final first = ready.first;
        final selected = ready
            .where(
              (e) =>
                  e['actorId'] == first['actorId'] &&
                  e['locale'] == first['locale'] &&
                  e['appVersion'] == first['appVersion'],
            )
            .take(50)
            .toList();
        // Auth may change while an earlier batch is in flight. Never send an old
        // account's observations under the new account's bearer token.
        if (first['actorId'] != null && first['actorId'] != currentActor()) {
          break;
        }
        final path = first['actorId'] == null
            ? '/analytics/guest-events'
            : '/analytics/events';
        final body = <String, dynamic>{
          'schemaVersion': 1,
          'installationId': installationId,
          'platform': first['platform'],
          'appVersion': first['appVersion'],
          'locale': first['locale'],
          'events': selected.map((e) => e['event']).toList(),
        };
        final reply = await send(path, body, first['actorId'] as String?);
        if (reply.status == 400) {
          // Isolate a stale/deleted reference so it cannot poison valid events.
          // Never drop an entire batch merely because one event was rejected.
          for (final entry in selected) {
            if (entry['actorId'] != null &&
                entry['actorId'] != currentActor()) {
              return;
            }
            final single = await send(path, {
              ...body,
              'events': [entry['event']],
            }, entry['actorId'] as String?);
            if (single.status == 400) {
              await queue.remove([_id(entry)]);
              droppedEvents++;
            } else if (single.status == 200 &&
                single.acceptedEventIds.contains(_id(entry))) {
              await queue.remove([_id(entry)]);
            } else {
              return;
            }
          }
        } else if (reply.status == 200) {
          final ids = selected
              .map(_id)
              .where(reply.acceptedEventIds.contains)
              .toList();
          await queue.remove(ids);
          if (ids.length != selected.length) return;
        } else {
          return;
        } // 401, old server 404, 5xx: retain for retry.
        final sent = selected.map(_id).toSet();
        ready.removeWhere((e) => sent.contains(_id(e)));
      }
    } catch (_) {
      // Offline, timeout, disk failure: the durable queue remains for retry.
    } finally {
      _flushing = false;
    }
  }

  Future<void> dispose() async {
    _timer?.cancel();
    _timer = null;
    await _writes;
  }
}
