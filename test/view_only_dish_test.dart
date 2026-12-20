import 'package:flutter_test/flutter_test.dart';
import 'package:food_delivery/core/localization/locale_provider.dart';
import 'package:food_delivery/core/models/dish.dart';
import 'package:food_delivery/core/theme/app_icons.dart';
import 'package:food_delivery/modules/cart/cart_provider.dart';
import 'package:food_delivery/modules/home/widgets/dish_card.dart';
import 'package:hugeicons/hugeicons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  Dish pizza({bool dough = true}) => Dish(
    id: 'd',
    name: 'Dish',
    description: '',
    price: 10,
    categoryId: 'dough',
    mainCategoryOrderable: dough,
    extraCategories: const {'new-year': false},
  );

  test('one dish in an orderable and a view-only category', () {
    expect(pizza().isOrderableIn('dough'), isTrue);
    expect(pizza().isOrderableIn('new-year'), isFalse);
    // Search, favorites and virtual categories: one orderable home is enough.
    expect(pizza().isOrderableIn(null), isTrue);
    expect(pizza().isOrderableIn('popular'), isTrue);
    expect(pizza(dough: false).isOrderable, isFalse);
  });

  for (final (categoryId, orderable) in [
    ('dough', true),
    ('new-year', false),
  ]) {
    testWidgets('card add button when opened from $categoryId', (tester) async {
      SharedPreferences.setMockInitialValues({});
      final prefs = await SharedPreferences.getInstance();
      await tester.pumpWidget(
        MultiProvider(
          providers: [
            ChangeNotifierProvider(create: (_) => LocaleProvider(prefs)),
            ChangeNotifierProvider(create: (_) => CartProvider()),
          ],
          child: MaterialApp(
            home: Center(
              child: SizedBox(
                width: 190,
                height: 250,
                child: DishCard(
                  dish: pizza(),
                  categoryId: categoryId,
                  onTap: () {},
                  onToggleFavorite: () {},
                ),
              ),
            ),
          ),
        ),
      );
      expect(
        find.byWidgetPredicate(
          (w) => w is HugeIcon && identical(w.icon, AppIcons.plus),
        ),
        orderable ? findsOneWidget : findsNothing,
      );
      expect(find.text('Dish'), findsOneWidget);
    });
  }
}
