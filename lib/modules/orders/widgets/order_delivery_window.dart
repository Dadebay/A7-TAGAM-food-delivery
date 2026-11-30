import 'package:material_ui/material_ui.dart';
import '../../../core/localization/app_strings.dart';
import '../../../core/models/delivery_slot.dart';
import '../../../core/models/order.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_text_styles.dart';

class OrderDeliveryWindow extends StatelessWidget {
  const OrderDeliveryWindow({
    super.key,
    required this.order,
    required this.strings,
  });
  final CustomerOrder order;
  final AppStrings strings;
  @override
  Widget build(BuildContext context) {
    final start = order.scheduledDeliveryAt ?? order.deliveryWindowStartAt;
    if (start == null) return const SizedBox.shrink();
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.symmetric(vertical: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.brandLight.withValues(alpha: 0.3),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '${strings.deliveryTimeTitle}: ${ashgabatTime(start)}',
            style: AppText.body.copyWith(fontWeight: FontWeight.w700),
          ),
        ],
      ),
    );
  }
}
