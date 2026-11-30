// Opt-in proof driven by alowalow/apps/api/test/order-ratings.e2e.spec.ts.
// The runner creates temporary credentials and permits only alofood_test/Redis 15.
import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:hive_ce/hive.dart' as cache_hive;
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:food_delivery/core/constants/app_config.dart';
import 'package:food_delivery/core/data/order_repository.dart';
import 'package:food_delivery/core/localization/app_strings.dart';
import 'package:food_delivery/core/models/order_status.dart';
import 'package:food_delivery/core/network/api_client.dart';
import 'package:food_delivery/modules/orders/order_provider.dart';
import 'package:food_delivery/modules/orders/widgets/order_rating_row.dart';

void main() {
  testWidgets('delivery, fifth-star tap, real API and fresh-provider reload', (
    tester,
  ) async {
    expect(AppConfig.useMockData, isFalse);
    expect(Uri.parse(AppConfig.apiBaseUrl).host, '127.0.0.1');
    final fixture =
        jsonDecode(const String.fromEnvironment('RATING_QA_FIXTURE'))
            as Map<String, dynamic>;
    final previousOverrides = HttpOverrides.current;
    HttpOverrides.global = null;
    final directory = (await tester.runAsync(
      () => Directory.systemTemp.createTemp('a7-rating-flutter-'),
    ))!;
    Hive.init(directory.path);
    cache_hive.Hive.init(directory.path);
    // Hive opens asynchronously in the constructor; create the clients in
    // the real IO zone as well as making their requests there.
    final clients = (await tester.runAsync(() async {
      final clients = [
        ApiClient()..token = fixture['customerToken'] as String,
        ApiClient()..token = fixture['adminToken'] as String,
        ApiClient()..token = fixture['courierToken'] as String,
      ];
      await clients.first.clearCache(RegExp(r'^$'));
      return clients;
    }))!;
    final api = clients[0];
    final admin = clients[1];
    final courier = clients[2];
    var provider = OrderProvider(repository: OrderRepository(api: api));
    var posts = 0;
    var completed = false;
    api.raw.interceptors.add(
      InterceptorsWrapper(
        onResponse: (response, handler) {
          if (response.requestOptions.path.endsWith('/rating')) {
            expect(response.statusCode, 201);
            posts++;
            completed = true;
          }
          handler.next(response);
        },
      ),
    );
    const strings = StringsRu();
    Widget app() => ChangeNotifierProvider.value(
      value: provider,
      child: MaterialApp(
        home: Scaffold(
          body: Consumer<OrderProvider>(
            builder: (_, orders, _) =>
                orders.orders.first.status == OrderStatus.delivered
                ? OrderRatingRow(order: orders.orders.first, strings: strings)
                : const Text('Awaiting delivery'),
          ),
        ),
      ),
    );
    try {
      await tester.runAsync(() async {
        final created = await api.post(
          ApiPaths.orders,
          data: {
            'items': [
              {'productId': fixture['productId'], 'quantity': 1},
            ],
            'address': 'LOCAL RATING FLUTTER QA',
            'latitude': 37.95,
            'longitude': 58.38,
            'customerNote': 'LOCAL_RATING_FLUTTER_PROOF',
          },
        );
        expect(created.statusCode, 201);
        var order = created.data as Map<String, dynamic>;
        final id = order['id'] as String;
        Future<void> patch(
          ApiClient actor,
          String action,
          Map<String, dynamic> data,
        ) async {
          final response = await actor.patch(
            'orders/$id/$action',
            data: {...data, 'version': order['version']},
          );
          expect(response.statusCode, 200);
          order = response.data as Map<String, dynamic>;
        }

        await patch(admin, 'confirm-packing', {
          'checkedItemIds': [
            for (final item in order['items'] as List) item['id'],
          ],
        });
        await patch(admin, 'assign-courier', {
          'courierId': fixture['courierId'],
        });
        await patch(courier, 'transition', {'status': 'OUT_FOR_DELIVERY'});
        await provider.load();
        expect(provider.orders.first.status, OrderStatus.onTheWay);
        await patch(courier, 'transition', {'status': 'DELIVERED'});
        await provider.refreshTracking(id);
        expect(provider.orders.first.status, OrderStatus.delivered);
        expect(provider.orders.first.rating, isNull);
      });
      await tester.pumpWidget(app());
      expect(find.text(strings.rateDelivery), findsOneWidget);
      await tester.runAsync(() async {
        await tester.tap(find.byType(InkResponse).at(4));
        final deadline = DateTime.now().add(const Duration(seconds: 20));
        while ((!completed || provider.isRating(provider.orders.first.id)) &&
            DateTime.now().isBefore(deadline)) {
          await Future<void>.delayed(const Duration(milliseconds: 20));
        }
      });
      await tester.pumpAndSettle();
      expect(posts, 1);
      expect(provider.orders.first.rating, 5);
      expect(find.text(strings.rateSaved), findsOneWidget);
      await tester.pumpWidget(const SizedBox());
      provider.dispose();
      provider = OrderProvider(repository: OrderRepository(api: api));
      await tester.runAsync(provider.load);
      expect(provider.orders.first.rating, 5);
      await tester.pumpWidget(app());
      expect(find.text(strings.rateSaved), findsOneWidget);
      expect(find.byType(InkResponse), findsNothing);
      await tester.runAsync(() async {
        final detail = await OrderRepository(
          api: api,
        ).order(provider.orders.first.id);
        expect(detail.rating, 5);
      });
    } finally {
      await tester.pumpWidget(const SizedBox());
      provider.dispose();
      for (final client in [api, admin, courier]) {
        client.raw.close(force: true);
      }
      await tester.runAsync(() async {
        await Hive.close();
        await cache_hive.Hive.close();
        await directory.delete(recursive: true);
      });
      HttpOverrides.global = previousOverrides;
    }
  }, skip: !const bool.fromEnvironment('RATING_QA_ENABLED'));
}
