import 'dart:async';
import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:latlong2/latlong.dart';
import 'package:food_delivery/core/data/order_repository.dart';
import 'package:food_delivery/core/localization/app_strings.dart';
import 'package:food_delivery/core/models/cart_item.dart';
import 'package:food_delivery/core/models/delivery_address.dart';
import 'package:food_delivery/core/models/delivery_slot.dart';
import 'package:food_delivery/core/models/dish.dart';
import 'package:food_delivery/core/models/order_quote.dart';
import 'package:food_delivery/core/models/order.dart';
import 'package:food_delivery/core/models/order_status.dart';
import 'package:food_delivery/core/network/api_client.dart';
import 'package:food_delivery/modules/checkout/checkout_pricing.dart';
import 'package:food_delivery/modules/checkout/delivery_time_selector.dart';
import 'package:food_delivery/modules/orders/widgets/order_delivery_window.dart';

final slot = DeliverySlot.fromJson({
  'deliveryWindowStartAt': '2026-11-29T13:00:00Z',
  'deliveryWindowEndAt': '2026-11-29T14:00:00Z',
  'preparationStartsAt': '2026-11-29T12:10:00Z',
});

class CapturingApi implements ApiClient {
  Object? body;
  String? path;
  Map<String, dynamic> reply = {};
  @override
  Future<Response<dynamic>> post(
    String path, {
    Object? data,
    bool bestEffort = false,
    String? expectedActorId,
  }) async {
    this.path = path;
    body = data;
    return Response(
      data: reply,
      statusCode: 200,
      requestOptions: RequestOptions(path: path),
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test('shows Turkmenistan 24-hour time and keeps UTC request instants', () {
    expect(slot.label, '18:00');
    expect(ashgabatTime(DateTime.parse('2026-11-29T23:30:00-05:00')), '09:30');
    expect(slot.requestFields, {
      'deliveryWindowStartAt': '2026-11-29T13:00:00.000Z',
      'deliveryWindowEndAt': '2026-11-29T14:00:00.000Z',
    });
  });
  test(
    'new API quote and creation send only the selected delivery instant',
    () async {
      final exact = DeliverySlot.fromJson({
        'scheduledDeliveryAt': slot.start.toIso8601String(),
        'deliveryWindowStartAt': slot.start.toIso8601String(),
        'deliveryWindowEndAt': slot.end.toIso8601String(),
        'preparationStartsAt': slot.preparationStartsAt.toIso8601String(),
      });
      final api = CapturingApi();
      final repository = OrderRepository(api: api);
      final items = [
        CartItem(
          dish: Dish(
            id: 'dish',
            name: 'Test',
            description: '',
            price: 10,
            categoryId: 'category',
          ),
        ),
      ];
      api.reply = {
        'subtotal': 10,
        'discount': 0,
        'discountedSubtotal': 10,
        'deliveryFee': 20,
        'total': 30,
      };
      await repository.quote(items: items, subtotal: 10, deliverySlot: exact);
      expect(
        api.body,
        containsPair('scheduledDeliveryAt', '2026-11-29T13:00:00.000Z'),
      );
      expect(api.body as Map, isNot(contains('deliveryWindowStartAt')));
      api.reply = {
        'id': 'exact-test',
        'number': 2,
        'status': 'COOKING',
        'latitude': 37.96,
        'longitude': 58.32,
        'subtotal': 10,
        'discount': 0,
        'deliveryFee': 20,
        'createdAt': '2026-11-29T04:00:00Z',
        ...exact.requestFields,
      };
      final order = await repository.place(
        items: items,
        address: const DeliveryAddress(
          district: 'Test',
          house: '',
          point: LatLng(37.96, 58.32),
        ),
        subtotal: 10,
        discount: 0,
        deliverySlot: exact,
      );
      expect(
        api.body,
        containsPair('scheduledDeliveryAt', '2026-11-29T13:00:00.000Z'),
      );
      expect(api.body as Map, isNot(contains('deliveryWindowEndAt')));
      expect(order.scheduledDeliveryAt, exact.start);
    },
  );
  for (final exact in [true, false]) {
    testWidgets(
      'order displays one delivery hour for ${exact ? 'new' : 'legacy'} responses',
      (tester) async {
        final order = CustomerOrder(
          id: 'display',
          number: 1,
          status: OrderStatus.cooked,
          items: [],
          address: const DeliveryAddress(
            district: 'Test',
            house: '',
            point: LatLng(37.96, 58.32),
          ),
          subtotal: 10,
          deliveryFee: 20,
          placedAt: DateTime.parse('2026-11-29T04:00:00Z'),
          scheduledDeliveryAt: exact ? slot.start : null,
          deliveryWindowStartAt: exact ? null : slot.start,
          deliveryWindowEndAt: slot.end,
          isPreparationPending: true,
          preparationStartsAt: slot.preparationStartsAt,
        );
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: OrderDeliveryWindow(
                order: order,
                strings: const StringsTm(),
              ),
            ),
          ),
        );
        expect(
          find.text('${const StringsTm().deliveryTimeTitle}: 18:00'),
          findsOneWidget,
        );
        expect(find.textContaining('19:00'), findsNothing);
        expect(find.textContaining('17:10'), findsNothing);
      },
    );
  }
  test(
    'expires at the preparation deadline using server time and elapsed duration',
    () {
      final data = DeliverySlots(
        serverTime: DateTime.parse('2026-11-29T12:09:00Z'),
        slots: [slot],
      );
      expect(data.available(const Duration(seconds: 59)), [slot]);
      expect(data.available(const Duration(minutes: 1)), isEmpty);
    },
  );
  test(
    'scheduled pricing uses the server night/distance quote outside a district',
    () {
      final pricing = CheckoutPricing.calculate(
        subtotal: 100,
        quote: const OrderQuote(
          subtotal: 100,
          discount: 10,
          discountedSubtotal: 90,
          deliveryFee: 45,
          total: 135,
        ),
        addressDeliveryFee: 20,
        etrapId: null,
        preferOrderQuote: true,
      );
      expect(pricing.total, 135);
      expect(pricing.deliveryFee, 45);
      expect(pricing.deliveryIsQuoted, isTrue);
    },
  );
  test(
    'quote and order send the same selected window; ASAP omits it and old responses remain readable',
    () async {
      final api = CapturingApi();
      final repository = OrderRepository(api: api);
      final items = [
        CartItem(
          dish: Dish(
            id: 'dish',
            name: 'Test',
            description: '',
            price: 10,
            categoryId: 'category',
          ),
        ),
      ];
      api.reply = {
        'subtotal': 10,
        'discount': 0,
        'discountedSubtotal': 10,
        'deliveryFee': 20,
        'total': 30,
      };
      await repository.quote(items: items, subtotal: 10, deliverySlot: slot);
      expect(
        api.body,
        containsPair(
          'deliveryWindowStartAt',
          slot.requestFields['deliveryWindowStartAt'],
        ),
      );
      api.reply = {
        'id': 'local-test',
        'number': 1,
        'status': 'COOKING',
        'latitude': 37.96,
        'longitude': 58.32,
        'subtotal': 10,
        'discount': 0,
        'deliveryFee': 20,
        'createdAt': '2026-11-29T04:00:00Z',
        ...slot.requestFields,
        'preparationStartsAt': slot.preparationStartsAt.toIso8601String(),
        'isPreparationPending': true,
      };
      final order = await repository.place(
        items: items,
        address: const DeliveryAddress(
          district: 'Test',
          house: '',
          point: LatLng(37.96, 58.32),
        ),
        subtotal: 10,
        discount: 0,
        deliverySlot: slot,
        idempotencyKey: 'same-attempt',
      );
      expect(
        api.body,
        containsPair(
          'deliveryWindowEndAt',
          slot.requestFields['deliveryWindowEndAt'],
        ),
      );
      expect(order.isPreparationPending, isTrue);
      expect(order.deliveryWindowStartAt, slot.start);
      api.reply.removeWhere(
        (key, _) =>
            key.startsWith('deliveryWindow') ||
            key == 'preparationStartsAt' ||
            key == 'isPreparationPending',
      );
      final old = await repository.place(
        items: items,
        address: const DeliveryAddress(
          district: 'Test',
          house: '',
          point: LatLng(37.96, 58.32),
        ),
        subtotal: 10,
        discount: 0,
      );
      expect((api.body as Map).containsKey('deliveryWindowStartAt'), isFalse);
      expect(old.deliveryWindowStartAt, isNull);
      expect(old.isPreparationPending, isFalse);
    },
  );
  testWidgets('chooses a future hour and can return to ASAP', (tester) async {
    DeliverySlot? selected;
    bool? valid;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: StatefulBuilder(
            builder: (context, update) => DeliveryTimeSelector(
              basketKey: 'basket',
              loadSlots: () async => DeliverySlots(
                serverTime: DateTime.parse('2026-11-29T04:00:00Z'),
                slots: [slot],
              ),
              value: selected,
              onChanged: (value) => update(() => selected = value),
              onValidityChanged: (value) => valid = value,
              strings: const StringsTm(),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('delivery-time-field')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('18:00').last);
    await tester.pumpAndSettle();
    expect(selected?.start, slot.start);
    expect(valid, isTrue);
    expect(
      find.text(const StringsTm().deliveryPreparationAt('17:10')),
      findsNothing,
    );
    await tester.tap(find.byKey(const ValueKey('delivery-time-field')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(const StringsTm().deliveryAsap).last);
    await tester.pumpAndSettle();
    expect(selected, isNull);
    await tester.pumpWidget(const SizedBox.shrink());
  });
  testWidgets(
    'ignores an older basket response and marks a selected unavailable window invalid',
    (tester) async {
      final oldRequest = Completer<DeliverySlots>();
      final newRequest = Completer<DeliverySlots>();
      bool? valid;
      Widget screen(String basket, Future<DeliverySlots> Function() load) =>
          MaterialApp(
            home: Scaffold(
              body: DeliveryTimeSelector(
                basketKey: basket,
                loadSlots: load,
                value: slot,
                onChanged: (_) {},
                onValidityChanged: (value) => valid = value,
                strings: const StringsTm(),
              ),
            ),
          );
      await tester.pumpWidget(screen('old', () => oldRequest.future));
      await tester.pumpWidget(screen('new', () => newRequest.future));
      newRequest.complete(
        DeliverySlots(
          serverTime: DateTime.parse('2026-11-29T12:11:00Z'),
          slots: [],
        ),
      );
      await tester.pumpAndSettle();
      oldRequest.complete(
        DeliverySlots(
          serverTime: DateTime.parse('2026-11-29T04:00:00Z'),
          slots: [slot],
        ),
      );
      await tester.pumpAndSettle();
      expect(valid, isFalse);
      expect(find.text(const StringsTm().deliverySlotExpired), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );
}
