import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:food_delivery/core/data/order_repository.dart';
import 'package:food_delivery/core/localization/app_strings.dart';
import 'package:food_delivery/core/network/api_client.dart';
import 'package:food_delivery/modules/orders/order_provider.dart';
import 'package:food_delivery/modules/orders/widgets/order_rating_row.dart';

Map<String, dynamic> orderJson({int? score}) => {
  'id': 'rating-order',
  'number': 1,
  'status': 'DELIVERED',
  'items': [],
  'address': 'Isolated rating test',
  'latitude': 37.95,
  'longitude': 58.38,
  'subtotal': 10,
  'deliveryFee': 15,
  'discount': 0,
  'createdAt': '2026-11-30T00:00:00Z',
  'rating': score == null ? null : {'score': score},
};

class RatingApi implements ApiClient {
  Future<Response<dynamic>> Function()? onPost;
  Future<Response<dynamic>> Function(String)? onGet;
  int posts = 0;
  int? savedScore;
  final cleared = <RegExp>[];

  Response<dynamic> reply(int code, Object? data) => Response(
    requestOptions: RequestOptions(path: 'orders/rating-order/rating'),
    statusCode: code,
    data: data,
  );

  @override
  Future<Response<dynamic>> post(
    String path, {
    Object? data,
    bool bestEffort = false,
    String? expectedActorId,
  }) async {
    posts++;
    expect(path, ApiPaths.rateOrder('rating-order'));
    expect(data, {'score': 5});
    if (onPost != null) return onPost!();
    savedScore = 5;
    return reply(201, {'orderId': 'rating-order', 'score': savedScore});
  }

  @override
  Future<Response<dynamic>> get(
    String path, {
    Map<String, dynamic>? query,
  }) async {
    if (onGet != null) return onGet!(path);
    return reply(
      200,
      path == ApiPaths.orders
          ? {
              'items': [orderJson(score: savedScore)],
            }
          : path.endsWith('/courier-location')
          ? {'location': null}
          : orderJson(score: savedScore),
    );
  }

  @override
  Future<void> clearCache(RegExp pathPattern) async => cleared.add(pathPattern);

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  late RatingApi api;
  late OrderProvider provider;
  setUp(() async {
    api = RatingApi();
    provider = OrderProvider(repository: OrderRepository(api: api));
    await provider.load();
  });
  tearDown(() => provider.dispose());

  test(
    'does not show saved stars before the API confirms the rating',
    () async {
      final pending = Completer<Response<dynamic>>();
      api.onPost = () => pending.future;
      final sending = provider.rate(provider.orders.single, 5);
      expect(provider.orders.single.rating, isNull);
      pending.complete(api.reply(201, {'orderId': 'rating-order', 'score': 5}));
      await sending;
      expect(provider.orders.single.rating, 5);
    },
  );

  for (final status in [400, 401, 403, 409, 500]) {
    test('HTTP $status is an error and leaves the order retryable', () async {
      api.onPost = () async => api.reply(status, {'message': 'Rejected'});
      await expectLater(
        provider.rate(provider.orders.single, 5),
        throwsA(anything),
      );
      expect(provider.orders.single.rating, isNull);
    });
  }

  test(
    'network failure leaves no saved rating and a retry can succeed',
    () async {
      api.onPost = () async => throw StateError('offline');
      await expectLater(
        provider.rate(provider.orders.single, 5),
        throwsStateError,
      );
      expect(provider.orders.single.rating, isNull);
      api.onPost = null;
      await provider.rate(provider.orders.single, 5);
      expect(provider.orders.single.rating, 5);
    },
  );

  test(
    'history or tracking replacement during send receives confirmed stars',
    () async {
      final original = provider.orders.single;
      final pending = Completer<Response<dynamic>>();
      api.onPost = () => pending.future;
      final sending = provider.rate(original, 5);
      await provider.refreshTracking(original.id);
      expect(identical(original, provider.orders.single), isFalse);
      pending.complete(api.reply(201, {'orderId': original.id, 'score': 5}));
      await sending;
      expect(provider.orders.single.rating, 5);
    },
  );

  test('rating survives a newly created provider and history reload', () async {
    await provider.rate(provider.orders.single, 5);
    final reloaded = OrderProvider(repository: OrderRepository(api: api));
    addTearDown(reloaded.dispose);
    await reloaded.load();
    expect(reloaded.orders.single.rating, 5);
  });

  test('simultaneous taps make one request', () async {
    final pending = Completer<Response<dynamic>>();
    api.onPost = () => pending.future;
    final sending = provider.rate(provider.orders.single, 5);
    expect(provider.isRating('rating-order'), isTrue);
    await provider.rate(provider.orders.single, 5);
    expect(api.posts, 1);
    pending.complete(api.reply(201, {'orderId': 'rating-order', 'score': 5}));
    await sending;
    expect(provider.isRating('rating-order'), isFalse);
  });

  test(
    'lost response retry shows the existing server score without changing it',
    () async {
      api.savedScore = 4;
      api.onPost = () async => api.reply(409, {'message': 'Already rated'});
      await provider.rate(provider.orders.single, 5);
      expect(provider.orders.single.rating, 4);
      expect(api.savedScore, 4);
      expect(
        api.cleared.single.hasMatch('/api/v1/orders/rating-order'),
        isTrue,
      );
    },
  );

  test(
    'a late pre-rating history response cannot erase confirmed stars',
    () async {
      final stale = Completer<Response<dynamic>>();
      api.onGet = (_) => stale.future;
      final loading = provider.load();
      await provider.rate(provider.orders.single, 5);
      stale.complete(
        api.reply(200, {
          'items': [orderJson()],
        }),
      );
      await loading;
      expect(provider.orders.single.rating, 5);
    },
  );

  test(
    'a late tracking response keeps the rated order at its current history position',
    () async {
      final stale = Completer<Response<dynamic>>();
      api.onGet = (_) => stale.future;
      final tracking = provider.refreshTracking('rating-order');
      api.onGet = (path) async => api.reply(
        200,
        path == ApiPaths.orders
            ? {
                'items': [
                  {...orderJson(), 'id': 'newer-order'},
                  orderJson(),
                ],
              }
            : {'location': null},
      );
      await provider.load();
      await provider.rate(provider.orders.last, 5);
      stale.complete(api.reply(200, orderJson()));
      await tracking;
      expect(provider.orders.map((order) => order.id), [
        'newer-order',
        'rating-order',
      ]);
      expect(provider.orders.last.rating, 5);
    },
  );

  test('does not accept a malformed success body as a saved rating', () async {
    api.onPost = () async => api.reply(201, {'score': 5});
    await expectLater(
      provider.rate(provider.orders.single, 5),
      throwsFormatException,
    );
    expect(provider.orders.single.rating, isNull);
  });

  testWidgets(
    'fifth star waits, blocks repeated taps, and shows confirmed success',
    (tester) async {
      final pending = Completer<Response<dynamic>>();
      api.onPost = () => pending.future;
      await tester.pumpWidget(_ratingApp(provider));
      await tester.tap(find.byType(InkResponse).at(4));
      await tester.pump();
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      expect(find.text(const StringsRu().rateSaved), findsNothing);
      await tester.tap(find.byType(InkResponse).at(4));
      expect(api.posts, 1);
      pending.complete(api.reply(201, {'orderId': 'rating-order', 'score': 5}));
      await tester.pumpAndSettle();
      expect(find.text(const StringsRu().rateSaved), findsOneWidget);
      expect(find.byType(InkResponse), findsNothing);
    },
  );

  testWidgets('rejected star shows a localized error and remains retryable', (
    tester,
  ) async {
    api.onPost = () async => api.reply(403, {'message': 'Forbidden'});
    await tester.pumpWidget(_ratingApp(provider));
    await tester.tap(find.byType(InkResponse).at(4));
    await tester.pumpAndSettle();
    expect(find.text(const StringsRu().rateFailed), findsOneWidget);
    expect(find.text(const StringsRu().rateSaved), findsNothing);
    expect(provider.orders.single.rating, isNull);
    expect(tester.takeException(), isNull);
    api.onPost = null;
    await tester.tap(find.byType(InkResponse).at(4));
    await tester.pumpAndSettle();
    expect(find.text(const StringsRu().rateSaved), findsOneWidget);
  });
}

Widget _ratingApp(OrderProvider provider) => ChangeNotifierProvider.value(
  value: provider,
  child: MaterialApp(
    home: Scaffold(
      body: Consumer<OrderProvider>(
        builder: (context, orders, _) => OrderRatingRow(
          order: orders.orders.single,
          strings: const StringsRu(),
        ),
      ),
    ),
  ),
);
