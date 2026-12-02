import 'package:material_ui/material_ui.dart';
import 'package:hugeicons/hugeicons.dart';

import '../../core/localization/app_strings.dart';
import '../../core/models/delivery_address.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_icons.dart';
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
  insetPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)),
  child: ConstrainedBox(
    constraints: const BoxConstraints(maxWidth: 440),
    child: Padding(
      padding: const EdgeInsets.fromLTRB(22, 26, 22, 20),
      child: child,
    ),
  ),
);

/// Halo + disc + icon, the same focal point the update sheet uses, so the
/// two confirmation steps read as one flow and each has a clear subject.
class _DialogBadge extends StatelessWidget {
  const _DialogBadge({required this.icon});

  final HugeIconData icon;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Container(
        width: 84,
        height: 84,
        decoration: const BoxDecoration(
          shape: BoxShape.circle,
          color: AppColors.orangeSoft,
        ),
        alignment: Alignment.center,
        child: Container(
          width: 58,
          height: 58,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: AppColors.white,
            boxShadow: [
              BoxShadow(
                color: AppColors.orange.withValues(alpha: 0.22),
                blurRadius: 14,
                offset: const Offset(0, 5),
              ),
            ],
          ),
          alignment: Alignment.center,
          child: HugeIcon(icon: icon, color: AppColors.orange, size: 28),
        ),
      ),
    );
  }
}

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
          const _DialogBadge(icon: AppIcons.location),
          const SizedBox(height: 16),
          Text(
            s.checkoutConfirmAddressTitle,
            style: AppText.h2.copyWith(fontSize: 20),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 6),
          Text(
            s.checkoutConfirmAddressHint,
            style: AppText.bodyMuted.copyWith(height: 1.4),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppColors.cream.withValues(alpha: 0.6),
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: AppColors.brandLight),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  address.fullLine(
                    districtLabel: s.districtLabel,
                    houseLabel: s.houseLabel,
                  ),
                  style: AppText.body.copyWith(
                    fontWeight: FontWeight.w700,
                    fontSize: 16,
                    height: 1.35,
                  ),
                ),
                if (details.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.white,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      details,
                      style: AppText.chip.copyWith(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                  ),
                ],
                if (address.note != null && address.note!.isNotEmpty) ...[
                  const SizedBox(height: 8),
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
          const SizedBox(height: 22),
          AppButton(
            label: s.checkoutAddressCorrect,
            height: 50,
            onPressed: () => Navigator.of(context).pop(true),
          ),
          const SizedBox(height: 10),
          AppButton.outline(
            label: s.checkoutChangeAddress,
            height: 50,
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
          const _DialogBadge(icon: AppIcons.checkCircle),
          const SizedBox(height: 16),
          Text(
            s.checkoutConfirmOrderTitle,
            style: AppText.h2.copyWith(fontSize: 20),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 16),
          // Long orders scroll inside the dialog so the buttons stay put on
          // small screens.
          Flexible(
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    padding: const EdgeInsets.fromLTRB(14, 12, 14, 4),
                    decoration: BoxDecoration(
                      color: AppColors.neutralGrey,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(color: AppColors.divider),
                    ),
                    child: Column(
                      children: [
                        for (final line in summary.lines)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
                                  constraints: const BoxConstraints(
                                    minWidth: 30,
                                  ),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 7,
                                    vertical: 3,
                                  ),
                                  decoration: BoxDecoration(
                                    color: AppColors.white,
                                    borderRadius: BorderRadius.circular(8),
                                    border: Border.all(
                                      color: AppColors.divider,
                                    ),
                                  ),
                                  child: Text(
                                    '${line.quantity}×',
                                    textAlign: TextAlign.center,
                                    style: AppText.chip.copyWith(
                                      color: AppColors.onBrand,
                                      fontSize: 12,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    line.name,
                                    style: AppText.body.copyWith(height: 1.3),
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
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  _line(
                    s.deliveryTimeTitle,
                    summary.deliveryTime,
                    icon: HugeIcons.strokeRoundedClock01,
                  ),
                  _line(
                    s.deliveryFeeLabel,
                    Fmt.money(summary.deliveryFee),
                    icon: HugeIcons.strokeRoundedDeliveryTruck01,
                  ),
                  if (summary.discount > 0)
                    _line(
                      s.discountLabel,
                      '-${Fmt.money(summary.discount)}',
                      color: AppColors.orange,
                      icon: HugeIcons.strokeRoundedDiscountTag01,
                    ),
                  if (summary.pointsSpent != null && summary.pointsSpent! > 0)
                    _line(
                      s.checkoutPointsSpentLine,
                      s.pointsValue(summary.pointsSpent!),
                      color: AppColors.goldInk,
                      icon: HugeIcons.strokeRoundedStar,
                    ),
                  const SizedBox(height: 6),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 14,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.brandLight.withValues(alpha: 0.4),
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            s.grandTotal,
                            style: AppText.h2.copyWith(fontSize: 16),
                          ),
                        ),
                        Text(
                          Fmt.money(summary.total),
                          style: AppText.h2.copyWith(fontSize: 22),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 20),
          Row(
            children: [
              Expanded(
                child: AppButton.outline(
                  label: s.checkoutBack,
                  height: 50,
                  onPressed: () => Navigator.of(context).pop(false),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                flex: 2,
                child: AppButton(
                  label: s.checkoutConfirmOrder,
                  height: 50,
                  onPressed: () => Navigator.of(context).pop(true),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _line(
    String label,
    String value, {
    Color? color,
    required HugeIconData icon,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 2),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          HugeIcon(
            icon: icon,
            color: color ?? AppColors.textSecondary,
            size: 18,
          ),
          const SizedBox(width: 10),
          Expanded(child: Text(label, style: AppText.bodyMuted)),
          const SizedBox(width: 8),
          Flexible(
            child: Text(
              value,
              style: AppText.body.copyWith(
                color: color,
                fontWeight: FontWeight.w600,
              ),
              textAlign: TextAlign.end,
            ),
          ),
        ],
      ),
    );
  }
}
