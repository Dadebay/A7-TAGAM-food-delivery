// Run only with private local QA defines. No production host or stored device
// account is used; SharedPreferences stays in memory for this test process.
import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:hive_ce/hive.dart' as cache_hive;
import 'package:path_provider/path_provider.dart';
import 'package:food_delivery/core/constants/app_config.dart';
import 'package:food_delivery/core/data/address_repository.dart';
import 'package:food_delivery/core/data/auth_repository.dart';
import 'package:food_delivery/core/data/delivery_repository.dart';
import 'package:food_delivery/core/data/loyalty_repository.dart';
import 'package:food_delivery/core/data/order_repository.dart';
import 'package:food_delivery/core/data/ordering_hours_repository.dart';
import 'package:food_delivery/core/localization/app_strings.dart';
import 'package:food_delivery/core/localization/locale_provider.dart';
import 'package:food_delivery/core/models/dish.dart';
import 'package:food_delivery/core/network/api_client.dart';
import 'package:food_delivery/core/services/push_device_registration_service.dart';
import 'package:food_delivery/core/theme/app_theme.dart';
import 'package:food_delivery/core/widgets/app_button.dart';
import 'package:food_delivery/modules/auth/auth_provider.dart';
import 'package:food_delivery/modules/cart/cart_provider.dart';
import 'package:food_delivery/modules/checkout/address_provider.dart';
import 'package:food_delivery/modules/checkout/checkout_screen.dart';
import 'package:food_delivery/modules/checkout/ordering_hours_provider.dart';
import 'package:food_delivery/modules/loyalty/loyalty_provider.dart';
import 'package:food_delivery/modules/orders/order_provider.dart';
import 'package:food_delivery/modules/shell/tab_switcher.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  testWidgets(
    'customer checkout creates an order through the real local API',
    (tester) async {
      expect(AppConfig.useMockData, isFalse);
      expect(Uri.parse(AppConfig.apiBaseUrl).host, '127.0.0.1');
      final session =
          jsonDecode(const String.fromEnvironment('LOCAL_QA_SESSION'))
              as Map<String, dynamic>;
      final product =
          jsonDecode(const String.fromEnvironment('LOCAL_QA_PRODUCT'))
              as Map<String, dynamic>;
      expect((session['user'] as Map)['role'], 'CUSTOMER');
      SharedPreferences.setMockInitialValues({
        'customer_token': session['accessToken'],
        'customer_phone': (session['user'] as Map)['phone'],
        'customer_refresh_token': session['refreshToken'],
        'app_language': 'tk',
      });
      final prefs = await SharedPreferences.getInstance();
      final temp = await getTemporaryDirectory();
      await Hive.initFlutter('${temp.path}/a7-local-checkout-qa');
      cache_hive.Hive.init('${temp.path}/a7-local-checkout-qa/cache');
      final api = ApiClient();
      final auth = AuthProvider(
        AuthRepository(
          api: api,
          prefs: prefs,
          pushDevices: PushDeviceRegistrationService(api: api),
        ),
      );
      final address = AddressProvider(
        repository: AddressRepository(api: api),
        delivery: DeliveryRepository(api: api),
      );
      final cart = CartProvider()
        ..add(
          Dish(
            id: product['id'] as String,
            name: product['name'] as String,
            description: product['description'] as String,
            price: (product['price'] as num).toDouble(),
            categoryId: product['categoryId'] as String,
          ),
        );
      final orders = OrderProvider(repository: OrderRepository(api: api));
      await tester.pumpWidget(
        MultiProvider(
          providers: [
            ChangeNotifierProvider(create: (_) => LocaleProvider(prefs)),
            ChangeNotifierProvider.value(value: auth),
            ChangeNotifierProvider.value(value: cart),
            ChangeNotifierProvider.value(value: address),
            ChangeNotifierProvider.value(value: orders),
            ChangeNotifierProvider(
              create: (_) => OrderingHoursProvider(
                repository: OrderingHoursRepository(api: api),
              ),
            ),
            ChangeNotifierProvider(
              create: (_) =>
                  LoyaltyProvider(repository: LoyaltyRepository(api: api)),
            ),
            ChangeNotifierProvider(create: (_) => TabSwitcher()),
          ],
          child: MaterialApp(
            theme: AppTheme.light,
            home: const CheckoutScreen(),
          ),
        ),
      );
      final button = find.byWidgetPredicate(
        (widget) =>
            widget is AppButton && widget.label == const StringsTm().placeOrder,
      );
      final deadline = DateTime.now().add(const Duration(seconds: 60));
      while (DateTime.now().isBefore(deadline)) {
        await tester.pump(const Duration(milliseconds: 200));
        if (button.evaluate().isNotEmpty &&
            tester.widget<AppButton>(button).onPressed != null &&
            address.address != null) {
          break;
        }
      }
      expect(address.address, isNotNull);
      expect(tester.widget<AppButton>(button).onPressed, isNotNull);
      await tester.tap(button);
      while (orders.orders.isEmpty && DateTime.now().isBefore(deadline)) {
        await tester.pump(const Duration(milliseconds: 200));
      }
      expect(orders.orders, hasLength(1));
      final order = orders.orders.single;
      expect(order.items.single.dish.id, product['id']);
      final saved = await OrderRepository(api: api).order(order.id);
      expect(saved.id, order.id);
      expect(saved.address.district, contains('LOCAL CHECKOUT TEST'));
      expect(saved.status.isOpen, isTrue);
      debugPrint('LOCAL_CHECKOUT_ORDER=${order.id}:${order.number}');
      await tester.pump(const Duration(seconds: 1));
    },
    skip: !const bool.fromEnvironment('LOCAL_QA_ENABLED'),
    timeout: const Timeout(Duration(minutes: 2)),
  );
}
