import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import '../../core/i18n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/localbook_models.dart';
import '../../providers/auth_provider.dart';
import '../../providers/discovery_provider.dart';
import '../../widgets/editorial_widgets.dart';
import '../../widgets/venue_card.dart';
import '../admin/admin_portal_screen.dart';
import '../auth/auth_screens.dart';
import '../business_detail_screen.dart';
import '../owner/owner_portal_screen.dart';

class FavoritesScreen extends StatefulWidget {
  const FavoritesScreen({super.key});

  @override
  State<FavoritesScreen> createState() => _FavoritesScreenState();
}

class _FavoritesScreenState extends State<FavoritesScreen> {
  List<BusinessModel> _items = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await context.read<ApiClient>().request('/users/favorites') as List<dynamic>;
      if (mounted) {
        setState(() {
          _items = list.map((e) => BusinessModel.fromJson(e as Map<String, dynamic>)).toList();
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<LocaleProvider>().strings;
    return Scaffold(
      appBar: AppBar(title: Text(s.favorites)),
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: AppColors.accent))
          : _items.isEmpty
              ? const Padding(
                  padding: EdgeInsets.all(20),
                  child: Center(
                    child: EmptyView(
                      icon: LucideIcons.heart,
                      title: 'No saved venues yet',
                      message: 'Tap the heart on any venue to keep a shortlist here.',
                    ),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: _items.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 14),
                  itemBuilder: (context, idx) {
                    final b = _items[idx];
                    return VenueCard(
                      business: b,
                      isFavorited: true,
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => BusinessDetailScreen(slugOrId: b.slug),
                        ),
                      ),
                      onToggleFavorite: () async {
                        await context.read<DiscoveryProvider>().toggleFavorite(b.id);
                        await _load();
                      },
                    );
                  },
                ),
    );
  }
}

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<NotificationModel> _items = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await context.read<ApiClient>().request('/notifications?limit=40')
          as Map<String, dynamic>;
      final list = res['items'] as List<dynamic>? ?? [];
      if (mounted) {
        setState(() {
          _items = list
              .map((e) => NotificationModel.fromJson(e as Map<String, dynamic>))
              .toList();
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _markAllRead() async {
    await context.read<ApiClient>().request('/notifications/read-all', method: 'POST');
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<LocaleProvider>().strings;
    return Scaffold(
      appBar: AppBar(
        title: Text(s.notifications),
        actions: [
          if (_items.any((n) => !n.isRead))
            TextButton(onPressed: _markAllRead, child: const Text('Read all')),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: AppColors.accent))
          : _items.isEmpty
              ? const Padding(
                  padding: EdgeInsets.all(20),
                  child: Center(
                    child: EmptyView(
                      icon: LucideIcons.bell,
                      title: 'All caught up',
                      message: 'Booking alerts and reminders appear here.',
                    ),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: _items.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (context, idx) {
                    final n = _items[idx];
                    return Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: n.isRead ? AppColors.elevated : AppColors.accentSoft,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: AppColors.borderHairline),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            s.pick(n.title, n.titleAm),
                            style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            s.pick(n.body, n.bodyAm),
                            style: const TextStyle(fontSize: 12.5, color: AppColors.inkSecondary),
                          ),
                        ],
                      ),
                    );
                  },
                ),
    );
  }
}

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final locale = context.watch<LocaleProvider>();
    final s = locale.strings;
    final user = auth.user;

    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 12, 18, 32),
      children: [
        if (user == null)
          EmptyView(
            icon: LucideIcons.user,
            title: 'Your LocalBook Account',
            message: 'Sign in or create an account to save venues, manage bookings, or run your business.',
            action: ElevatedButton(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => const LoginScreen()),
              ),
              child: Text(s.signIn),
            ),
          )
        else ...[
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: AppColors.elevated,
              borderRadius: BorderRadius.circular(18),
              boxShadow: AppShadows.card,
            ),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 28,
                  backgroundColor: AppColors.accentSoft,
                  child: Text(
                    user.name.isNotEmpty ? user.name[0].toUpperCase() : 'L',
                    style: const TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w700,
                      color: AppColors.accent,
                    ),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(user.name, style: AppTheme.editorialDisplay(size: 22)),
                      const SizedBox(height: 2),
                      Text(
                        user.email,
                        style: const TextStyle(fontSize: 12.5, color: AppColors.inkMuted),
                      ),
                      const SizedBox(height: 8),
                      EditorialBadge.accent(user.role),
                    ],
                  ),
                ),
              ],
            ),
          ),
          if (user.role == 'BUSINESS_OWNER' || user.role == 'ADMIN') ...[
            const SizedBox(height: 22),
            const _SectionLabel('Workspace'),
            _MenuGroup(
              tiles: [
                if (user.role == 'BUSINESS_OWNER' || user.role == 'ADMIN')
                  _MenuTileData(
                    icon: LucideIcons.layoutDashboard,
                    title: s.ownerPortal,
                    subtitle: 'Revenue KPIs, bookings & listing management',
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute(builder: (_) => const OwnerPortalScreen()),
                    ),
                  ),
                if (user.role == 'ADMIN')
                  _MenuTileData(
                    icon: LucideIcons.shieldCheck,
                    title: s.adminPortal,
                    subtitle: 'Platform GMV, approvals queue & users',
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute(builder: (_) => const AdminPortalScreen()),
                    ),
                  ),
              ],
            ),
          ],
          const SizedBox(height: 22),
          const _SectionLabel('Your Activity'),
          _MenuGroup(
            tiles: [
              _MenuTileData(
                icon: LucideIcons.heart,
                title: s.favorites,
                subtitle: 'Saved restaurants, spas & workshops',
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const FavoritesScreen()),
                ),
              ),
              _MenuTileData(
                icon: LucideIcons.bell,
                title: s.notifications,
                subtitle: 'Booking confirmations & reminders',
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const NotificationsScreen()),
                ),
              ),
              _MenuTileData(
                icon: LucideIcons.creditCard,
                title: 'Payment History & Sessions',
                subtitle: 'Edit profile, receipts & active devices',
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const AccountSecurityScreen()),
                ),
              ),
            ],
          ),
        ],
        const SizedBox(height: 22),
        const _SectionLabel('Preferences & Support'),
        _MenuGroup(
          tiles: [
            _MenuTileData(
              icon: LucideIcons.mail,
              title: 'Support & Legal',
              subtitle: 'Contact concierge, Terms & Privacy Policy',
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => const SupportLegalScreen()),
              ),
            ),
            _MenuTileData(
              icon: LucideIcons.globe,
              title: 'Language / ቋንቋ',
              subtitle: locale.language == 'am' ? 'አማርኛ (Amharic)' : 'English',
              onTap: () async {
                final next = locale.language == 'en' ? 'am' : 'en';
                await locale.setLanguage(next);
                if (auth.isAuthenticated) {
                  await auth.updateProfile(preferredLanguage: next);
                }
              },
            ),
          ],
        ),
        if (user != null) ...[
          const SizedBox(height: 22),
          OutlinedButton.icon(
            onPressed: () async {
              await auth.logout();
              if (context.mounted) {
                await context.read<DiscoveryProvider>().loadFavoritesAndRecent(false);
              }
            },
            icon: const Icon(LucideIcons.logOut, size: 16, color: AppColors.crimson),
            label: Text(s.signOut, style: const TextStyle(color: AppColors.crimson)),
          ),
        ],
      ],
    );
  }
}

class _SectionLabel extends StatelessWidget {
  final String text;
  const _SectionLabel(this.text);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(left: 4, bottom: 8),
      child: Text(
        text.toUpperCase(),
        style: const TextStyle(
          fontSize: 10.5,
          fontWeight: FontWeight.w700,
          letterSpacing: 1.0,
          color: AppColors.inkMuted,
        ),
      ),
    );
  }
}

class _MenuTileData {
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  const _MenuTileData({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });
}

class _MenuGroup extends StatelessWidget {
  final List<_MenuTileData> tiles;
  const _MenuGroup({required this.tiles});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: AppColors.elevated,
        borderRadius: BorderRadius.circular(18),
        boxShadow: AppShadows.card,
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: List.generate(tiles.length, (idx) {
          final tile = tiles[idx];
          return Column(
            children: [
              ListTile(
                contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                leading: Container(
                  width: 36,
                  height: 36,
                  decoration: BoxDecoration(
                    color: AppColors.accentSoft,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Icon(tile.icon, size: 18, color: AppColors.accent),
                ),
                title: Text(
                  tile.title,
                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
                ),
                subtitle: Text(
                  tile.subtitle,
                  style: const TextStyle(fontSize: 12, color: AppColors.inkMuted),
                ),
                trailing: const Icon(LucideIcons.chevronRight, size: 16, color: AppColors.inkMuted),
                onTap: tile.onTap,
              ),
              if (idx < tiles.length - 1) const Divider(height: 1, indent: 68, endIndent: 16),
            ],
          );
        }),
      ),
    );
  }
}

class AccountSecurityScreen extends StatefulWidget {
  const AccountSecurityScreen({super.key});

  @override
  State<AccountSecurityScreen> createState() => _AccountSecurityScreenState();
}

class _AccountSecurityScreenState extends State<AccountSecurityScreen> {
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  List<Map<String, dynamic>> _sessions = [];
  List<Map<String, dynamic>> _payments = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    final user = context.read<AuthProvider>().user;
    _nameCtrl.text = user?.name ?? '';
    _phoneCtrl.text = user?.phone ?? '';
    _load();
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final api = context.read<ApiClient>();
      final res = await Future.wait([
        api.request('/auth/sessions'),
        api.request('/payments/mine'),
      ]);
      if (mounted) {
        setState(() {
          _sessions = (res[0] as List<dynamic>).cast<Map<String, dynamic>>();
          _payments = (res[1] as List<dynamic>).cast<Map<String, dynamic>>();
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    return Scaffold(
      appBar: AppBar(title: const Text('Account, Sessions & Receipts')),
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: AppColors.accent))
          : ListView(
              padding: const EdgeInsets.all(20),
              children: [
                Text('Profile Details', style: AppTheme.editorialDisplay(size: 20)),
                const SizedBox(height: 10),
                TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Full Name')),
                const SizedBox(height: 10),
                TextField(controller: _phoneCtrl, decoration: const InputDecoration(labelText: 'Phone')),
                const SizedBox(height: 10),
                ElevatedButton(
                  onPressed: () async {
                    await auth.updateProfile(name: _nameCtrl.text, phone: _phoneCtrl.text);
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Profile saved')));
                    }
                  },
                  child: const Text('Save Profile'),
                ),
                const SizedBox(height: 24),
                Text('Active Sessions (${_sessions.length})', style: AppTheme.editorialDisplay(size: 20)),
                ..._sessions.map(
                  (s) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text((s['userAgent'] as String?) ?? 'LocalBook Session', maxLines: 1, overflow: TextOverflow.ellipsis),
                    subtitle: Text('IP: ${s['ipAddress'] ?? 'local'}'),
                    trailing: TextButton(
                      onPressed: () async {
                        await context.read<ApiClient>().request('/auth/sessions/${s['id']}', method: 'DELETE');
                        await _load();
                      },
                      child: const Text('Revoke'),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Text('Payment History (${_payments.length})', style: AppTheme.editorialDisplay(size: 20)),
                ..._payments.map((p) {
                  final b = p['booking'] as Map<String, dynamic>? ?? {};
                  final biz = p['business'] as Map<String, dynamic>? ?? {};
                  return ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text('${b['referenceCode'] ?? ''} · ${biz['name'] ?? ''}'),
                    subtitle: Text('${p['status']} · \$${(((p['amountCents'] as num?) ?? 0) / 100).toStringAsFixed(2)}'),
                  );
                }),
              ],
            ),
    );
  }
}

class SupportLegalScreen extends StatefulWidget {
  const SupportLegalScreen({super.key});

  @override
  State<SupportLegalScreen> createState() => _SupportLegalScreenState();
}

class _SupportLegalScreenState extends State<SupportLegalScreen> {
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _subjectCtrl = TextEditingController();
  final _msgCtrl = TextEditingController();
  bool _sending = false;
  bool _sent = false;

  @override
  void initState() {
    super.initState();
    final user = context.read<AuthProvider>().user;
    _nameCtrl.text = user?.name ?? '';
    _emailCtrl.text = user?.email ?? '';
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _subjectCtrl.dispose();
    _msgCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Support & Legal')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Text('Contact Concierge', style: AppTheme.editorialDisplay(size: 22)),
          const SizedBox(height: 12),
          if (_sent)
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(color: AppColors.sageSoft, borderRadius: BorderRadius.circular(8)),
              child: const Text('Inquiry received. Our team replies within one business day.'),
            )
          else ...[
            TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Full Name')),
            const SizedBox(height: 10),
            TextField(controller: _emailCtrl, decoration: const InputDecoration(labelText: 'Email')),
            const SizedBox(height: 10),
            TextField(controller: _subjectCtrl, decoration: const InputDecoration(labelText: 'Subject')),
            const SizedBox(height: 10),
            TextField(controller: _msgCtrl, maxLines: 4, decoration: const InputDecoration(labelText: 'Message (min 15 chars)')),
            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: _sending
                  ? null
                  : () async {
                      final messenger = ScaffoldMessenger.of(context);
                      final api = context.read<ApiClient>();
                      setState(() => _sending = true);
                      try {
                        await api.request(
                          '/contact',
                          method: 'POST',
                          body: {
                            'name': _nameCtrl.text.trim(),
                            'email': _emailCtrl.text.trim(),
                            'subject': _subjectCtrl.text.trim(),
                            'message': _msgCtrl.text.trim(),
                          },
                        );
                        if (mounted) setState(() => _sent = true);
                      } catch (err) {
                        if (mounted) {
                          messenger.showSnackBar(SnackBar(content: Text(err.toString())));
                        }
                      } finally {
                        if (mounted) setState(() => _sending = false);
                      }
                    },
              child: const Text('Send Inquiry'),
            ),
          ],
          const SizedBox(height: 28),
          Text('Terms & Privacy', style: AppTheme.editorialDisplay(size: 20)),
          const SizedBox(height: 8),
          const Text(
            'Online payments are processed exclusively through Stripe Checkout without storing raw card details. Verified reviews require completed reservations. Refresh tokens are cryptographically hashed and rotated on every session.',
            style: TextStyle(fontSize: 12.5, height: 1.55, color: AppColors.inkSecondary),
          ),
        ],
      ),
    );
  }
}
