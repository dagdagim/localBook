import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/i18n/app_strings.dart';
import '../core/network/api_client.dart';
import '../core/theme/app_theme.dart';
import '../models/localbook_models.dart';
import '../providers/auth_provider.dart';
import 'auth/auth_screens.dart';

class BookingSheet extends StatefulWidget {
  final String businessId;
  final String businessName;
  final ServiceModel service;

  const BookingSheet({
    super.key,
    required this.businessId,
    required this.businessName,
    required this.service,
  });

  @override
  State<BookingSheet> createState() => _BookingSheetState();
}

class _BookingSheetState extends State<BookingSheet> {
  DateTime _selectedDate = DateTime.now().add(const Duration(days: 1));
  List<BookingSlotModel> _slots = [];
  bool _isClosed = false;
  bool _loadingSlots = true;
  String? _selectedTime;
  int _guestCount = 2;
  final _notesController = TextEditingController();
  bool _submitting = false;
  String? _createdRef;
  String? _stripeInfo;

  @override
  void initState() {
    super.initState();
    _loadSlots();
  }

  @override
  void dispose() {
    _notesController.dispose();
    super.dispose();
  }

  String get _ymd => DateFormat('yyyy-MM-dd').format(_selectedDate);

  Future<void> _loadSlots() async {
    setState(() {
      _loadingSlots = true;
      _selectedTime = null;
    });
    try {
      final api = context.read<ApiClient>();
      final data = await api.request(
        '/bookings/slots?businessId=${widget.businessId}&serviceId=${widget.service.id}&date=$_ymd',
      ) as Map<String, dynamic>;
      if (mounted) {
        setState(() {
          _isClosed = data['isClosed'] as bool? ?? false;
          _slots = (data['slots'] as List<dynamic>? ?? [])
              .map((e) => BookingSlotModel.fromJson(e as Map<String, dynamic>))
              .toList();
        });
      }
    } catch (_) {
      if (mounted) setState(() => _slots = []);
    } finally {
      if (mounted) setState(() => _loadingSlots = false);
    }
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _selectedDate,
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 90)),
    );
    if (picked != null) {
      setState(() => _selectedDate = picked);
      await _loadSlots();
    }
  }

  Future<void> _submitBooking() async {
    if (_selectedTime == null) return;
    setState(() {
      _submitting = true;
      _stripeInfo = null;
    });

    try {
      final api = context.read<ApiClient>();
      final created = await api.request(
        '/bookings',
        method: 'POST',
        body: {
          'businessId': widget.businessId,
          'serviceId': widget.service.id,
          'bookingDate': _ymd,
          'startTime': _selectedTime,
          'guestCount': _guestCount,
          if (_notesController.text.trim().isNotEmpty)
            'customerNotes': _notesController.text.trim(),
          'payNow': widget.service.priceCents > 0,
        },
      ) as Map<String, dynamic>;

      final bookingId = created['id'] as String;
      final refCode = created['referenceCode'] as String;

      if (widget.service.priceCents > 0) {
        try {
          final checkout = await api.request(
            '/payments/checkout',
            method: 'POST',
            body: {'bookingId': bookingId},
          ) as Map<String, dynamic>;
          final url = checkout['checkoutUrl'] as String?;
          if (url != null) {
            await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
          }
        } on ApiException catch (payErr) {
          _stripeInfo =
              '${payErr.message} Your reservation slot is held as Pending.';
        }
      }

      if (mounted) {
        setState(() => _createdRef = refCode);
      }
    } catch (err) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(err.toString())),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final s = context.watch<LocaleProvider>().strings;

    return Padding(
      padding: EdgeInsets.fromLTRB(
        20,
        20,
        20,
        MediaQuery.of(context).viewInsets.bottom + 24,
      ),
      child: SingleChildScrollView(
        child: !auth.isAuthenticated
            ? Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text('Sign in to reserve', style: AppTheme.editorialDisplay(size: 22)),
                  const SizedBox(height: 8),
                  const Text(
                    'Please sign in with your LocalBook account to confirm your reservation and view booking history.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 13, color: AppColors.inkSecondary),
                  ),
                  const SizedBox(height: 18),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: () {
                        Navigator.pop(context);
                        Navigator.of(context).push(
                          MaterialPageRoute(builder: (_) => const LoginScreen()),
                        );
                      },
                      child: Text(s.signIn),
                    ),
                  ),
                ],
              )
            : _createdRef != null
                ? Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          const Icon(LucideIcons.circleCheck, color: AppColors.sage, size: 22),
                          const SizedBox(width: 8),
                          Text('Reservation Created', style: AppTheme.editorialDisplay(size: 22)),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Text(
                        'Reference: $_createdRef · $_ymd at $_selectedTime',
                        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
                      ),
                      if (_stripeInfo != null) ...[
                        const SizedBox(height: 10),
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: AppColors.ochreSoft,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            _stripeInfo!,
                            style: const TextStyle(fontSize: 12.5, color: AppColors.inkSecondary),
                          ),
                        ),
                      ],
                      const SizedBox(height: 18),
                      SizedBox(
                        width: double.infinity,
                        child: ElevatedButton(
                          onPressed: () => Navigator.pop(context),
                          child: const Text('Done'),
                        ),
                      ),
                    ],
                  )
                : Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(widget.businessName, style: AppTheme.editorialDisplay(size: 22)),
                      Text(
                        '${s.pick(widget.service.name, widget.service.nameAm)} · ${widget.service.durationMinutes} min',
                        style: const TextStyle(fontSize: 13, color: AppColors.inkMuted),
                      ),
                      const SizedBox(height: 18),
                      Text(
                        s.chooseDate,
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 8),
                      OutlinedButton.icon(
                        onPressed: _pickDate,
                        icon: const Icon(LucideIcons.calendarDays, size: 16),
                        label: Text(_ymd),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        s.chooseSlot,
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 8),
                      if (_loadingSlots)
                        const Padding(
                          padding: EdgeInsets.all(16),
                          child: Center(child: CircularProgressIndicator(color: AppColors.accent)),
                        )
                      else if (_isClosed)
                        const Text('Venue is closed on this day.')
                      else if (_slots.where((slot) => slot.available).isEmpty)
                        const Text('No available slots remain for this date.')
                      else
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: _slots.map((slot) {
                            final selected = _selectedTime == slot.startTime;
                            return ChoiceChip(
                              label: Text(slot.startTime),
                              selected: selected,
                              onSelected: slot.available
                                  ? (_) => setState(() => _selectedTime = slot.startTime)
                                  : null,
                            );
                          }).toList(),
                        ),
                      const SizedBox(height: 16),
                      Row(
                        children: [
                          Text(
                            '${s.guestsLabel}: ',
                            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                          ),
                          IconButton(
                            onPressed: _guestCount > 1
                                ? () => setState(() => _guestCount--)
                                : null,
                            icon: const Icon(Icons.remove_circle_outline),
                          ),
                          Text(
                            '$_guestCount',
                            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                          ),
                          IconButton(
                            onPressed: _guestCount < 20
                                ? () => setState(() => _guestCount++)
                                : null,
                            icon: const Icon(Icons.add_circle_outline),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      TextField(
                        controller: _notesController,
                        decoration: InputDecoration(labelText: s.notesLabel),
                        maxLines: 2,
                      ),
                      const SizedBox(height: 18),
                      SizedBox(
                        width: double.infinity,
                        child: ElevatedButton.icon(
                          onPressed: _selectedTime != null && !_submitting ? _submitBooking : null,
                          icon: _submitting
                              ? const SizedBox(
                                  width: 16,
                                  height: 16,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: Colors.white,
                                  ),
                                )
                              : const Icon(LucideIcons.creditCard, size: 17),
                          label: Text(
                            widget.service.priceCents == 0
                                ? s.confirmFree
                                : '${s.continueStripe} (\$${(widget.service.priceCents / 100).toStringAsFixed(2)})',
                          ),
                        ),
                      ),
                    ],
                  ),
      ),
    );
  }
}
