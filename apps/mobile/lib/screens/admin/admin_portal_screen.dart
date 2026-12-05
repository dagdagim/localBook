import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../widgets/editorial_widgets.dart';

class AdminPortalScreen extends StatefulWidget {
  const AdminPortalScreen({super.key});

  @override
  State<AdminPortalScreen> createState() => _AdminPortalScreenState();
}

class _AdminPortalScreenState extends State<AdminPortalScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  Map<String, dynamic>? _overview;
  List<Map<String, dynamic>> _businesses = [];
  List<Map<String, dynamic>> _users = [];
  List<Map<String, dynamic>> _categories = [];
  List<Map<String, dynamic>> _bookings = [];
  List<Map<String, dynamic>> _transactions = [];
  List<Map<String, dynamic>> _reviews = [];
  List<Map<String, dynamic>> _auditLogs = [];
  List<Map<String, dynamic>> _settings = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 7, vsync: this);
    _load();
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final api = context.read<ApiClient>();
      final res = await Future.wait([
        api.request('/admin/overview'),
        api.request('/admin/businesses'),
        api.request('/admin/users'),
        api.request('/admin/categories'),
        api.request('/admin/bookings'),
        api.request('/admin/transactions'),
        api.request('/admin/reviews'),
        api.request('/admin/audit-logs'),
        api.request('/admin/settings'),
      ]);
      if (!mounted) return;
      setState(() {
        _overview = res[0] as Map<String, dynamic>;
        _businesses = (res[1] as List<dynamic>).cast<Map<String, dynamic>>();
        _users = (res[2] as List<dynamic>).cast<Map<String, dynamic>>();
        _categories = (res[3] as List<dynamic>).cast<Map<String, dynamic>>();
        _bookings = (res[4] as List<dynamic>).cast<Map<String, dynamic>>();
        _transactions = (res[5] as List<dynamic>).cast<Map<String, dynamic>>();
        _reviews = (res[6] as List<dynamic>).cast<Map<String, dynamic>>();
        _auditLogs = (res[7] as List<dynamic>).cast<Map<String, dynamic>>();
        _settings = (res[8] as List<dynamic>).cast<Map<String, dynamic>>();
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _moderateBusiness(
    String id, {
    required String status,
    String? reason,
    bool? isFeatured,
  }) async {
    await context.read<ApiClient>().request(
      '/admin/businesses/$id/moderate',
      method: 'PATCH',
      body: {
        'status': status,
        if (reason != null) 'rejectionReason': reason,
        if (isFeatured != null) 'isFeatured': isFeatured,
      },
    );
    await _load();
  }

  Future<void> _openCreateCategory() async {
    final nameCtrl = TextEditingController();
    final nameAmCtrl = TextEditingController();
    final slugCtrl = TextEditingController();

    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('New Category'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Name (EN)')),
            const SizedBox(height: 8),
            TextField(controller: nameAmCtrl, decoration: const InputDecoration(labelText: 'Name (Amharic)')),
            const SizedBox(height: 8),
            TextField(controller: slugCtrl, decoration: const InputDecoration(labelText: 'Slug (e.g. beauty)')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () async {
              await context.read<ApiClient>().request(
                '/admin/categories',
                method: 'POST',
                body: {
                  'name': nameCtrl.text.trim(),
                  'nameAm': nameAmCtrl.text.trim(),
                  'slug': slugCtrl.text.trim().toLowerCase(),
                  'icon': 'Compass',
                },
              );
              if (ctx.mounted) Navigator.pop(ctx);
              await _load();
            },
            child: const Text('Create'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Admin Console'),
        bottom: TabBar(
          controller: _tabs,
          isScrollable: true,
          labelColor: AppColors.accent,
          unselectedLabelColor: AppColors.inkMuted,
          indicatorColor: AppColors.accent,
          tabs: const [
            Tab(text: 'Overview'),
            Tab(text: 'Businesses'),
            Tab(text: 'Users'),
            Tab(text: 'Categories'),
            Tab(text: 'Bookings & Pay'),
            Tab(text: 'Reviews'),
            Tab(text: 'Audit & Settings'),
          ],
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: AppColors.accent))
          : TabBarView(
              controller: _tabs,
              children: [
                _buildOverview(),
                _buildBusinesses(),
                _buildUsers(),
                _buildCategories(),
                _buildBookingsFinance(),
                _buildReviews(),
                _buildAuditSettings(),
              ],
            ),
    );
  }

  Widget _buildOverview() {
    final kpis = _overview?['kpis'] as Map<String, dynamic>? ?? {};
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: AppColors.elevated,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppColors.borderHairline),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Platform GMV', style: TextStyle(fontSize: 12, color: AppColors.inkMuted)),
                Text('\$${(((kpis['gmvCents'] as num?) ?? 0) / 100).round()}', style: AppTheme.editorialDisplay(size: 32)),
                const SizedBox(height: 6),
                Text(
                  'Est. MRR: \$${(((kpis['subscriptionMrrCents'] as num?) ?? 0) / 100).toStringAsFixed(2)} · ${kpis['activeSubscriptions'] ?? 0} active plans',
                  style: const TextStyle(fontSize: 12.5, color: AppColors.inkSecondary),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: [
              EditorialBadge.accent('${kpis['pendingApprovals'] ?? 0} Pending Approvals'),
              EditorialBadge.sage('${kpis['totalBusinesses'] ?? 0} Businesses'),
              EditorialBadge(label: '${kpis['totalBookings'] ?? 0} Bookings'),
              EditorialBadge(label: '${kpis['totalUsers'] ?? 0} Users'),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildBusinesses() {
    return ListView.separated(
      padding: const EdgeInsets.all(20),
      itemCount: _businesses.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (_, idx) {
        final b = _businesses[idx];
        final status = b['status'] as String;
        final featured = b['isFeatured'] as bool? ?? false;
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
                children: [
                  Expanded(
                    child: Text(b['name'] as String, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600)),
                  ),
                  EditorialBadge(
                    label: status,
                    bg: status == 'APPROVED' ? AppColors.sageSoft : AppColors.ochreSoft,
                    fg: status == 'APPROVED' ? AppColors.sage : AppColors.ochre,
                  ),
                ],
              ),
              Text('${b['neighborhood']}, ${b['city']}', style: const TextStyle(fontSize: 12, color: AppColors.inkMuted)),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  if (status != 'APPROVED')
                    ElevatedButton.icon(
                      onPressed: () => _moderateBusiness(b['id'] as String, status: 'APPROVED'),
                      icon: const Icon(LucideIcons.circleCheck, size: 15),
                      label: const Text('Approve'),
                    ),
                  if (status == 'PENDING_REVIEW')
                    OutlinedButton.icon(
                      onPressed: () => _moderateBusiness(b['id'] as String, status: 'REJECTED', reason: 'Does not meet listing criteria'),
                      icon: const Icon(LucideIcons.circleX, size: 15),
                      label: const Text('Reject'),
                    ),
                  if (status == 'APPROVED') ...[
                    OutlinedButton(
                      onPressed: () => _moderateBusiness(b['id'] as String, status: 'APPROVED', isFeatured: !featured),
                      child: Text(featured ? 'Unfeature' : 'Feature'),
                    ),
                    OutlinedButton(
                      onPressed: () => _moderateBusiness(b['id'] as String, status: 'SUSPENDED', reason: 'Suspended by admin'),
                      child: const Text('Suspend'),
                    ),
                  ],
                ],
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildUsers() {
    return ListView.separated(
      padding: const EdgeInsets.all(20),
      itemCount: _users.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (_, idx) {
        final u = _users[idx];
        final suspended = u['isSuspended'] as bool? ?? false;
        return Container(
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
                    Text(u['name'] as String, style: const TextStyle(fontWeight: FontWeight.w600)),
                    Text('${u['email']} · ${u['role']}', style: const TextStyle(fontSize: 12, color: AppColors.inkMuted)),
                  ],
                ),
              ),
              OutlinedButton(
                onPressed: () async {
                  await context.read<ApiClient>().request(
                    '/admin/users/${u['id']}',
                    method: 'PATCH',
                    body: {'isSuspended': !suspended},
                  );
                  await _load();
                },
                child: Text(suspended ? 'Unsuspend' : 'Suspend'),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildCategories() {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        ElevatedButton(onPressed: _openCreateCategory, child: const Text('New Category')),
        const SizedBox(height: 14),
        ..._categories.map((c) {
          final active = c['isActive'] as bool? ?? true;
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
                      Text('${c['name']} · ${c['nameAm']}', style: const TextStyle(fontWeight: FontWeight.w600)),
                      Text('/${c['slug']}', style: const TextStyle(fontSize: 12, color: AppColors.inkMuted)),
                    ],
                  ),
                ),
                OutlinedButton(
                  onPressed: () async {
                    await context.read<ApiClient>().request(
                      '/admin/categories/${c['id']}',
                      method: 'PATCH',
                      body: {'isActive': !active},
                    );
                    await _load();
                  },
                  child: Text(active ? 'Disable' : 'Enable'),
                ),
              ],
            ),
          );
        }),
      ],
    );
  }

  Widget _buildBookingsFinance() {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        Text('Recent Bookings (${_bookings.length})', style: AppTheme.editorialDisplay(size: 20)),
        const SizedBox(height: 10),
        ..._bookings.take(15).map((b) {
          final biz = b['business'] as Map<String, dynamic>? ?? {};
          return ListTile(
            title: Text('${b['referenceCode']} · ${biz['name'] ?? ''}'),
            subtitle: Text('${b['bookingDate']} at ${b['startTime']} · ${b['status']}'),
            trailing: Text('\$${(((b['totalAmountCents'] as num?) ?? 0) / 100).toStringAsFixed(0)}'),
          );
        }),
        const Divider(),
        Text('Stripe Transactions (${_transactions.length})', style: AppTheme.editorialDisplay(size: 20)),
        const SizedBox(height: 10),
        ..._transactions.take(15).map((tx) {
          final booking = tx['booking'] as Map<String, dynamic>? ?? {};
          return ListTile(
            title: Text('${booking['referenceCode'] ?? ''} · ${tx['status']}'),
            trailing: Text('\$${(((tx['amountCents'] as num?) ?? 0) / 100).toStringAsFixed(2)}'),
          );
        }),
      ],
    );
  }

  Widget _buildReviews() {
    return ListView.separated(
      padding: const EdgeInsets.all(20),
      itemCount: _reviews.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (_, idx) {
        final r = _reviews[idx];
        final biz = r['business'] as Map<String, dynamic>? ?? {};
        final status = r['status'] as String;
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
                  Text('${biz['name'] ?? ''} · ★ ${r['rating']}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                  EditorialBadge(label: status),
                ],
              ),
              const SizedBox(height: 4),
              Text(r['title'] as String, style: const TextStyle(fontWeight: FontWeight.w600)),
              Text(r['comment'] as String, style: const TextStyle(fontSize: 12, color: AppColors.inkSecondary)),
              const SizedBox(height: 8),
              Row(
                children: [
                  if (status != 'PUBLISHED')
                    OutlinedButton(
                      onPressed: () async {
                        await context.read<ApiClient>().request('/admin/reviews/${r['id']}', method: 'PATCH', body: {'status': 'PUBLISHED'});
                        await _load();
                      },
                      child: const Text('Publish'),
                    ),
                  if (status != 'HIDDEN')
                    OutlinedButton(
                      onPressed: () async {
                        await context.read<ApiClient>().request('/admin/reviews/${r['id']}', method: 'PATCH', body: {'status': 'HIDDEN'});
                        await _load();
                      },
                      child: const Text('Hide'),
                    ),
                ],
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildAuditSettings() {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        OutlinedButton.icon(
          onPressed: () async {
            final res = await context.read<ApiClient>().request('/bookings/reminders/dispatch', method: 'POST') as Map<String, dynamic>;
            if (mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(content: Text('Dispatched ${res['remindersSent']} reminder(s)')),
              );
            }
          },
          icon: const Icon(LucideIcons.bell, size: 16),
          label: const Text('Trigger 24h Reminder Batch'),
        ),
        const SizedBox(height: 18),
        Text('Platform Settings', style: AppTheme.editorialDisplay(size: 20)),
        ..._settings.map(
          (s) => ListTile(
            title: Text(s['key'] as String, style: const TextStyle(fontFamily: 'monospace', fontSize: 12.5)),
            subtitle: Text('${s['value']}'),
          ),
        ),
        const Divider(),
        Text('Recent Audit Logs', style: AppTheme.editorialDisplay(size: 20)),
        ..._auditLogs.take(20).map(
          (l) => ListTile(
            dense: true,
            title: Text('${l['action']} · ${l['entityType']}'),
            subtitle: Text('${l['createdAt']}'),
          ),
        ),
      ],
    );
  }
}
