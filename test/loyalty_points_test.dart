import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:food_delivery/core/data/catalog_repository.dart';
import 'package:food_delivery/core/data/loyalty_repository.dart';
import 'package:food_delivery/core/data/order_repository.dart';
import 'package:food_delivery/core/localization/app_strings.dart';
import 'package:food_delivery/core/models/order_quote.dart';
import 'package:food_delivery/core/network/api_client.dart';
import 'package:food_delivery/core/utils/formatters.dart';
import 'package:food_delivery/modules/orders/order_provider.dart';

class ReplyApi implements ApiClient {
  Object? reply;
  final Map<String, Object?> replies = {};

  @override
  Future<Response<dynamic>> get(
    String path, {
    Map<String, dynamic>? query,
  }) async => Response(
    data: replies.containsKey(path) ? replies[path] : reply,
    statusCode: 200,
    requestOptions: RequestOptions(path: path),
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test(
    'catalog retains fractional per-unit points for fixed and variant dishes',
    () async {
      final api = ReplyApi()
        ..reply = [
          for (final type in ['FIXED', 'VARIANT'])
            {
              'id': type,
              'name': 'Dish',
              'price': 10,
              'categoryId': 'category',
              'pricingType': type,
              'loyaltyPoints': 0.65,
            },
        ];
      final dishes = await CatalogRepository(api: api).dishes();
      expect(dishes.map((dish) => dish.loyaltyPoints), [0.65, 0.65]);
    },
  );

  test(
    'quote retains server line totals, earned points and fractional balance',
    () {
      final quote = OrderQuote.fromJson({
        'subtotal': 30,
        'discount': 0,
        'discountedSubtotal': 30,
        'deliveryFee': 15,
        'total': 45,
        'loyaltyPointsEarned': 1.95,
        'pointsBalance': 0.65,
        'loyaltyPointsSpent': 0,
        'items': [
          {'productId': 'dish', 'quantity': 3, 'loyaltyPoints': 1.95},
        ],
      });
      expect(quote.loyaltyPointsEarned, 1.95);
      expect(quote.items.single.loyaltyPoints, 1.95);
      expect(quote.pointsBalance, 0.65);
      expect(quote.loyaltyPointsSpent, 0);
      expect(OrderQuote.estimate(subtotal: 10).loyaltyPointsEarned, isNull);
    },
  );

  test('saved order retains its fractional earned snapshot', () async {
    final api = ReplyApi()
      ..reply = {
        'id': 'order',
        'number': 1,
        'status': 'DELIVERED',
        'items': [],
        'latitude': 37.95,
        'longitude': 58.38,
        'subtotal': 30,
        'deliveryFee': 15,
        'discount': 0,
        'createdAt': '2026-11-30T00:00:00Z',
        'loyaltyPointsEarned': 1.95,
      };
    expect(
      (await OrderRepository(api: api).order('order')).loyaltyPointsEarned,
      1.95,
    );
  });

  test(
    'wallet preserves small credits and negative cancellation entries',
    () async {
      final api = ReplyApi()
        ..reply = {
          'pointsBalance': 0.65,
          'entries': [
            {'kind': 'EARN', 'points': 0.65},
            {'kind': 'REVERSE_EARN', 'points': -1.95},
          ],
        };
      final account = await LoyaltyRepository(api: api).me();
      expect(account.pointsBalance, 0.65);
      expect(account.entries.map((entry) => entry.points), [0.65, -1.95]);
      expect(const StringsTm().pointsValue(account.pointsBalance), '0.65 bal');
      expect(const StringsRu().pointsValue(account.pointsBalance), '0.65 б.');
    },
  );

  test('points format as hundredths without changing whole-point gifts', () {
    for (final entry in {
      0: '0',
      40: '40',
      0.65: '0.65',
      1.95: '1.95',
      -0.65: '-0.65',
      10.5: '10.5',
      100: '100',
    }.entries) {
      expect(Fmt.points(entry.key), entry.value);
    }
    expect(const StringsTm().giftNotEnoughPoints(0.65), '0.65 bal ýetmeýär');
  });

  test(
    'tracking and history refresh loyalty once per delivery or cancellation',
    () async {
      final api = ReplyApi();
      final order = <String, dynamic>{
        'id': 'order',
        'number': 1,
        'status': 'OUT_FOR_DELIVERY',
        'items': [],
        'latitude': 37.95,
        'longitude': 58.38,
        'subtotal': 30,
        'deliveryFee': 15,
        'discount': 0,
        'createdAt': '2026-11-30T00:00:00Z',
        'loyaltyPointsEarned': 0.65,
      };
      api.replies[ApiPaths.orders] = {
        'items': [order],
      };
      api.replies[ApiPaths.order('order')] = order;
      api.replies[ApiPaths.courierLocation('order')] = {'location': null};
      var refreshes = 0;
      final provider = OrderProvider(
        repository: OrderRepository(api: api),
        onLoyaltyChanged: () => refreshes++,
      );
      addTearDown(provider.dispose);
      await provider.load();
      expect(refreshes, 0);
      order['status'] = 'DELIVERED';
      await provider.refreshTracking('order');
      expect(refreshes, 1);
      await provider.refreshTracking('order');
      await provider.load();
      expect(
        refreshes,
        1,
        reason: 'polling an unchanged delivery must not refetch loyalty',
      );
      order['status'] = 'CANCELLED';
      await provider.load();
      expect(refreshes, 2);
      await provider.load();
      expect(refreshes, 2);
    },
  );
}
