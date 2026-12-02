part of 'checkout_screen.dart';

/// Shared white, rounded, softly-shadowed surface every checkout section
/// sits on — the one visual unit the whole screen is built from.
class _Card extends StatelessWidget {
  const _Card({required this.child, this.padding = const EdgeInsets.all(18)});

  final Widget child;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: padding,
      decoration: BoxDecoration(
        color: AppColors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: AppColors.shadow,
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: child,
    );
  }
}

/// Small tinted circle carrying a section's glyph — the same soft-badge
/// language repeated once per card so the eye can jump straight to the part
/// of checkout it's looking for (where / what / how much).
class _SectionIcon extends StatelessWidget {
  const _SectionIcon({required this.icon, required this.color, this.size = 34});

  final HugeIconData icon;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        shape: BoxShape.circle,
      ),
      child: Center(
        child: HugeIcon(icon: icon, color: color, size: size * 0.5),
      ),
    );
  }
}

class _AddressCard extends StatelessWidget {
  const _AddressCard({
    required this.address,
    required this.strings,
    required this.onTap,
    required this.isCurrentLocation,
    required this.locating,
    required this.hasSaved,
    required this.onUseLocation,
    required this.onPickSaved,
  });

  final DeliveryAddress? address;
  final AppStrings strings;
  final VoidCallback onTap;
  final bool isCurrentLocation;
  final bool locating;
  final bool hasSaved;
  final VoidCallback onUseLocation;
  final VoidCallback onPickSaved;

  @override
  Widget build(BuildContext context) {
    final current = address;
    return _Card(
      padding: EdgeInsets.zero,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // The address itself — tapping it opens the map to fine-tune.
          Material(
            color: Colors.transparent,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
            child: InkWell(
              onTap: onTap,
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(20),
              ),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 12, 14),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _SectionIcon(
                      icon: AppIcons.location,
                      color: isCurrentLocation
                          ? AppColors.success
                          : AppColors.onBrand,
                      size: 40,
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          // Wrap, not Row: label + badge wrap onto a second line on
                          // narrow phones instead of overflowing.
                          Wrap(
                            spacing: 8,
                            runSpacing: 4,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              Text(
                                strings.deliveryAddressLabel,
                                style: AppText.label,
                              ),
                              if (isCurrentLocation && !locating)
                                _AddressBadge(
                                  label: strings.currentLocationBadge,
                                ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          if (locating)
                            Row(
                              children: [
                                const SizedBox(
                                  width: 14,
                                  height: 14,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: AppColors.orange,
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Flexible(
                                  child: Text(
                                    strings.locatingAddress,
                                    style: AppText.bodyMuted,
                                  ),
                                ),
                              ],
                            )
                          else if (current == null)
                            Text(
                              strings.pickOnMap,
                              style: AppText.h2.copyWith(fontSize: 16),
                            )
                          else ...[
                            Text(
                              current.fullLine(
                                districtLabel: strings.districtLabel,
                                houseLabel: strings.houseLabel,
                              ),
                              style: AppText.h2.copyWith(
                                fontSize: 16,
                                height: 1.3,
                              ),
                            ),
                            if (current.entrance != null ||
                                current.floor != null ||
                                current.apartment != null) ...[
                              const SizedBox(height: 4),
                              Text(
                                current.detailLine(
                                  entranceLabel: strings.entranceLabel,
                                  floorLabel: strings.floorLabel,
                                  apartmentLabel: strings.apartmentLabel,
                                ),
                                style: AppText.bodyMuted,
                              ),
                            ],
                            if (current.note != null) ...[
                              const SizedBox(height: 6),
                              Text(
                                current.note!,
                                style: AppText.bodyMuted.copyWith(
                                  fontStyle: FontStyle.italic,
                                ),
                              ),
                            ],
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.neutralGrey,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const HugeIcon(
                            icon: AppIcons.edit,
                            color: AppColors.onBrand,
                            size: 14,
                          ),
                          const SizedBox(width: 5),
                          Text(
                            strings.changeAddress,
                            style: AppText.chip.copyWith(
                              color: AppColors.onBrand,
                              fontSize: 12,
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
          const Divider(height: 1, color: AppColors.divider),
          Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                Expanded(
                  child: _AddressActionButton(
                    icon: HugeIcons.strokeRoundedGps01,
                    label: strings.useMyLocation,
                    selected: isCurrentLocation,
                    onTap: locating ? null : onUseLocation,
                  ),
                ),
                if (hasSaved) ...[
                  const SizedBox(width: 10),
                  Expanded(
                    child: _AddressActionButton(
                      icon: HugeIcons.strokeRoundedBookmark02,
                      label: strings.pickFromSaved,
                      selected: false,
                      onTap: onPickSaved,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _AddressBadge extends StatelessWidget {
  const _AddressBadge({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: AppColors.successSoft,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: AppText.chip.copyWith(color: AppColors.success, fontSize: 11),
      ),
    );
  }
}

class _AddressActionButton extends StatelessWidget {
  const _AddressActionButton({
    required this.icon,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final HugeIconData icon;
  final String label;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final enabled = onTap != null;
    final color = enabled ? AppColors.onBrand : AppColors.textMuted;
    return Material(
      color: selected
          ? AppColors.brandLight.withValues(alpha: 0.35)
          : AppColors.neutralGrey,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          constraints: const BoxConstraints(minHeight: 46),
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: selected ? AppColors.brandSurface : AppColors.divider,
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              HugeIcon(icon: icon, color: color, size: 18),
              const SizedBox(width: 8),
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  softWrap: false,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.center,
                  style: AppText.chip.copyWith(color: color, fontSize: 13),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SavedAddressSheet extends StatelessWidget {
  const _SavedAddressSheet({
    required this.strings,
    required this.items,
    required this.current,
  });

  final AppStrings strings;
  final List<SavedAddress> items;
  final DeliveryAddress? current;

  bool _isSelected(SavedAddress item) =>
      current != null &&
      (item.address.point.latitude - current!.point.latitude).abs() < 0.00005 &&
      (item.address.point.longitude - current!.point.longitude).abs() < 0.00005;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.of(context).size.height * 0.75,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Center(
              child: Container(
                margin: const EdgeInsets.only(top: 10),
                width: 44,
                height: 4,
                decoration: BoxDecoration(
                  color: AppColors.divider,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 12),
              child: Row(
                children: [
                  Expanded(
                    child: Text(strings.savedAddresses, style: AppText.h2),
                  ),
                  if (items.isNotEmpty)
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.neutralGrey,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text('${items.length}', style: AppText.chip),
                    ),
                ],
              ),
            ),
            if (items.isEmpty)
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
                child: Text(
                  strings.savedAddressesEmpty,
                  style: AppText.bodyMuted,
                ),
              )
            else
              Flexible(
                child: ListView.separated(
                  shrinkWrap: true,
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                  itemCount: items.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (context, index) {
                    final item = items[index];
                    final selected = _isSelected(item);
                    final hasLabel =
                        item.label != null && item.label!.isNotEmpty;
                    return Material(
                      color: selected
                          ? AppColors.brandLight.withValues(alpha: 0.3)
                          : AppColors.white,
                      borderRadius: BorderRadius.circular(16),
                      child: InkWell(
                        onTap: () => Navigator.of(context).pop(item),
                        borderRadius: BorderRadius.circular(16),
                        child: Container(
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: selected
                                  ? AppColors.brandSurface
                                  : AppColors.divider,
                              width: selected ? 1.5 : 1,
                            ),
                          ),
                          child: Row(
                            children: [
                              _SectionIcon(
                                icon: AppIcons.location,
                                color: selected
                                    ? AppColors.onBrand
                                    : AppColors.textSecondary,
                                size: 40,
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      hasLabel
                                          ? item.label!
                                          : item.address.district,
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: AppText.h2.copyWith(fontSize: 15),
                                    ),
                                    if (hasLabel) ...[
                                      const SizedBox(height: 2),
                                      Text(
                                        item.address.district,
                                        maxLines: 2,
                                        overflow: TextOverflow.ellipsis,
                                        style: AppText.bodyMuted,
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                              const SizedBox(width: 8),
                              if (selected)
                                const HugeIcon(
                                  icon: AppIcons.checkCircle,
                                  color: AppColors.success,
                                  size: 24,
                                ),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _ItemsCard extends StatelessWidget {
  const _ItemsCard({required this.cart, required this.strings});

  final CartProvider cart;
  final AppStrings strings;

  @override
  Widget build(BuildContext context) {
    return _Card(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _SectionIcon(icon: AppIcons.package, color: AppColors.orange),
              const SizedBox(width: 12),
              Text(strings.itemsSummaryLabel, style: AppText.label),
              const Spacer(),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: AppColors.cream,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  strings.dishesCount(cart.itemCount),
                  style: AppText.chip.copyWith(color: AppColors.textSecondary),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          for (final item in cart.items) ...[
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Row(
                children: [
                  SizedBox(
                    width: 44,
                    height: 44,
                    child: DishThumbnail(
                      dish: item.dish,
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          item.displayName,
                          style: AppText.body.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        const SizedBox(height: 2),
                        Text(
                          '${item.quantity} × ${Fmt.money(item.unitPrice)}',
                          style: AppText.bodyMuted,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    Fmt.money(item.lineTotal),
                    style: AppText.body.copyWith(fontWeight: FontWeight.w700),
                  ),
                ],
              ),
            ),
            if (item != cart.items.last)
              const Padding(
                padding: EdgeInsets.only(bottom: 12),
                child: Divider(height: 1),
              ),
          ],
        ],
      ),
    );
  }
}

/// Free-text note for the whole order — sent as `customerNote`, shown in
/// the admin and printed on the main and kitchen receipts (see
/// `OrderRepository.place`). Always visible rather than collapsed like the
/// promo field: unlike a code, there's nothing to "apply" here, so a plain
/// multi-line box is the whole interaction. The outline brightens to green
/// on focus — the same feedback the cancel-order reason field uses — so a
/// tap reads as "writing" rather than just a static text box.
class _OrderCommentField extends StatefulWidget {
  const _OrderCommentField({required this.controller, required this.strings});

  final TextEditingController controller;
  final AppStrings strings;

  @override
  State<_OrderCommentField> createState() => _OrderCommentFieldState();
}

class _OrderCommentFieldState extends State<_OrderCommentField> {
  late final FocusNode _focusNode = FocusNode()..addListener(_onFocusChange);
  bool _focused = false;
  OverlayEntry? _doneBar;

  void _onFocusChange() {
    setState(() => _focused = _focusNode.hasFocus);
    if (_focusNode.hasFocus) {
      _showDoneBar();
    } else {
      _removeDoneBar();
    }
  }

  /// A multiline field gets a newline key instead of "done", so iOS offers no
  /// way out of the keyboard at all. This is the accessory bar native apps put
  /// there: pinned directly above the keyboard, impossible to miss.
  void _showDoneBar() {
    if (_doneBar != null) return;
    final overlay = Overlay.maybeOf(context);
    if (overlay == null) return;
    _doneBar = OverlayEntry(
      builder: (overlayContext) => Positioned(
        left: 0,
        right: 0,
        bottom: MediaQuery.of(overlayContext).viewInsets.bottom,
        child: Material(
          color: AppColors.neutralGrey,
          child: SafeArea(
            top: false,
            child: SizedBox(
              height: 44,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  TextButton(
                    onPressed: _focusNode.unfocus,
                    style: TextButton.styleFrom(
                      foregroundColor: AppColors.onBrand,
                      padding: const EdgeInsets.symmetric(horizontal: 18),
                    ),
                    child: Text(
                      widget.strings.keyboardDoneAction,
                      style: AppText.body.copyWith(
                        fontWeight: FontWeight.w600,
                        color: AppColors.brand,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    overlay.insert(_doneBar!);
  }

  void _removeDoneBar() {
    _doneBar?.remove();
    _doneBar = null;
  }

  @override
  void dispose() {
    _removeDoneBar();
    _focusNode.removeListener(_onFocusChange);
    _focusNode.dispose();
    super.dispose();
  }

  static OutlineInputBorder _border(Color color, {double width = 1.3}) =>
      OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: color, width: width),
      );

  @override
  Widget build(BuildContext context) {
    final s = widget.strings;
    return _Card(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _SectionIcon(
                icon: AppIcons.note,
                color: AppColors.onBrand,
                size: 30,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  s.orderCommentLabel,
                  style: AppText.body.copyWith(fontWeight: FontWeight.w600),
                ),
              ),
              // Only shown while writing — a quiet nudge that this is
              // optional, without permanently taking up header space.
              AnimatedOpacity(
                opacity: _focused ? 1 : 0,
                duration: const Duration(milliseconds: 160),
                child: Text(
                  s.orderCommentOptional,
                  style: AppText.bodyMuted.copyWith(fontSize: 11),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          TextField(
            controller: widget.controller,
            focusNode: _focusNode,
            minLines: 2,
            maxLines: 5,
            maxLength: 500,
            textCapitalization: TextCapitalization.sentences,
            style: AppText.body,
            cursorColor: AppColors.brand,
            decoration: InputDecoration(
              isDense: true,
              filled: true,
              fillColor: _focused ? AppColors.white : AppColors.neutralGrey,
              contentPadding: const EdgeInsets.all(14),
              border: _border(AppColors.divider, width: 1.1),
              enabledBorder: _border(AppColors.divider, width: 1.1),
              focusedBorder: _border(AppColors.brand),
              hintText: s.orderCommentHint,
              hintStyle: AppText.bodyMuted,
              counterStyle: AppText.bodyMuted.copyWith(fontSize: 11),
            ),
          ),
        ],
      ),
    );
  }
}
