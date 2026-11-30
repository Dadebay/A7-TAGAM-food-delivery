import 'package:material_ui/material_ui.dart';

import '../../core/localization/app_strings.dart';
import '../../core/models/delivery_address.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_text_styles.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/app_button.dart';

/// How the two-step "are you sure?" flow ended.
enum CheckoutConfirmResult {
  /// Both steps accepted — the order may be placed.
  confirmed,

  /// The customer wants to fix the address first.
  changeAddress,

  /// Backed out of either step; nothing should happen.
  cancelled,
}

/// One line of the order shown in the final confirmation.
class CheckoutConfirmLine {
  const CheckoutConfirmLine({
    required this.name,
    required this.quantity,
    required this.total,
  });

  final String name;
  final int quantity;
  final double total;
}

/// Everything the final confirmation shows. Built by the checkout screen from
/// the same numbers the summary card uses, so the two can never disagree.
class CheckoutConfirmSummary {
  const CheckoutConfirmSummary({
    required this.lines,
    required this.deliveryFee,
    required this.discount,
    required this.total,
    required this.deliveryTime,
    this.pointsSpent,
  });

  final List<CheckoutConfirmLine> lines;
  final double deliveryFee;
  final double discount;
  final double total;

  /// "Как можно скорее" or the chosen window label.
  final String deliveryTime;

  /// Points the gifts in this order cost, when any.
  final num? pointsSpent;
}

/// Runs step 1 (address) then step 2 (summary). Dismissing either dialog —
/// by button, barrier tap or back — resolves to [CheckoutConfirmResult.cancelled]
/// without side effects.
Future<CheckoutConfirmResult> showCheckoutConfirmation(
  BuildContext context, {
  required AppStrings strings,
  required DeliveryAddress address,
  required CheckoutConfirmSummary summary,
}) async {
  final addressStep = await showDialog<bool>(
    context: context,
    builder: (_) => _AddressConfirmDialog(strings: strings, address: address),
  );
  if (addressStep == null) return CheckoutConfirmResult.cancelled;
  if (!addressStep) return CheckoutConfirmResult.changeAddress;
  if (!context.mounted) return CheckoutConfirmResult.cancelled;

  final orderStep = await showDialog<bool>(
    context: context,
    builder: (_) => _OrderConfirmDialog(strings: strings, summary: summary),
  );
  return orderStep == true
      ? CheckoutConfirmResult.confirmed
      : CheckoutConfirmResult.cancelled;
}

Widget _dialogShell({required Widget child}) => Dialog(
  backgroundColor: AppColors.white,
  insetPadding: const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
  child: ConstrainedBox(
    constraints: const BoxConstraints(maxWidth: 420),
    child: Padding(
      padding: const EdgeInsets.fromLTRB(22, 24, 22, 18),
      child: child,
    ),
  ),
);

class _AddressConfirmDialog extends StatelessWidget {
  const _AddressConfirmDialog({required this.strings, required this.address});

  final AppStrings strings;
  final DeliveryAddress address;

  @override
  Widget build(BuildContext context) {
    final s = strings;
    final details = address.detailLine(
      entranceLabel: s.entranceLabel,
      floorLabel: s.floorLabel,
      apartmentLabel: s.apartmentLabel,
    );
    return _dialogShell(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            s.checkoutConfirmAddressTitle,
            style: AppText.h2,
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 6),
          Text(
            s.checkoutConfirmAddressHint,
            style: AppText.bodyMuted,
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.cream,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  address.fullLine(
                    districtLabel: s.districtLabel,
                    houseLabel: s.houseLabel,
                  ),
                  style: AppText.body.copyWith(fontWeight: FontWeight.w700),
                ),
                if (details.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(details, style: AppText.bodyMuted),
                ],
                if (address.note != null && address.note!.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(
                    address.note!,
                    style: AppText.bodyMuted.copyWith(
                      fontStyle: FontStyle.italic,
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 20),
          AppButton(
            label: s.checkoutAddressCorrect,
            height: 48,
            onPressed: () => Navigator.of(context).pop(true),
          ),
          const SizedBox(height: 10),
          AppButton.outline(
            label: s.checkoutChangeAddress,
            height: 48,
            onPressed: () => Navigator.of(context).pop(false),
          ),
        ],
      ),
    );
  }
}

class _OrderConfirmDialog extends StatelessWidget {
  const _OrderConfirmDialog({required this.strings, required this.summary});

  final AppStrings strings;
  final CheckoutConfirmSummary summary;

  @override
  Widget build(BuildContext context) {
    final s = strings;
    return _dialogShell(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            s.checkoutConfirmOrderTitle,
            style: AppText.h2,
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 14),
          // Long orders scroll inside the dialog so the buttons stay put on
          // small screens.
          Flexible(
            child: SingleChildScrollView(
              child: Column(
                children: [
                  for (final line in summary.lines)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: Text(
                              '${line.quantity} × ${line.name}',
                              style: AppText.body,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            Fmt.money(line.total),
                            style: AppText.body.copyWith(
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                    ),
                  const Divider(height: 20),
                  _line(s.deliveryTimeTitle, summary.deliveryTime),
                  _line(s.deliveryFeeLabel, Fmt.money(summary.deliveryFee)),
                  if (summary.discount > 0)
                    _line(
                      s.discountLabel,
                      '-${Fmt.money(summary.discount)}',
                      color: AppColors.orange,
                    ),
                  if (summary.pointsSpent != null && summary.pointsSpent! > 0)
                    _line(
                      s.checkoutPointsSpentLine,
                      s.pointsValue(summary.pointsSpent!),
                      color: AppColors.goldInk,
                    ),
                  const SizedBox(height: 6),
                  _line(s.grandTotal, Fmt.money(summary.total), bold: true),
                ],
              ),
            ),
          ),
          const SizedBox(height: 18),
          Row(
            children: [
              Expanded(
                child: AppButton.outline(
                  label: s.checkoutBack,
                  height: 48,
                  onPressed: () => Navigator.of(context).pop(false),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: AppButton(
                  label: s.checkoutConfirmOrder,
                  height: 48,
                  onPressed: () => Navigator.of(context).pop(true),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _line(String label, String value, {Color? color, bool bold = false}) {
    final style = bold ? AppText.h2.copyWith(fontSize: 18) : AppText.body;
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: Text(label, style: bold ? style : AppText.bodyMuted)),
          const SizedBox(width: 8),
          Flexible(
            child: Text(
              value,
              style: style.copyWith(color: color),
              textAlign: TextAlign.end,
            ),
          ),
        ],
      ),
    );
  }
}
