import 'package:material_ui/material_ui.dart';
import 'package:hugeicons/hugeicons.dart';
import 'package:provider/provider.dart';

import '../../core/localization/locale_provider.dart';
import '../../core/services/app_update_service.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_text_styles.dart';
import '../../core/widgets/app_button.dart';

/// The polite half of the update flow: a newer build exists, but this one
/// still works.
///
/// Shown at most once per launch and dismissible every way a sheet can be —
/// the button, the barrier, the drag. An optional update that nags is how
/// customers learn to ignore the required one.
Future<void> showOptionalUpdateSheet(BuildContext context) async {
  final update = context.read<AppUpdateService>();
  if (!update.shouldPromptOptional) return;
  update.dismissOptional();

  await showModalBottomSheet<void>(
    context: context,
    backgroundColor: Colors.transparent,
    isScrollControlled: true,
    builder: (sheetContext) => const _OptionalUpdateSheet(),
  );
}

class _OptionalUpdateSheet extends StatelessWidget {
  const _OptionalUpdateSheet();

  /// Release notes arrive as one string; each line becomes a bullet so a
  /// list of changes reads as a list rather than a wall of text.
  static List<String> _bullets(String? notes) => (notes ?? '')
      .split(RegExp(r'[\r\n]+'))
      .map((line) => line.replaceFirst(RegExp(r'^\s*[-•*]\s*'), '').trim())
      .where((line) => line.isNotEmpty)
      .toList();

  @override
  Widget build(BuildContext context) {
    final s = context.s;
    final update = context.read<AppUpdateService>();
    final bullets = _bullets(
      update.info?.releaseNotes(
        context.watch<LocaleProvider>().locale.languageCode,
      ),
    );
    final latest = update.info?.latestVersion;
    final current = update.currentVersion;
    final showVersions =
        latest != null && latest.isNotEmpty && current.isNotEmpty;

    return Container(
      decoration: const BoxDecoration(
        color: AppColors.white,
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      padding: const EdgeInsets.fromLTRB(24, 12, 24, 20),
      child: SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 44,
              height: 4,
              decoration: BoxDecoration(
                color: AppColors.divider,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            const SizedBox(height: 26),
            // Soft halo → disc → icon, so the sheet has one clear focal point.
            Container(
              width: 112,
              height: 112,
              decoration: const BoxDecoration(
                shape: BoxShape.circle,
                color: AppColors.orangeSoft,
              ),
              alignment: Alignment.center,
              child: Container(
                width: 80,
                height: 80,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: AppColors.white,
                  boxShadow: [
                    BoxShadow(
                      color: AppColors.orange.withValues(alpha: 0.22),
                      blurRadius: 18,
                      offset: const Offset(0, 6),
                    ),
                  ],
                ),
                alignment: Alignment.center,
                child: const HugeIcon(
                  icon: HugeIcons.strokeRoundedDownload04,
                  color: AppColors.orange,
                  size: 38,
                ),
              ),
            ),
            const SizedBox(height: 20),
            Text(
              s.updateAvailableTitle,
              textAlign: TextAlign.center,
              style: AppText.h1.copyWith(
                fontSize: 22,
                color: AppColors.textPrimary,
              ),
            ),
            if (showVersions) ...[
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 6,
                ),
                decoration: BoxDecoration(
                  color: AppColors.neutralGrey,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  '$current  →  $latest',
                  style: AppText.chip.copyWith(
                    color: AppColors.textSecondary,
                    fontSize: 13,
                  ),
                ),
              ),
            ],
            const SizedBox(height: 18),
            if (bullets.isEmpty)
              Text(
                s.updateAvailableBody,
                textAlign: TextAlign.center,
                style: AppText.bodyMuted.copyWith(height: 1.45),
              )
            else
              Container(
                width: double.infinity,
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
                decoration: BoxDecoration(
                  color: AppColors.brandLight.withValues(alpha: 0.28),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxHeight: 180),
                  child: SingleChildScrollView(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        for (final line in bullets)
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 4),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Padding(
                                  padding: EdgeInsets.only(top: 2),
                                  child: Icon(
                                    Icons.check_circle_rounded,
                                    size: 18,
                                    color: AppColors.orange,
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    line,
                                    style: AppText.body.copyWith(
                                      color: AppColors.textPrimary,
                                      height: 1.35,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
            const SizedBox(height: 22),
            AppButton(
              label: s.updateNow,
              onPressed: () {
                Navigator.of(context).pop();
                update.openStore();
              },
            ),
            const SizedBox(height: 4),
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: Text(
                s.updateLater,
                style: AppText.body.copyWith(color: AppColors.textSecondary),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
