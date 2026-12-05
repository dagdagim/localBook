import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/i18n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/localbook_models.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/editorial_widgets.dart';
import '../auth/auth_screens.dart';
import '../business_detail_screen.dart';

class BookingsScreen extends StatefulWidget {
  const BookingsScreen({super.key});

  @override
  State<BookingsScreen> createState() => _BookingsScreenState();
}

class _BookingsScreenState extends State<BookingsScreen> {
  List<BookingModel> _bookings = [];
  bool _loading = false;
  String _statusFilter = '';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    final auth = context.read<AuthProvider>();
    if (!auth.isAuthenticated) return;
    setState(() => _loading = true);
    try {
      final api = context.read<ApiClient>();
      final q = _statusFilter.isNotEmpty ? '?status=$_statusFilter' : '';
      final list = await api.request('/bookings/mine$q') as List<dynamic>;
      if (mounted) {
        setState(() {
          _bookings = list
              .map((e) => BookingModel.fromJson(e as Map<String, dynamic>))
              .toList();
        });
      }
    } catch (_) {
      // Ignore transient error
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _payNow(String bookingId) async {
    try {
      final res = await context.read<ApiClient>().request(
        '/payments/checkout',
        method: 'POST',
        body: {'bookingId': bookingId},
      ) as Map<String, dynamic>;
      final url = res['checkoutUrl'] as String?;
      if (url != null) {
        await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
      }
    } catch (err) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err.toString())));
      }
    }
  }

  Future<void> _cancelBooking(BookingModel b) async {
    final reasonController = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Cancel ${b.referenceCode}'),
        content: TextField(
          controller: reasonController,
          decoration: const InputDecoration(labelText: 'Cancellation reason'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Back')),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Confirm Cancel'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await context.read<ApiClient>().request(
        '/bookings/${b.id}/cancel',
        method: 'POST',
        body: {
          'reason': reasonController.text.trim().isEmpty
              ? 'Customer cancelled'
              : reasonController.text.trim(),
        },
      );
      await _load();
    } catch (err) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err.toString())));
      }
    }
  }

  Future<void> _rescheduleBooking(BookingModel b) async {
    var chosenDate = DateTime.tryParse(b.bookingDate) ?? DateTime.now().add(const Duration(days: 1));
    if (chosenDate.isBefore(DateTime.now())) {
      chosenDate = DateTime.now().add(const Duration(days: 1));
    }
    List<BookingSlotModel> slots = [];
    String? chosenTime;
    var loadingSlots = true;

    Future<void> fetchSlots(StateSetter setSheetState) async {
      setSheetState(() {
        loadingSlots = true;
        chosenTime = null;
      });
      try {
        final ymd = DateFormat('yyyy-MM-dd').format(chosenDate);
        final res = await context.read<ApiClient>().request(
          '/bookings/slots?businessId=${b.businessId}&serviceId=${b.serviceId}&date=$ymd',
        ) as Map<String, dynamic>;
        slots = (res['slots'] as List<dynamic>? ?? [])
            .map((e) => BookingSlotModel.fromJson(e as Map<String, dynamic>))
            .where((s) => s.available)
            .toList();
      } catch (_) {
        slots = [];
      } finally {
        setSheetState(() => loadingSlots = false);
      }
    }

    var initialized = false;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.elevated,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          if (!initialized) {
            initialized = true;
            Future.microtask(() => fetchSlots(setSheetState));
          }
          final ymd = DateFormat('yyyy-MM-dd').format(chosenDate);
          return Padding(
            padding: const EdgeInsets.fromLTRB(20, 20, 20, 28),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Reschedule ${b.referenceCode}', style: AppTheme.editorialDisplay(size: 20)),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: () async {
                    final picked = await showDatePicker(
                      context: ctx,
                      initialDate: chosenDate,
                      firstDate: DateTime.now(),
                      lastDate: DateTime.now().add(const Duration(days: 90)),
                    );
                    if (picked != null) {
                      chosenDate = picked;
                      await fetchSlots(setSheetState);
                    }
                  },
                  icon: const Icon(LucideIcons.calendarDays, size: 15),
                  label: Text(ymd),
                ),
                const SizedBox(height: 12),
                if (loadingSlots)
                  const Center(child: CircularProgressIndicator(color: AppColors.accent))
                else if (slots.isEmpty)
                  const Text('No open slots on this date.', style: TextStyle(fontSize: 12.5))
                else
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: slots
                        .map(
                          (slot) => ChoiceChip(
                            label: Text(slot.startTime),
                            selected: chosenTime == slot.startTime,
                            onSelected: (_) => setSheetState(() => chosenTime = slot.startTime),
                          ),
                        )
                        .toList(),
                  ),
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: chosenTime == null
                        ? null
                        : () async {
                            try {
                              await context.read<ApiClient>().request(
                                '/bookings/${b.id}/reschedule',
                                method: 'POST',
                                body: {'bookingDate': ymd, 'startTime': chosenTime},
                              );
                              if (ctx.mounted) Navigator.pop(ctx);
                              await _load();
                            } catch (err) {
                              if (mounted) {
                                ScaffoldMessenger.of(context)
                                    .showSnackBar(SnackBar(content: Text(err.toString())));
                              }
                            }
                          },
                    child: const Text('Confirm New Time'),
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  Future<void> _leaveReview(BookingModel b) async {
    var rating = 5;
    final titleController = TextEditingController();
    final commentController = TextEditingController();

    final submitted = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Review ${b.businessName}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(
                  5,
                  (i) => IconButton(
                    onPressed: () => setDialogState(() => rating = i + 1),
                    icon: Icon(
                      LucideIcons.star,
                      color: i < rating ? AppColors.ochreStar : AppColors.borderStrong,
                    ),
                  ),
                ),
              ),
              TextField(
                controller: titleController,
                decoration: const InputDecoration(labelText: 'Title'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: commentController,
                maxLines: 3,
                decoration: const InputDecoration(labelText: 'Your review'),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Publish')),
          ],
        ),
      ),
    );

    if (submitted != true || !mounted) return;
    try {
      await context.read<ApiClient>().request(
        '/reviews',
        method: 'POST',
        body: {
          'bookingId': b.id,
          'rating': rating,
          'title': titleController.text.trim(),
          'comment': commentController.text.trim(),
        },
      );
      await _load();
    } catch (err) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err.toString())));
      }
    }
  }

  EditorialBadge _statusBadge(String status) {
    switch (status) {
      case 'CONFIRMED':
        return EditorialBadge.sage(status);
      case 'PENDING':
        return EditorialBadge.ochre(status);
      case 'CANCELLED':
        return EditorialBadge.crimson(status);
      default:
        return EditorialBadge(label: status);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final s = context.watch<LocaleProvider>().strings;

    if (!auth.isAuthenticated) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: EmptyView(
            icon: LucideIcons.calendarDays,
            title: 'Your Reservations',
            message: 'Sign in to view upcoming slots, receipts, and verified reviews.',
            action: ElevatedButton(
              onPressed: () async {
                final ok = await Navigator.of(context).push<bool>(
                  MaterialPageRoute(builder: (_) => const LoginScreen()),
                );
                if (ok == true) _load();
              },
              child: Text(s.signIn),
            ),
          ),
        ),
      );
    }

    return Column(
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: Row(
            children: ['', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((st) {
              return Padding(
                padding: const EdgeInsets.only(right: 8),
                child: ChoiceChip(
                  label: Text(st.isEmpty ? 'All' : st),
                  selected: _statusFilter == st,
                  onSelected: (_) {
                    setState(() => _statusFilter = st);
                    _load();
                  },
                ),
              );
            }).toList(),
          ),
        ),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator(color: AppColors.accent))
              : _bookings.isEmpty
                  ? Padding(
                      padding: const EdgeInsets.all(20),
                      child: Center(
                        child: EmptyView(
                          icon: LucideIcons.calendarDays,
                          title: 'No bookings yet',
                          message: 'Explore curated restaurants, spas, and studios to reserve.',
                        ),
                      ),
                    )
                  : RefreshIndicator(
                      onRefresh: _load,
                      child: ListView.separated(
                        padding: const EdgeInsets.all(16),
                        itemCount: _bookings.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 12),
                        itemBuilder: (context, idx) {
                          final b = _bookings[idx];
                          return Container(
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: AppColors.elevated,
                              borderRadius: BorderRadius.circular(18),
                              boxShadow: AppShadows.card,
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Text(
                                      b.referenceCode,
                                      style: const TextStyle(
                                        fontFamily: 'monospace',
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w700,
                                        color: AppColors.inkMuted,
                                      ),
                                    ),
                                    const Spacer(),
                                    _statusBadge(b.status),
                                  ],
                                ),
                                const SizedBox(height: 10),
                                InkWell(
                                  onTap: () => Navigator.of(context).push(
                                    MaterialPageRoute(
                                      builder: (_) =>
                                          BusinessDetailScreen(slugOrId: b.businessSlug),
                                    ),
                                  ),
                                  child: Text(
                                    s.pick(b.businessName, b.businessNameAm),
                                    style: AppTheme.editorialDisplay(size: 20),
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  '${s.pick(b.serviceName, b.serviceNameAm)} · ${b.bookingDate} at ${b.startTime} · ${b.guestCount} guest(s)',
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    color: AppColors.inkSecondary,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  '${b.totalAmountCents == 0 ? 'Free' : '\$${(b.totalAmountCents / 100).toStringAsFixed(2)}'} · Payment: ${b.paymentStatus}',
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w600,
                                    color: AppColors.inkPrimary,
                                  ),
                                ),
                                const SizedBox(height: 12),
                                Wrap(
                                  spacing: 8,
                                  runSpacing: 8,
                                  children: [
                                    if (b.status == 'PENDING' &&
                                        b.paymentStatus != 'PAID' &&
                                        b.totalAmountCents > 0)
                                      ElevatedButton.icon(
                                        onPressed: () => _payNow(b.id),
                                        style: ElevatedButton.styleFrom(
                                          minimumSize: const Size(0, 38),
                                          padding: const EdgeInsets.symmetric(horizontal: 14),
                                        ),
                                        icon: const Icon(LucideIcons.creditCard, size: 14),
                                        label: const Text('Pay Now', style: TextStyle(fontSize: 12.5)),
                                      ),
                                    if (b.receiptUrl != null)
                                      OutlinedButton.icon(
                                        onPressed: () => launchUrl(
                                          Uri.parse(b.receiptUrl!),
                                          mode: LaunchMode.externalApplication,
                                        ),
                                        style: OutlinedButton.styleFrom(
                                          minimumSize: const Size(0, 38),
                                          padding: const EdgeInsets.symmetric(horizontal: 12),
                                        ),
                                        icon: const Icon(LucideIcons.externalLink, size: 13),
                                        label: const Text('Receipt', style: TextStyle(fontSize: 12.5)),
                                      ),
                                    if (b.status == 'PENDING' || b.status == 'CONFIRMED') ...[
                                      OutlinedButton.icon(
                                        onPressed: () => _rescheduleBooking(b),
                                        style: OutlinedButton.styleFrom(
                                          minimumSize: const Size(0, 38),
                                          padding: const EdgeInsets.symmetric(horizontal: 12),
                                        ),
                                        icon: const Icon(LucideIcons.rotateCcw, size: 13),
                                        label: const Text('Reschedule', style: TextStyle(fontSize: 12.5)),
                                      ),
                                      OutlinedButton(
                                        onPressed: () => _cancelBooking(b),
                                        style: OutlinedButton.styleFrom(
                                          minimumSize: const Size(0, 38),
                                          padding: const EdgeInsets.symmetric(horizontal: 12),
                                        ),
                                        child: const Text('Cancel', style: TextStyle(fontSize: 12.5)),
                                      ),
                                    ],
                                    if (b.status == 'COMPLETED' && !b.hasReview)
                                      ElevatedButton.icon(
                                        onPressed: () => _leaveReview(b),
                                        style: ElevatedButton.styleFrom(
                                          minimumSize: const Size(0, 38),
                                          padding: const EdgeInsets.symmetric(horizontal: 14),
                                        ),
                                        icon: const Icon(LucideIcons.star, size: 14),
                                        label: const Text('Write Review', style: TextStyle(fontSize: 12.5)),
                                      ),
                                  ],
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                    ),
        ),
      ],
    );
  }
}
