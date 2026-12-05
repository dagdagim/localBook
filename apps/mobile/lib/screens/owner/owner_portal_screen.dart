import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../widgets/editorial_widgets.dart';

class OwnerPortalScreen extends StatefulWidget {
  const OwnerPortalScreen({super.key});

  @override
  State<OwnerPortalScreen> createState() => _OwnerPortalScreenState();
}

class _OwnerPortalScreenState extends State<OwnerPortalScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  Map<String, dynamic>? _analytics;
  List<Map<String, dynamic>> _businesses = [];
  List<Map<String, dynamic>> _categories = [];
  List<Map<String, dynamic>> _bookings = [];
  List<Map<String, dynamic>> _payments = [];
  Map<String, dynamic> _paySummary = {};
  Map<String, dynamic>? _subData;
  List<Map<String, dynamic>> _reviews = [];
  bool _loading = true;
  String _billingInterval = 'MONTHLY';

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 6, vsync: this);
    _loadAll();
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    setState(() => _loading = true);
    try {
      final api = context.read<ApiClient>();
      final results = await Future.wait([
        api.request('/owner/analytics'),
        api.request('/businesses/owner/mine'),
        api.request('/categories'),
        api.request('/bookings/owner'),
        api.request('/payments/owner'),
        api.request('/subscriptions/mine'),
        api.request('/reviews/owner'),
      ]);
      if (!mounted) return;
      final mine = results[1] as Map<String, dynamic>;
      final pay = results[4] as Map<String, dynamic>;
      setState(() {
        _analytics = results[0] as Map<String, dynamic>;
        _businesses = (mine['businesses'] as List<dynamic>? ?? []).cast<Map<String, dynamic>>();
        _categories = (results[2] as List<dynamic>).cast<Map<String, dynamic>>();
        _bookings = (results[3] as List<dynamic>).cast<Map<String, dynamic>>();
        _payments = (pay['items'] as List<dynamic>? ?? []).cast<Map<String, dynamic>>();
        _paySummary = (pay['summary'] as Map<String, dynamic>? ?? {});
        _subData = results[5] as Map<String, dynamic>;
        _reviews = (results[6] as List<dynamic>).cast<Map<String, dynamic>>();
      });
    } catch (err) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err.toString())));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _showMsg(String msg) {
    if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  Future<void> _openBusinessForm({Map<String, dynamic>? existing}) async {
    final nameCtrl = TextEditingController(text: existing?['name'] as String? ?? '');
    final nameAmCtrl = TextEditingController(text: existing?['nameAm'] as String? ?? '');
    final taglineCtrl = TextEditingController(text: existing?['tagline'] as String? ?? '');
    final descCtrl = TextEditingController(text: existing?['description'] as String? ?? '');
    final emailCtrl = TextEditingController(text: existing?['email'] as String? ?? '');
    final phoneCtrl = TextEditingController(text: existing?['phone'] as String? ?? '');
    final addrCtrl = TextEditingController(text: existing?['addressLine1'] as String? ?? '');
    final neighCtrl = TextEditingController(text: existing?['neighborhood'] as String? ?? '');
    final cityCtrl = TextEditingController(text: existing?['city'] as String? ?? 'Addis Ababa');
    final countryCtrl = TextEditingController(text: existing?['country'] as String? ?? 'Ethiopia');
    final latCtrl = TextEditingController(
      text: ((existing?['latitude'] as num?)?.toDouble() ?? 9.0054).toString(),
    );
    final lngCtrl = TextEditingController(
      text: ((existing?['longitude'] as num?)?.toDouble() ?? 38.7636).toString(),
    );
    var catId = existing?['categoryId'] as String? ??
        (_categories.isNotEmpty ? _categories.first['id'] as String : '');
    var priceTier = existing?['priceTier'] as String? ?? 'MODERATE';
    var lookingUpGeo = false;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.elevated,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            20,
            20,
            MediaQuery.of(ctx).viewInsets.bottom + 24,
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  existing == null ? 'New Business Listing' : 'Edit ${existing['name']}',
                  style: AppTheme.editorialDisplay(size: 22),
                ),
                const SizedBox(height: 14),
                if (_categories.isNotEmpty)
                  DropdownButtonFormField<String>(
                    initialValue: catId,
                    decoration: const InputDecoration(labelText: 'Category'),
                    items: _categories
                        .map(
                          (c) => DropdownMenuItem(
                            value: c['id'] as String,
                            child: Text(c['name'] as String),
                          ),
                        )
                        .toList(),
                    onChanged: (v) => setSheetState(() => catId = v ?? catId),
                  ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: priceTier,
                  decoration: const InputDecoration(labelText: 'Price Tier'),
                  items: const [
                    DropdownMenuItem(value: 'BUDGET', child: Text('Budget (\$)')),
                    DropdownMenuItem(value: 'MODERATE', child: Text('Moderate (\$\$)')),
                    DropdownMenuItem(value: 'UPSCALE', child: Text('Upscale (\$\$\$)')),
                    DropdownMenuItem(value: 'LUXURY', child: Text('Luxury (\$\$\$\$)')),
                  ],
                  onChanged: (v) => setSheetState(() => priceTier = v ?? priceTier),
                ),
                const SizedBox(height: 10),
                TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Name (EN)')),
                const SizedBox(height: 10),
                TextField(controller: nameAmCtrl, decoration: const InputDecoration(labelText: 'Name (Amharic, optional)')),
                const SizedBox(height: 10),
                TextField(controller: taglineCtrl, decoration: const InputDecoration(labelText: 'Tagline')),
                const SizedBox(height: 10),
                TextField(controller: descCtrl, maxLines: 3, decoration: const InputDecoration(labelText: 'Description (min 20 chars)')),
                const SizedBox(height: 10),
                TextField(controller: emailCtrl, decoration: const InputDecoration(labelText: 'Contact Email')),
                const SizedBox(height: 10),
                TextField(controller: phoneCtrl, decoration: const InputDecoration(labelText: 'Phone')),
                const SizedBox(height: 10),
                TextField(controller: addrCtrl, decoration: const InputDecoration(labelText: 'Street Address')),
                const SizedBox(height: 10),
                TextField(controller: neighCtrl, decoration: const InputDecoration(labelText: 'Neighborhood')),
                const SizedBox(height: 10),
                TextField(controller: cityCtrl, decoration: const InputDecoration(labelText: 'City')),
                const SizedBox(height: 10),
                TextField(controller: countryCtrl, decoration: const InputDecoration(labelText: 'Country')),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: latCtrl,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true),
                        decoration: const InputDecoration(labelText: 'Latitude'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: lngCtrl,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true),
                        decoration: const InputDecoration(labelText: 'Longitude'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: lookingUpGeo
                      ? null
                      : () async {
                          final addr = [
                            addrCtrl.text.trim(),
                            neighCtrl.text.trim(),
                            cityCtrl.text.trim(),
                            countryCtrl.text.trim(),
                          ].where((e) => e.isNotEmpty).join(', ');
                          if (addr.length < 3) return;
                          final api = context.read<ApiClient>();
                          setSheetState(() => lookingUpGeo = true);
                          try {
                            final geo = await api.request(
                              '/businesses/geocode?address=${Uri.encodeQueryComponent(addr)}',
                            ) as Map<String, dynamic>;
                            latCtrl.text = ((geo['latitude'] as num).toDouble()).toStringAsFixed(6);
                            lngCtrl.text = ((geo['longitude'] as num).toDouble()).toStringAsFixed(6);
                          } catch (err) {
                            _showMsg(err.toString());
                          } finally {
                            setSheetState(() => lookingUpGeo = false);
                          }
                        },
                  icon: const Icon(LucideIcons.compass, size: 15),
                  label: Text(lookingUpGeo ? 'Looking up...' : 'Lookup Coordinates from Address'),
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () async {
                    try {
                      final api = context.read<ApiClient>();
                      final body = {
                        'categoryId': catId,
                        'name': nameCtrl.text.trim(),
                        if (nameAmCtrl.text.trim().isNotEmpty) 'nameAm': nameAmCtrl.text.trim(),
                        'tagline': taglineCtrl.text.trim(),
                        'description': descCtrl.text.trim(),
                        'priceTier': priceTier,
                        'currency': 'USD',
                        'email': emailCtrl.text.trim(),
                        'phone': phoneCtrl.text.trim(),
                        'addressLine1': addrCtrl.text.trim(),
                        'neighborhood': neighCtrl.text.trim(),
                        'city': cityCtrl.text.trim(),
                        'country': countryCtrl.text.trim(),
                        'latitude': double.tryParse(latCtrl.text.trim()) ?? 9.0054,
                        'longitude': double.tryParse(lngCtrl.text.trim()) ?? 38.7636,
                      };
                      if (existing == null) {
                        await api.request('/businesses', method: 'POST', body: body);
                      } else {
                        await api.request('/businesses/${existing['id']}', method: 'PATCH', body: body);
                      }
                      if (ctx.mounted) Navigator.pop(ctx);
                      await _loadAll();
                      _showMsg(existing == null ? 'Listing created' : 'Listing updated');
                    } catch (err) {
                      _showMsg(err.toString());
                    }
                  },
                  child: const Text('Save Listing'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _openServiceSheet(Map<String, dynamic> biz) async {
    final nameCtrl = TextEditingController();
    final durCtrl = TextEditingController(text: '60');
    final priceCtrl = TextEditingController(text: '55');
    final capCtrl = TextEditingController(text: '2');

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.elevated,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 24),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Services — ${biz['name']}', style: AppTheme.editorialDisplay(size: 20)),
              const SizedBox(height: 12),
              ...(biz['services'] as List<dynamic>? ?? []).map((raw) {
                final svc = raw as Map<String, dynamic>;
                final active = svc['isActive'] as bool? ?? true;
                return ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(svc['name'] as String, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
                  subtitle: Text('${svc['durationMinutes']} min · \$${(((svc['priceCents'] as num?) ?? 0) / 100).toStringAsFixed(2)} · Cap ${svc['capacity']}'),
                  trailing: TextButton(
                    onPressed: () async {
                      await context.read<ApiClient>().request(
                        '/businesses/${biz['id']}/services/${svc['id']}',
                        method: 'PATCH',
                        body: {'isActive': !active},
                      );
                      if (ctx.mounted) Navigator.pop(ctx);
                      await _loadAll();
                    },
                    child: Text(active ? 'Pause' : 'Activate'),
                  ),
                );
              }),
              const Divider(),
              const SizedBox(height: 8),
              const Text('Add New Service', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Service Name')),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(child: TextField(controller: durCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Min'))),
                  const SizedBox(width: 8),
                  Expanded(child: TextField(controller: priceCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'USD'))),
                  const SizedBox(width: 8),
                  Expanded(child: TextField(controller: capCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Slots'))),
                ],
              ),
              const SizedBox(height: 12),
              ElevatedButton(
                onPressed: () async {
                  try {
                    await context.read<ApiClient>().request(
                      '/businesses/${biz['id']}/services',
                      method: 'POST',
                      body: {
                        'name': nameCtrl.text.trim(),
                        'durationMinutes': int.tryParse(durCtrl.text) ?? 60,
                        'priceCents': ((double.tryParse(priceCtrl.text) ?? 0) * 100).round(),
                        'currency': 'USD',
                        'capacity': int.tryParse(capCtrl.text) ?? 1,
                        'isActive': true,
                        'sortOrder': 0,
                      },
                    );
                    if (ctx.mounted) Navigator.pop(ctx);
                    await _loadAll();
                    _showMsg('Service added');
                  } catch (err) {
                    _showMsg(err.toString());
                  }
                },
                child: const Text('Add Service'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _openHoursSheet(Map<String, dynamic> biz) async {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    final hours = (biz['openingHours'] as List<dynamic>? ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map<String, dynamic>))
        .toList();

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.elevated,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: const EdgeInsets.fromLTRB(20, 20, 20, 24),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('Opening Hours — ${biz['name']}', style: AppTheme.editorialDisplay(size: 20)),
                const SizedBox(height: 12),
                ...hours.asMap().entries.map((entry) {
                  final h = entry.value;
                  final closed = h['isClosed'] as bool? ?? false;
                  return Row(
                    children: [
                      SizedBox(width: 44, child: Text(days[(h['dayOfWeek'] as num).toInt()])),
                      Checkbox(
                        value: closed,
                        onChanged: (v) => setSheetState(() => h['isClosed'] = v ?? false),
                      ),
                      const Text('Closed', style: TextStyle(fontSize: 12)),
                      const Spacer(),
                      Text('${h['openTime']} – ${h['closeTime']}', style: const TextStyle(fontSize: 12)),
                    ],
                  );
                }),
                const SizedBox(height: 12),
                ElevatedButton(
                  onPressed: () async {
                    await context.read<ApiClient>().request(
                      '/businesses/${biz['id']}/hours',
                      method: 'PUT',
                      body: {'openingHours': hours},
                    );
                    if (ctx.mounted) Navigator.pop(ctx);
                    await _loadAll();
                    _showMsg('Opening hours updated');
                  },
                  child: const Text('Save Weekly Hours'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Business Owner Portal'),
        bottom: TabBar(
          controller: _tabs,
          isScrollable: true,
          labelColor: AppColors.accent,
          unselectedLabelColor: AppColors.inkMuted,
          indicatorColor: AppColors.accent,
          tabs: const [
            Tab(text: 'Overview'),
            Tab(text: 'Listings'),
            Tab(text: 'Bookings'),
            Tab(text: 'Finance'),
            Tab(text: 'Plan'),
            Tab(text: 'Reviews'),
          ],
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: AppColors.accent))
          : TabBarView(
              controller: _tabs,
              children: [
                _buildOverviewTab(),
                _buildListingsTab(),
                _buildBookingsTab(),
                _buildFinanceTab(),
                _buildSubscriptionTab(),
                _buildReviewsTab(),
              ],
            ),
    );
  }

  Widget _buildOverviewTab() {
    final kpis = _analytics?['kpis'] as Map<String, dynamic>? ?? {};
    return RefreshIndicator(
      onRefresh: _loadAll,
      child: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 12,
            crossAxisSpacing: 12,
            childAspectRatio: 1.5,
            children: [
              _KpiCard(
                label: 'Month Revenue',
                value: '\$${(((kpis['monthlyRevenueCents'] as num?) ?? 0) / 100).round()}',
              ),
              _KpiCard(
                label: 'Total Net Revenue',
                value: '\$${(((kpis['totalRevenueCents'] as num?) ?? 0) / 100).round()}',
              ),
              _KpiCard(
                label: 'Upcoming Bookings',
                value: '${kpis['upcomingBookingsCount'] ?? 0}',
              ),
              _KpiCard(
                label: 'Unique Guests',
                value: '${kpis['uniqueCustomersCount'] ?? 0}',
              ),
              _KpiCard(
                label: 'Average Rating',
                value: '${kpis['averageRating'] ?? '—'}',
              ),
              _KpiCard(
                label: 'Listing Views',
                value: '${kpis['totalViews'] ?? 0}',
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildListingsTab() {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        ElevatedButton.icon(
          onPressed: () => _openBusinessForm(),
          icon: const Icon(LucideIcons.building2, size: 17),
          label: const Text('New Business Listing'),
        ),
        const SizedBox(height: 16),
        ..._businesses.map(
          (b) => Container(
            margin: const EdgeInsets.only(bottom: 12),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.elevated,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppColors.borderHairline),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        b['name'] as String,
                        style: AppTheme.editorialDisplay(size: 19),
                      ),
                    ),
                    EditorialBadge.sage(b['status'] as String),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  '${b['neighborhood']}, ${b['city']} · ${(b['services'] as List<dynamic>? ?? []).length} services',
                  style: const TextStyle(fontSize: 12, color: AppColors.inkMuted),
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    OutlinedButton(
                      onPressed: () => _openBusinessForm(existing: b),
                      child: const Text('Edit Info'),
                    ),
                    OutlinedButton(
                      onPressed: () => _openServiceSheet(b),
                      child: const Text('Services'),
                    ),
                    OutlinedButton(
                      onPressed: () => _openHoursSheet(b),
                      child: const Text('Hours'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildBookingsTab() {
    if (_bookings.isEmpty) {
      return const Padding(
        padding: EdgeInsets.all(20),
        child: Center(
          child: EmptyView(
            icon: LucideIcons.calendarDays,
            title: 'No bookings yet',
            message: 'Incoming guest reservations appear here.',
          ),
        ),
      );
    }
    return ListView.separated(
      padding: const EdgeInsets.all(20),
      itemCount: _bookings.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (_, idx) {
        final b = _bookings[idx];
        final customer = b['customer'] as Map<String, dynamic>? ?? {};
        final svc = b['service'] as Map<String, dynamic>? ?? {};
        final status = b['status'] as String;
        return Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: AppColors.elevated,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.borderHairline),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(b['referenceCode'] as String, style: const TextStyle(fontFamily: 'monospace', fontSize: 12)),
                  EditorialBadge.accent(status),
                ],
              ),
              const SizedBox(height: 6),
              Text('${customer['name']} · ${svc['name']}', style: const TextStyle(fontWeight: FontWeight.w600)),
              Text('${b['bookingDate']} at ${b['startTime']}', style: const TextStyle(fontSize: 12, color: AppColors.inkMuted)),
              if (status == 'PENDING' || status == 'CONFIRMED') ...[
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  children: [
                    if (status == 'PENDING')
                      ElevatedButton(
                        onPressed: () async {
                          await context.read<ApiClient>().request('/bookings/${b['id']}/status', method: 'PATCH', body: {'status': 'CONFIRMED'});
                          await _loadAll();
                        },
                        child: const Text('Confirm'),
                      ),
                    if (status == 'CONFIRMED')
                      ElevatedButton(
                        onPressed: () async {
                          await context.read<ApiClient>().request('/bookings/${b['id']}/status', method: 'PATCH', body: {'status': 'COMPLETED'});
                          await _loadAll();
                        },
                        child: const Text('Complete'),
                      ),
                    OutlinedButton(
                      onPressed: () async {
                        await context.read<ApiClient>().request('/bookings/${b['id']}/status', method: 'PATCH', body: {'status': 'CANCELLED'});
                        await _loadAll();
                      },
                      child: const Text('Cancel'),
                    ),
                  ],
                ),
              ],
            ],
          ),
        );
      },
    );
  }

  Widget _buildFinanceTab() {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppColors.elevated,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.borderHairline),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Net Settled', style: TextStyle(fontSize: 12, color: AppColors.inkMuted)),
                  Text(
                    '\$${(((_paySummary['netCents'] as num?) ?? 0) / 100).toStringAsFixed(2)}',
                    style: AppTheme.editorialDisplay(size: 28, color: AppColors.sage),
                  ),
                ],
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text('Gross: \$${(((_paySummary['grossCents'] as num?) ?? 0) / 100).toStringAsFixed(2)}', style: const TextStyle(fontSize: 12)),
                  Text('Refunded: \$${(((_paySummary['refundedCents'] as num?) ?? 0) / 100).toStringAsFixed(2)}', style: const TextStyle(fontSize: 12, color: AppColors.crimson)),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        ..._payments.map((p) {
          final booking = p['booking'] as Map<String, dynamic>? ?? {};
          final user = p['user'] as Map<String, dynamic>? ?? {};
          return Container(
            margin: const EdgeInsets.only(bottom: 10),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.elevated,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppColors.borderHairline),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${booking['referenceCode']} · ${user['name']}', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                      Text('\$${(((p['amountCents'] as num?) ?? 0) / 100).toStringAsFixed(2)} ${p['currency']} · ${p['status']}', style: const TextStyle(fontSize: 12, color: AppColors.inkMuted)),
                    ],
                  ),
                ),
                if (p['status'] == 'PAID' && p['stripePaymentIntentId'] != null)
                  OutlinedButton(
                    onPressed: () async {
                      try {
                        await context.read<ApiClient>().request('/payments/${p['id']}/refund', method: 'POST', body: {'reason': 'Owner refund'});
                        await _loadAll();
                        _showMsg('Refund processed');
                      } catch (err) {
                        _showMsg(err.toString());
                      }
                    },
                    child: const Text('Refund'),
                  ),
              ],
            ),
          );
        }),
      ],
    );
  }

  Widget _buildSubscriptionTab() {
    final currentSub = _subData?['subscription'] as Map<String, dynamic>?;
    final currentPlan = currentSub?['plan'] as Map<String, dynamic>?;
    final plans = (_subData?['plans'] as List<dynamic>? ?? []).cast<Map<String, dynamic>>();
    final usage = _subData?['usage'] as Map<String, dynamic>? ?? {};

    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        if (currentPlan != null)
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppColors.elevated,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppColors.borderHairline),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                EditorialBadge.accent('Current: ${currentPlan['name']} (${currentSub?['status']})'),
                const SizedBox(height: 8),
                Text(
                  'Listings used: ${usage['listingsUsed'] ?? 0} / ${currentPlan['maxListings']}',
                  style: const TextStyle(fontSize: 13),
                ),
              ],
            ),
          ),
        const SizedBox(height: 14),
        SegmentedButton<String>(
          segments: const [
            ButtonSegment(value: 'MONTHLY', label: Text('Monthly')),
            ButtonSegment(value: 'ANNUAL', label: Text('Annual (20% Off)')),
          ],
          selected: {_billingInterval},
          onSelectionChanged: (v) => setState(() => _billingInterval = v.first),
        ),
        const SizedBox(height: 14),
        ...plans.map((plan) {
          final tier = plan['tier'] as String;
          final isCurrent = currentPlan?['tier'] == tier;
          final cents = _billingInterval == 'ANNUAL'
              ? (plan['annualPriceCents'] as num).toInt()
              : (plan['monthlyPriceCents'] as num).toInt();
          return Container(
            margin: const EdgeInsets.only(bottom: 12),
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppColors.elevated,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(
                color: isCurrent ? AppColors.accent : AppColors.borderHairline,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(plan['name'] as String, style: AppTheme.editorialDisplay(size: 20)),
                    Text(
                      '\$${(cents / 100).round()}/${_billingInterval == 'ANNUAL' ? 'yr' : 'mo'}',
                      style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text('Up to ${plan['maxListings']} listings · ${plan['maxPhotosPerListing']} photos/listing', style: const TextStyle(fontSize: 12, color: AppColors.inkMuted)),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: isCurrent
                        ? null
                        : () async {
                            try {
                              final res = await context.read<ApiClient>().request(
                                '/subscriptions/checkout',
                                method: 'POST',
                                body: {'tier': tier, 'billingInterval': _billingInterval},
                              ) as Map<String, dynamic>;
                              final url = res['checkoutUrl'] as String?;
                              if (url != null) {
                                await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
                              } else {
                                await _loadAll();
                                _showMsg('Plan switched to $tier');
                              }
                            } catch (err) {
                              _showMsg(err.toString());
                            }
                          },
                    child: Text(isCurrent ? 'Current Plan' : 'Select ${plan['name']}'),
                  ),
                ),
              ],
            ),
          );
        }),
      ],
    );
  }

  Widget _buildReviewsTab() {
    if (_reviews.isEmpty) {
      return const Padding(
        padding: EdgeInsets.all(20),
        child: Center(
          child: EmptyView(
            icon: LucideIcons.star,
            title: 'No reviews yet',
            message: 'Verified guest reviews appear here after visits complete.',
          ),
        ),
      );
    }
    return ListView.separated(
      padding: const EdgeInsets.all(20),
      itemCount: _reviews.length,
      separatorBuilder: (_, __) => const SizedBox(height: 12),
      itemBuilder: (_, idx) {
        final r = _reviews[idx];
        final biz = r['business'] as Map<String, dynamic>? ?? {};
        final replyCtrl = TextEditingController();
        return Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: AppColors.elevated,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.borderHairline),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(biz['name'] as String? ?? '', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppColors.accent)),
                  RatingInline(rating: (r['rating'] as num).toDouble()),
                ],
              ),
              const SizedBox(height: 6),
              Text(r['title'] as String, style: const TextStyle(fontWeight: FontWeight.w600)),
              Text(r['comment'] as String, style: const TextStyle(fontSize: 12.5, color: AppColors.inkSecondary)),
              const SizedBox(height: 10),
              if (r['ownerReply'] != null)
                Text('Your reply: ${r['ownerReply']}', style: const TextStyle(fontSize: 12, fontStyle: FontStyle.italic))
              else
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: replyCtrl,
                        decoration: const InputDecoration(hintText: 'Write a reply...', isDense: true),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ElevatedButton(
                      onPressed: () async {
                        if (replyCtrl.text.trim().length < 3) return;
                        await context.read<ApiClient>().request(
                          '/reviews/${r['id']}/reply',
                          method: 'POST',
                          body: {'ownerReply': replyCtrl.text.trim()},
                        );
                        await _loadAll();
                      },
                      child: const Text('Reply'),
                    ),
                  ],
                ),
            ],
          ),
        );
      },
    );
  }
}

class _KpiCard extends StatelessWidget {
  final String label;
  final String value;

  const _KpiCard({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.elevated,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.borderHairline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(label, style: const TextStyle(fontSize: 12, color: AppColors.inkMuted)),
          const SizedBox(height: 6),
          Text(value, style: AppTheme.editorialDisplay(size: 25)),
        ],
      ),
    );
  }
}
