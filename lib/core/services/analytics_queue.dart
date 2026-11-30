import 'package:hive_flutter/hive_flutter.dart';
import 'backend_analytics.dart';

class HiveAnalyticsQueue implements AnalyticsQueue {
  HiveAnalyticsQueue(this.box);
  final Box<dynamic> box;

  @override
  List<Map<String, dynamic>> read() =>
      box.values.whereType<Map>().map((e) {
        final value = Map<String, dynamic>.from(e);
        value['event'] = Map<String, dynamic>.from(value['event'] as Map);
        return value;
      }).toList()..sort(
        (a, b) => (a['event']['occurredAt'] as String).compareTo(
          b['event']['occurredAt'] as String,
        ),
      );

  @override
  Future<void> put(String id, Map<String, dynamic> value) => box.put(id, value);
  @override
  Future<void> remove(Iterable<String> ids) => box.deleteAll(ids);
}
