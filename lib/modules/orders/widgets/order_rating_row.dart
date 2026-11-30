import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/localization/app_strings.dart';
import '../../../core/models/order.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_icons.dart';
import '../../../core/theme/app_text_styles.dart';
import '../../../core/widgets/app_snack_bar.dart';
import '../order_provider.dart';

/// Five tappable stars once an order is delivered — shown on the order
/// detail screen and the live tracking screen alike.
///
/// Iconly's filled and outline star, not the app's usual HugeIcons set:
/// that set ships stroke weights only, and a rating is read at a glance from
/// a block of colour — a thin outline all but disappears on a white card.
class OrderRatingRow extends StatelessWidget {
  const OrderRatingRow({super.key, required this.order, required this.strings});

  final CustomerOrder order;
  final AppStrings strings;

  static const _filled = AppIcons.starFilled;
  static const _empty = AppIcons.starOutline;

  @override
  Widget build(BuildContext context) {
    final sending = context.watch<OrderProvider>().isRating(order.id);
    final rated = order.rating;

    if (rated != null) {
      return Row(
        children: [
          for (var i = 1; i <= 5; i++)
            Icon(
              i <= rated ? _filled : _empty,
              size: 24,
              color: i <= rated ? AppColors.gold : AppColors.divider,
            ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              strings.rateSaved,
              style: AppText.bodyMuted,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          strings.rateDelivery,
          style: AppText.body.copyWith(fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 6),
        Row(
          children: [
            for (var i = 1; i <= 5; i++)
              // A star is a small target, so the tap area is padded out well
              // past the glyph rather than sitting tight around it.
              InkResponse(
                onTap: sending
                    ? null
                    : () async {
                        try {
                          await context.read<OrderProvider>().rate(order, i);
                          if (context.mounted) {
                            ScaffoldMessenger.of(context).hideCurrentSnackBar();
                          }
                        } catch (_) {
                          if (!context.mounted) return;
                          AppSnackBar.show(
                            context,
                            message: strings.rateFailed,
                            kind: AppSnackKind.error,
                          );
                        }
                      },
                radius: 24,
                child: const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 5, vertical: 4),
                  child: Icon(_empty, size: 32, color: AppColors.textMuted),
                ),
              ),
          ],
        ),
        if (sending)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Row(
              children: [
                const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
                const SizedBox(width: 8),
                Text(strings.loadingHint, style: AppText.bodyMuted),
              ],
            ),
          ),
      ],
    );
  }
}
