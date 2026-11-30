import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:firebase_analytics/firebase_analytics.dart';
import 'package:firebase_messaging/firebase_messaging.dart';

import 'backend_analytics.dart';
import '../models/cart_item.dart';
import '../models/dish.dart';
import '../models/order.dart';

/// Central, privacy-conscious event vocabulary for menu and order behaviour.
class AnalyticsService with WidgetsBindingObserver {
  AnalyticsService._();

  static final instance = AnalyticsService._();
  FirebaseAnalytics get analytics => FirebaseAnalytics.instance;

  BackendAnalytics? _backend;

  void connect(BackendAnalytics backend) {
    _backend = backend;
    WidgetsBinding.instance.addObserver(this);
    backend.start();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _backend?.resume();
    if (state == AppLifecycleState.paused) {
      unawaited(_backend?.flush() ?? Future.value());
    }
  }

  Future<void> _record(String type, [Map<String, dynamic> fields = const {}]) =>
      _backend?.capture(type, fields) ?? Future.value();

  // Secondary analytics failures cannot interrupt checkout or navigation.
  Future<void> _firebase(Future<void> Function() log) async {
    try {
      await log();
    } catch (_) {}
  }

  Future<void> dishTapped(Dish dish) =>
      _record('PRODUCT_TAP', {'productId': dish.id});
  Future<void> cafeSelected(String id) => _record('CAFE_VIEW', {'cafeId': id});
  Future<void> bannerTapped(String id) =>
      _record('BANNER_TAP', {'bannerId': id});
  Future<void> favoriteChanged(Dish dish, bool selected) => _record(
    selected ? 'FAVORITE_ADD' : 'FAVORITE_REMOVE',
    {'productId': dish.id},
  );
  Future<void> removedFromCart(Dish dish, int quantity, {String? variantId}) =>
      _record('CART_REMOVE', {
        'productId': dish.id,
        'quantity': quantity,
        'variantId': ?variantId,
      });
  Future<void> cartCleared() => _record('CART_CLEAR');
  Future<void> checkoutFailed(String code) =>
      _record('CHECKOUT_ERROR', {'errorCode': code});

  Future<void> search(String query, {int? resultCount}) {
    final normalized = query.trim();
    if (normalized.isEmpty) return Future.value();
    unawaited(_firebase(() => analytics.logSearch(searchTerm: normalized)));
    return _record('SEARCH', {
      'searchQuery': normalized.substring(
        0,
        normalized.length > 100 ? 100 : normalized.length,
      ),
      'resultCount': ?resultCount,
    });
  }

  Future<void> screen(String name) {
    unawaited(_firebase(() => analytics.logScreenView(screenName: name)));
    if (name == 'cart') unawaited(_record('CART_VIEW'));
    return _record('SCREEN_VIEW', {'screen': name});
  }

  Future<void> categorySelected(String? categoryId) {
    unawaited(
      _firebase(
        () => analytics.logEvent(
          name: 'category_selected',
          parameters: {'category_id': categoryId ?? 'all'},
        ),
      ),
    );
    return categoryId == null
        ? Future.value()
        : _record('CATEGORY_VIEW', {'categoryId': categoryId});
  }

  Future<void> dishOpened(Dish dish) {
    unawaited(screen('dish_detail'));
    unawaited(
      _firebase(
        () => analytics.logEvent(
          name: 'dish_opened',
          parameters: {
            'dish_id': dish.id,
            'dish_name': dish.name,
            'category_id': dish.categoryId,
          },
        ),
      ),
    );
    return _record('PRODUCT_VIEW', {'productId': dish.id});
  }

  Future<void> addedToCart(Dish dish, int quantity, {String? variantId}) {
    unawaited(
      _firebase(
        () => analytics.logAddToCart(
          currency: 'TMT',
          value: dish.discountedPrice * quantity,
          items: [_item(dish, quantity)],
        ),
      ),
    );
    return _record('CART_ADD', {
      'productId': dish.id,
      'quantity': quantity,
      'variantId': ?variantId,
    });
  }

  Future<void> checkoutStarted(List<CartItem> items, double total) {
    unawaited(screen('checkout'));
    unawaited(
      _firebase(
        () => analytics.logBeginCheckout(
          currency: 'TMT',
          value: total,
          items: items.map((item) => _item(item.dish, item.quantity)).toList(),
        ),
      ),
    );
    return _record('CHECKOUT_START');
  }

  Future<void> orderPlaced(CustomerOrder order) async {
    unawaited(
      _firebase(
        () => analytics.logPurchase(
          currency: 'TMT',
          value: order.total,
          shipping: order.deliveryFee,
          transactionId: order.id,
          items: order.items
              .map((item) => _item(item.dish, item.quantity))
              .toList(),
        ),
      ),
    );
    unawaited(
      _firebase(
        () => analytics.logEvent(
          name: 'order_placed',
          parameters: {
            'order_id': order.id,
            'item_count': order.itemCount,
            'order_hour': order.placedAt.hour,
            'order_weekday': order.placedAt.weekday,
          },
        ),
      ),
    );
  }

  Future<void> notificationOpened(RemoteMessage message) {
    unawaited(
      _firebase(
        () => analytics.logEvent(
          name: 'notification_opened',
          parameters: {
            if (message.messageId != null) 'message_id': message.messageId!,
            if (message.data['type'] != null)
              'notification_type': message.data['type'].toString(),
          },
        ),
      ),
    );
    return _record('NOTIFICATION_OPEN');
  }

  AnalyticsEventItem _item(Dish dish, int quantity) => AnalyticsEventItem(
    itemId: dish.id,
    itemName: dish.name,
    itemCategory: dish.categoryId,
    currency: 'TMT',
    price: dish.discountedPrice,
    quantity: quantity,
  );
}
