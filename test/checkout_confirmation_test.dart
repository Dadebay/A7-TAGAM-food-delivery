import 'package:flutter_test/flutter_test.dart';
import 'package:food_delivery/core/localization/app_strings.dart';
import 'package:food_delivery/core/models/delivery_address.dart';
import 'package:food_delivery/modules/checkout/checkout_confirmation.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  final strings = StringsRu();
  const address = DeliveryAddress(
    district: 'Parahat 2/3',
    house: '3',
    point: LatLng(37.9, 58.4),
  );
  const summary = CheckoutConfirmSummary(
    lines: [CheckoutConfirmLine(name: 'Menemen', quantity: 1, total: 30)],
    deliveryFee: 35,
    discount: 0,
    total: 65,
    deliveryTime: 'Как можно скорее',
  );

  CheckoutConfirmResult? result;

  Future<void> open(WidgetTester tester) async {
    result = null;
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () async => result = await showCheckoutConfirmation(
                context,
                strings: strings,
                address: address,
                summary: summary,
              ),
              child: const Text('go'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('go'));
    await tester.pumpAndSettle();
  }

  testWidgets('address then summary; confirming both returns confirmed', (
    tester,
  ) async {
    await open(tester);
    expect(find.text(strings.checkoutConfirmAddressTitle), findsOneWidget);
    expect(find.textContaining('Parahat 2/3'), findsOneWidget);
    await tester.tap(find.text(strings.checkoutAddressCorrect));
    await tester.pumpAndSettle();

    expect(find.text(strings.checkoutConfirmOrderTitle), findsOneWidget);
    expect(find.text('Как можно скорее'), findsOneWidget);
    expect(find.text('65 TMT'), findsOneWidget);
    await tester.tap(find.text(strings.checkoutConfirmOrder));
    await tester.pumpAndSettle();
    expect(result, CheckoutConfirmResult.confirmed);
  });

  testWidgets('change address stops before the summary', (tester) async {
    await open(tester);
    await tester.tap(find.text(strings.checkoutChangeAddress));
    await tester.pumpAndSettle();
    expect(result, CheckoutConfirmResult.changeAddress);
    expect(find.text(strings.checkoutConfirmOrderTitle), findsNothing);
  });

  testWidgets('back on the summary cancels without confirming', (tester) async {
    await open(tester);
    await tester.tap(find.text(strings.checkoutAddressCorrect));
    await tester.pumpAndSettle();
    await tester.tap(find.text(strings.checkoutBack));
    await tester.pumpAndSettle();
    expect(result, CheckoutConfirmResult.cancelled);
  });

  testWidgets('dismissing the address dialog cancels', (tester) async {
    await open(tester);
    await tester.tapAt(const Offset(2, 2));
    await tester.pumpAndSettle();
    expect(result, CheckoutConfirmResult.cancelled);
  });
}
