// Physical-device proof against an isolated local API. No production account,
// device-stored session or mock order data is used. Staff tokens stay in a
// private, temporary --dart-define-from-file fixture, never in source control.
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:hive_ce/hive.dart' as cache_hive;
import 'package:intl/date_symbol_data_local.dart';
import 'package:path_provider/path_provider.dart';
import 'package:latlong2/latlong.dart';
import 'package:food_delivery/core/constants/app_config.dart';
import 'package:food_delivery/core/data/auth_repository.dart';
import 'package:food_delivery/core/data/catalog_repository.dart';
import 'package:food_delivery/core/data/loyalty_repository.dart';
import 'package:food_delivery/core/data/order_repository.dart';
import 'package:food_delivery/core/localization/app_strings.dart';
import 'package:food_delivery/core/localization/locale_provider.dart';
import 'package:food_delivery/core/models/cart_item.dart';
import 'package:food_delivery/core/models/delivery_address.dart';
import 'package:food_delivery/core/models/order.dart';
import 'package:food_delivery/core/network/api_client.dart';
import 'package:food_delivery/core/services/push_device_registration_service.dart';
import 'package:food_delivery/core/theme/app_theme.dart';
import 'package:food_delivery/core/widgets/app_button.dart';
import 'package:food_delivery/modules/auth/auth_provider.dart';
import 'package:food_delivery/modules/auth/login_screen.dart';
import 'package:food_delivery/modules/loyalty/loyalty_provider.dart';
import 'package:food_delivery/modules/loyalty/my_points_screen.dart';
import 'package:food_delivery/modules/orders/order_provider.dart';

void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  testWidgets(
    'real login, fractional delivery credits and wallet on Android',
    (tester) async {
      expect(AppConfig.useMockData, isFalse);
      expect(Uri.parse(AppConfig.apiBaseUrl).host, '127.0.0.1');
      expect(Uri.parse(AppConfig.apiBaseUrl).port, 4011);
      final fixture =
          jsonDecode(const String.fromEnvironment('LOCAL_LOYALTY_QA_FIXTURE'))
              as Map<String, dynamic>;
      SharedPreferences.setMockInitialValues({'app_language': 'tk'});
      final prefs = await SharedPreferences.getInstance();
      final temp = await getTemporaryDirectory();
      await Hive.initFlutter('${temp.path}/a7-loyalty-qa');
      cache_hive.Hive.init('${temp.path}/a7-loyalty-qa/cache');
      await initializeDateFormatting('ru');
      final api = ApiClient();
      final repository = OrderRepository(api: api);
      final loyalty = LoyaltyProvider(repository: LoyaltyRepository(api: api));
      final auth = AuthProvider(
        AuthRepository(
          api: api,
          prefs: prefs,
          pushDevices: PushDeviceRegistrationService(api: api),
        ),
      );
      final orders = OrderProvider(
        repository: repository,
        onLoyaltyChanged: () => loyalty.loadAccount(),
      );

      Widget app(Widget home, String phase) => MultiProvider(
        providers: [
          ChangeNotifierProvider(create: (_) => LocaleProvider(prefs)),
          ChangeNotifierProvider.value(value: auth),
          ChangeNotifierProvider.value(value: loyalty),
        ],
        child: MaterialApp(
          key: ValueKey(phase),
          theme: AppTheme.light,
          home: home,
        ),
      );
      Future<void> until(bool Function() done) async {
        final deadline = DateTime.now().add(const Duration(seconds: 45));
        while (!done() && DateTime.now().isBefore(deadline)) {
          await tester.pump(const Duration(milliseconds: 100));
        }
        expect(done(), isTrue);
      }

      const strings = StringsTm();
      await tester.pumpWidget(
        app(
          Builder(
            builder: (context) => Scaffold(
              body: Center(
                child: TextButton(
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => const LoginScreen()),
                  ),
                  child: const Text('Login QA'),
                ),
              ),
            ),
          ),
          'login',
        ),
      );
      await tester.tap(find.text('Login QA'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField).at(0), 'Loyalty QA');
      await tester.enterText(
        find.byType(TextField).at(1),
        (fixture['phone'] as String).substring(4),
      );
      FocusManager.instance.primaryFocus?.unfocus();
      await tester.pumpAndSettle();
      final request = find.byWidgetPredicate(
        (w) => w is AppButton && w.label == strings.requestCode,
      );
      await tester.ensureVisible(request);
      await tester.tap(request);
      await until(() => auth.stage == AuthStage.code);
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), fixture['code'] as String);
      FocusManager.instance.primaryFocus?.unfocus();
      await tester.pumpAndSettle();
      final verify = find.byWidgetPredicate(
        (w) => w is AppButton && w.label == strings.verify,
      );
      await tester.ensureVisible(verify);
      await tester.tap(verify);
      await until(() => auth.isSignedIn && !auth.busy);
      expect(api.tokenRole, 'CUSTOMER');
      debugPrint('LOYALTY_DEVICE_LOGIN_OK');

      final catalog = await CatalogRepository(api: api).dishes();
      final fixed = catalog.singleWhere(
        (dish) => dish.id == fixture['productId'],
      );
      final variant = catalog.singleWhere(
        (dish) => dish.id == fixture['variantProductId'],
      );
      expect(fixed.loyaltyPoints, 0.65);
      expect(variant.loyaltyPoints, 0.65);
      final address = DeliveryAddress(
        district: 'LOCAL LOYALTY QA',
        house: '',
        point: const LatLng(37.95, 58.38),
      );
      final admin = ApiClient()
        ..token = (fixture['admin'] as Map)['token'] as String;
      final courier = ApiClient()
        ..token = (fixture['courier'] as Map)['token'] as String;

      Future<Map<String, dynamic>> patch(
        ApiClient actor,
        String path,
        Map<String, dynamic> body,
      ) async {
        final response = await actor.patch(path, data: body);
        expect(
          response.statusCode,
          200,
          reason: 'HTTP ${response.statusCode} at $path',
        );
        return response.data as Map<String, dynamic>;
      }

      Future<void> deliver(CustomerOrder order) async {
        var data =
            (await api.get(ApiPaths.order(order.id))).data
                as Map<String, dynamic>;
        data = await patch(admin, 'orders/${order.id}/confirm-packing', {
          'version': data['version'],
          'checkedItemIds': [
            for (final item in data['items'] as List) item['id'],
          ],
        });
        data = await patch(admin, 'orders/${order.id}/assign-courier', {
          'version': data['version'],
          'courierId': (fixture['courier'] as Map)['id'],
        });
        data = await patch(courier, 'orders/${order.id}/transition', {
          'version': data['version'],
          'status': 'OUT_FOR_DELIVERY',
        });
        final version = data['version'];
        final forbidden = await api.patch(
          'orders/${order.id}/transition',
          data: {'version': version, 'status': 'DELIVERED'},
        );
        expect(forbidden.statusCode, 403);
        await patch(courier, 'orders/${order.id}/transition', {
          'version': version,
          'status': 'DELIVERED',
        });
        final repeated = await courier.patch(
          'orders/${order.id}/transition',
          data: {'version': version, 'status': 'DELIVERED'},
        );
        expect(repeated.statusCode, 409);
        await orders.refreshTracking(order.id);
      }

      Future<void> screenshot(String name) async {
        await tester.pumpAndSettle();
        final bytes = await binding.takeScreenshot(name);
        await File('${temp.path}/$name.png').writeAsBytes(bytes);
      }

      final fixedItems = [CartItem(dish: fixed)];
      final quote = await repository.quote(
        items: fixedItems,
        subtotal: 10,
        point: address.point,
      );
      expect(quote.loyaltyPointsEarned, 0.65);
      final first = await orders.placeOrder(
        items: fixedItems,
        address: address,
        subtotal: 10,
        discount: 0,
      );
      expect(first.loyaltyPointsEarned, 0.65);
      await loyalty.loadAccount();
      expect(
        loyalty.balance,
        0,
        reason: 'Creating an order must not credit its pending points',
      );
      await tester.pumpWidget(app(const MyPointsScreen(), 'points'));
      await tester.pumpAndSettle();
      expect(find.text('0 bal'), findsOneWidget);
      expect(find.text(strings.pointsCreditedAfterDelivery), findsOneWidget);
      await binding.convertFlutterSurfaceToImage();
      await screenshot('a7-loyalty-before-delivery');
      await deliver(first);
      await until(() => loyalty.balance == 0.65);
      expect(find.text('0.65 bal'), findsOneWidget);
      expect(find.text('+0.65 bal'), findsOneWidget);
      expect(loyalty.account!.entries, hasLength(1));
      await screenshot('a7-loyalty-delivered');
      debugPrint('LOYALTY_DEVICE_FIRST_CREDIT=0.65');

      final variantItems = [
        CartItem(dish: variant, variant: variant.variants.last, quantity: 3),
      ];
      final secondQuote = await repository.quote(
        items: variantItems,
        subtotal: 90,
        point: address.point,
      );
      expect(secondQuote.loyaltyPointsEarned, 1.95);
      expect(secondQuote.items.single.loyaltyPoints, 1.95);
      final second = await orders.placeOrder(
        items: variantItems,
        address: address,
        subtotal: 90,
        discount: 0,
      );
      expect(second.loyaltyPointsEarned, 1.95);
      await deliver(second);
      await until(() => loyalty.balance == 2.6);
      expect(find.text('2.6 bal'), findsOneWidget);
      expect(find.text('+1.95 bal'), findsOneWidget);
      expect(loyalty.account!.entries, hasLength(2));
      await screenshot('a7-loyalty-two-deliveries');
      debugPrint('LOYALTY_DEVICE_VARIANT_CREDIT=1.95 BALANCE=2.6');

      final latest = await repository.order(second.id);
      await patch(admin, 'orders/${second.id}/cancel', {
        'version': latest.version,
        'reason': 'Local isolated loyalty reversal proof',
      });
      await orders.refreshTracking(second.id);
      await until(() => loyalty.balance == 0.65);
      expect(find.text('-1.95 bal'), findsOneWidget);
      await screenshot('a7-loyalty-reversed');
      debugPrint('LOYALTY_DEVICE_CANCELLATION_OK balance=0.65');
      await tester.pumpWidget(const SizedBox.shrink());
      orders.dispose();
      loyalty.dispose();
      auth.dispose();
    },
    skip: !const bool.fromEnvironment('LOCAL_LOYALTY_QA_ENABLED'),
    timeout: const Timeout(Duration(minutes: 4)),
  );
}
