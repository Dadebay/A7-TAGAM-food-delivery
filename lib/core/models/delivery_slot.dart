/// Instants are server-owned; display always uses Turkmenistan time (UTC+5).
class DeliverySlot {
  const DeliverySlot({
    required this.start,
    required this.end,
    required this.preparationStartsAt,
    this.usesExactTime = false,
  });
  final DateTime start;
  final DateTime end;
  final DateTime preparationStartsAt;
  final bool usesExactTime;
  String get key => start.toUtc().toIso8601String();
  String get label => ashgabatTime(start);
  factory DeliverySlot.fromJson(Map<String, dynamic> json) => DeliverySlot(
    start: DateTime.parse(
      (json['scheduledDeliveryAt'] ?? json['deliveryWindowStartAt']) as String,
    ),
    end: DateTime.parse(json['deliveryWindowEndAt'] as String),
    preparationStartsAt: DateTime.parse(json['preparationStartsAt'] as String),
    usesExactTime: json['scheduledDeliveryAt'] != null,
  );
  Map<String, String> get requestFields => usesExactTime
      ? {'scheduledDeliveryAt': start.toUtc().toIso8601String()}
      : {
          'deliveryWindowStartAt': start.toUtc().toIso8601String(),
          'deliveryWindowEndAt': end.toUtc().toIso8601String(),
        };
}

class DeliverySlots {
  const DeliverySlots({required this.serverTime, required this.slots});
  final DateTime serverTime;
  final List<DeliverySlot> slots;
  factory DeliverySlots.fromJson(Map<String, dynamic> json) => DeliverySlots(
    serverTime: DateTime.parse(json['serverTime'] as String),
    slots: (json['slots'] as List<dynamic>)
        .map((slot) => DeliverySlot.fromJson(slot as Map<String, dynamic>))
        .toList(),
  );
  List<DeliverySlot> available(Duration elapsed) {
    final now = serverTime.add(elapsed);
    return slots
        .where((slot) => slot.preparationStartsAt.isAfter(now))
        .toList();
  }
}

String ashgabatTime(DateTime instant) {
  final time = instant.toUtc().add(const Duration(hours: 5));
  return '${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}';
}
