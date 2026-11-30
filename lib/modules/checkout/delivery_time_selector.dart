import 'dart:async';
import 'package:hugeicons/hugeicons.dart';
import 'package:material_ui/material_ui.dart';
import '../../core/localization/app_strings.dart';
import '../../core/models/delivery_slot.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_text_styles.dart';

/// Refreshes only while checkout is visible. Deadlines use server time plus
/// monotonic elapsed time, so a wrong phone clock cannot offer expired slots.
class DeliveryTimeSelector extends StatefulWidget {
  const DeliveryTimeSelector({
    super.key,
    required this.basketKey,
    required this.loadSlots,
    required this.value,
    required this.onChanged,
    required this.onValidityChanged,
    required this.strings,
    this.enabled = true,
    this.busy = false,
  });
  final String basketKey;
  final Future<DeliverySlots> Function() loadSlots;
  final DeliverySlot? value;
  final ValueChanged<DeliverySlot?> onChanged;
  final ValueChanged<bool> onValidityChanged;
  final AppStrings strings;
  final bool enabled;
  final bool busy;
  @override
  State<DeliveryTimeSelector> createState() => _DeliveryTimeSelectorState();
}

class _DeliveryTimeSelectorState extends State<DeliveryTimeSelector>
    with WidgetsBindingObserver {
  DeliverySlots? _data;
  final Stopwatch _elapsed = Stopwatch();
  Timer? _timer;
  int _generation = 0;
  bool _loading = false;
  bool _failed = false;
  bool _visible = true;
  bool _resumed = true;
  bool? _reportedValidity;
  List<DeliverySlot> get _slots =>
      _data?.available(_elapsed.elapsed) ?? const [];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (widget.enabled) unawaited(_refresh());
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final wasVisible = _visible;
    _visible = TickerMode.valuesOf(context).enabled;
    if (_visible && !wasVisible && widget.enabled) {
      _reportValidity();
      unawaited(_refresh());
    }
    if (_visible) {
      _schedule();
    } else {
      _timer?.cancel();
    }
  }

  @override
  void didUpdateWidget(DeliveryTimeSelector oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.basketKey != widget.basketKey ||
        oldWidget.enabled != widget.enabled) {
      _generation++;
      _data = null;
      _timer?.cancel();
      _reportValidity();
      if (widget.enabled) unawaited(_refresh());
    } else if (oldWidget.value?.key != widget.value?.key) {
      _reportValidity();
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _resumed = state == AppLifecycleState.resumed;
    _timer?.cancel();
    if (_resumed && _visible && widget.enabled) unawaited(_refresh());
  }

  void _reportValidity() {
    final valid =
        widget.value == null ||
        _slots.any((slot) => slot.key == widget.value!.key);
    if (_reportedValidity == valid) return;
    _reportedValidity = valid;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) widget.onValidityChanged(valid);
    });
  }

  Future<void> _refresh() async {
    if (!widget.enabled) return;
    final generation = ++_generation;
    // No setState during didUpdateWidget: the pending frame already rebuilds.
    _loading = true;
    _reportValidity();
    try {
      final data = await widget.loadSlots();
      if (!mounted || generation != _generation) return;
      setState(() {
        _data = data;
        _elapsed
          ..reset()
          ..start();
        _failed = false;
        _loading = false;
      });
    } catch (_) {
      if (!mounted || generation != _generation) return;
      setState(() {
        _failed = true;
        _loading = false;
      });
    }
    if (!mounted || generation != _generation) return;
    _reportValidity();
    _schedule();
  }

  void _schedule() {
    _timer?.cancel();
    if (!_visible || !_resumed || !widget.enabled || _loading) return;
    var delay = const Duration(seconds: 30);
    final slots = _slots;
    if (slots.isNotEmpty && _data != null) {
      final remaining =
          slots.first.preparationStartsAt.difference(
            _data!.serverTime.add(_elapsed.elapsed),
          ) +
          const Duration(milliseconds: 1);
      if (remaining < delay) delay = remaining;
    }
    _timer = Timer(delay, () {
      if (!mounted) return;
      setState(() {});
      _reportValidity();
      if (ModalRoute.of(context)?.isCurrent == false || widget.busy) {
        _schedule();
        return;
      }
      unawaited(_refresh());
    });
  }

  @override
  void dispose() {
    _generation++;
    _timer?.cancel();
    _elapsed.stop();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  Future<void> _openPicker(List<DeliverySlot> slots, bool expired) async {
    final s = widget.strings;
    // `null` inside the record means "as soon as possible".
    final picked = await showModalBottomSheet<({DeliverySlot? slot})>(
      context: context,
      backgroundColor: AppColors.white,
      isScrollControlled: true,
      showDragHandle: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (sheetContext) {
        Widget option(String label, DeliverySlot? slot, {bool asap = false}) {
          final selected = widget.value?.key == slot?.key;
          return Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Material(
              color: selected ? AppColors.cream : AppColors.neutralGrey,
              borderRadius: BorderRadius.circular(14),
              child: InkWell(
                borderRadius: BorderRadius.circular(14),
                onTap: () => Navigator.of(sheetContext).pop((slot: slot)),
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 14,
                  ),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: selected ? AppColors.brand : Colors.transparent,
                      width: 1.5,
                    ),
                  ),
                  child: Row(
                    children: [
                      // Narrow grid cards skip the clock so the window and
                      // the check mark stay on one line.
                      if (asap) ...[
                        HugeIcon(
                          icon: HugeIcons.strokeRoundedFlash,
                          color: AppColors.onBrand,
                          size: 20,
                        ),
                        const SizedBox(width: 12),
                      ],
                      Expanded(
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: asap
                              ? Alignment.centerLeft
                              : Alignment.center,
                          child: Text(
                            label,
                            maxLines: 1,
                            softWrap: false,
                            style: AppText.body.copyWith(
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          );
        }

        return SafeArea(
          child: ConstrainedBox(
            constraints: BoxConstraints(
              maxHeight: MediaQuery.of(sheetContext).size.height * 0.7,
            ),
            child: ListView(
              shrinkWrap: true,
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
              children: [
                Padding(
                  padding: const EdgeInsets.only(bottom: 12, left: 4),
                  child: Text(
                    s.deliveryTimeTitle,
                    style: AppText.h2.copyWith(fontSize: 18),
                  ),
                ),
                option(s.deliveryAsap, null, asap: true),
                if (slots.isNotEmpty)
                  // Two columns of hour windows under the full-width ASAP row.
                  Wrap(
                    spacing: 8,
                    runSpacing: 0,
                    children: [
                      for (final slot in slots)
                        SizedBox(
                          width:
                              (MediaQuery.of(sheetContext).size.width -
                                  32 -
                                  8) /
                              2,
                          child: option(slot.label, slot),
                        ),
                    ],
                  ),
                if (slots.isEmpty)
                  Padding(
                    padding: const EdgeInsets.all(8),
                    child: Text(s.deliverySlotsEmpty, style: AppText.bodyMuted),
                  ),
              ],
            ),
          ),
        );
      },
    );
    // Dismissed without choosing: keep whatever was selected.
    if (picked != null && mounted) widget.onChanged(picked.slot);
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.strings;
    final slots = _slots;
    final expired =
        widget.value != null &&
        !slots.any((slot) => slot.key == widget.value!.key);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(s.deliveryTimeTitle, style: AppText.h2.copyWith(fontSize: 17)),
        const SizedBox(height: 12),
        if (!widget.enabled)
          Text(s.deliverySignIn, style: AppText.body)
        else ...[
          _TimeField(
            key: const ValueKey('delivery-time-field'),
            label: widget.value?.label ?? s.deliveryAsap,
            asap: widget.value == null,
            enabled: !widget.busy,
            onTap: () => _openPicker(slots, expired),
          ),
          const SizedBox(height: 8),
          if (_loading && _data == null) const LinearProgressIndicator(),
          if (!_loading && _data != null && slots.isEmpty)
            Text(s.deliverySlotsEmpty, style: AppText.bodyMuted),
          if (expired)
            Text(
              s.deliverySlotExpired,
              style: AppText.bodyMuted.copyWith(color: AppColors.red),
            ),
          if (_failed)
            Row(
              children: [
                Expanded(
                  child: Text(s.deliverySlotsError, style: AppText.bodyMuted),
                ),
                TextButton(
                  onPressed: _loading
                      ? null
                      : () {
                          setState(() {});
                          unawaited(_refresh());
                        },
                  child: Text(s.retry),
                ),
              ],
            ),
        ],
      ],
    );
  }
}

/// The tappable "when" row: icon, current choice and a chevron. Opens the
/// bottom sheet; "as soon as possible" is what shows until a slot is picked.
class _TimeField extends StatelessWidget {
  const _TimeField({
    super.key,
    required this.label,
    required this.asap,
    required this.enabled,
    required this.onTap,
  });

  final String label;
  final bool asap;
  final bool enabled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.cream,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: enabled ? onTap : null,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
          child: Row(
            children: [
              HugeIcon(
                icon: asap
                    ? HugeIcons.strokeRoundedFlash
                    : HugeIcons.strokeRoundedClock01,
                color: AppColors.onBrand,
                size: 22,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppText.body.copyWith(fontWeight: FontWeight.w700),
                ),
              ),
              const HugeIcon(
                icon: HugeIcons.strokeRoundedArrowDown01,
                color: AppColors.textMuted,
                size: 18,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
