import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import '../core/i18n/app_strings.dart';
import '../core/network/api_client.dart';
import '../core/theme/app_theme.dart';
import '../widgets/editorial_widgets.dart';
import 'business_detail_screen.dart';

class _AiTurn {
  final String role;
  final String content;
  final List<Map<String, dynamic>> venues;

  _AiTurn({required this.role, required this.content, this.venues = const []});
}

class AskAiScreen extends StatefulWidget {
  const AskAiScreen({super.key});

  @override
  State<AskAiScreen> createState() => _AskAiScreenState();
}

class _AskAiScreenState extends State<AskAiScreen> {
  final _inputController = TextEditingController();
  final List<_AiTurn> _turns = [];
  String _selectedCity = '';
  bool _loading = false;

  @override
  void dispose() {
    _inputController.dispose();
    super.dispose();
  }

  Future<void> _send(String message) async {
    final trimmed = message.trim();
    if (trimmed.isEmpty || _loading) return;

    final history =
        _turns.map((t) => {'role': t.role, 'content': t.content}).toList();

    setState(() {
      _turns.add(_AiTurn(role: 'user', content: trimmed));
      _inputController.clear();
      _loading = true;
    });

    try {
      final api = context.read<ApiClient>();
      final lang = context.read<LocaleProvider>().language;
      final res = await api.request(
        '/ai/ask',
        method: 'POST',
        body: {
          'message': trimmed,
          if (_selectedCity.isNotEmpty) 'city': _selectedCity,
          'language': lang,
          'history': history,
        },
      ) as Map<String, dynamic>;

      final venues = (res['recommendedBusinesses'] as List<dynamic>? ?? [])
          .cast<Map<String, dynamic>>();
      if (mounted) {
        setState(() {
          _turns.add(_AiTurn(
            role: 'assistant',
            content: res['reply'] as String? ?? '',
            venues: venues,
          ));
        });
      }
    } catch (err) {
      if (mounted) {
        setState(() {
          _turns.add(_AiTurn(
            role: 'assistant',
            content: err.toString(),
          ));
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<LocaleProvider>().strings;

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 10, 18, 10),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 30,
                    height: 30,
                    decoration: const BoxDecoration(
                      color: AppColors.accentSoft,
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(LucideIcons.sparkles, size: 15, color: AppColors.accent),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(s.askAiTitle, style: AppTheme.editorialDisplay(size: 22)),
                  ),
                  if (_turns.isNotEmpty)
                    TextButton(
                      onPressed: () => setState(() => _turns.clear()),
                      child: const Text('Clear', style: TextStyle(fontSize: 12)),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              SizedBox(
                height: 36,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  children: ['', 'Addis Ababa', 'London', 'New York'].map((c) {
                    final selected = _selectedCity == c;
                    return Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: Text(c.isEmpty ? 'All Cities' : c),
                        selected: selected,
                        onSelected: (_) => setState(() => _selectedCity = c),
                      ),
                    );
                  }).toList(),
                ),
              ),
            ],
          ),
        ),
        const Divider(height: 1),
        Expanded(
          child: _turns.isEmpty
              ? ListView(
                  padding: const EdgeInsets.fromLTRB(20, 28, 20, 24),
                  children: [
                    Text(
                      'Local Concierge',
                      style: AppTheme.editorialDisplay(size: 26),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Ask by neighborhood, mood, budget, or availability — grounded in real LocalBook listings.',
                      style: TextStyle(
                        fontSize: 13.5,
                        height: 1.5,
                        color: AppColors.inkSecondary,
                      ),
                    ),
                    const SizedBox(height: 22),
                    const Text(
                      'POPULAR REQUESTS',
                      style: TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 1.1,
                        color: AppColors.inkMuted,
                      ),
                    ),
                    const SizedBox(height: 10),
                    ...[
                      'Romantic restaurant in Addis Ababa under \$100',
                      'Thermal spa or massage in London under \$120',
                      'Pottery or coffee workshop under \$70',
                    ].map(
                      (prompt) => Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: InkWell(
                          onTap: () => _send(prompt),
                          borderRadius: BorderRadius.circular(16),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                            decoration: BoxDecoration(
                              color: AppColors.elevated,
                              borderRadius: BorderRadius.circular(16),
                              boxShadow: AppShadows.card,
                            ),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    '“$prompt”',
                                    style: const TextStyle(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w500,
                                      color: AppColors.inkPrimary,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                const Icon(LucideIcons.arrowUpRight, size: 16, color: AppColors.accent),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                )
              : ListView.builder(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 20),
                  itemCount: _turns.length + (_loading ? 1 : 0),
                  itemBuilder: (context, idx) {
                    if (idx == _turns.length) {
                      return const Padding(
                        padding: EdgeInsets.symmetric(vertical: 12),
                        child: Row(
                          children: [
                            SizedBox(
                              width: 15,
                              height: 15,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: AppColors.accent,
                              ),
                            ),
                            SizedBox(width: 10),
                            Text(
                              'Checking live venues & times...',
                              style: TextStyle(fontSize: 12.5, color: AppColors.inkSecondary),
                            ),
                          ],
                        ),
                      );
                    }

                    final turn = _turns[idx];
                    if (turn.role == 'user') {
                      return Align(
                        alignment: Alignment.centerRight,
                        child: Container(
                          margin: const EdgeInsets.only(bottom: 14, left: 52),
                          padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 11),
                          decoration: BoxDecoration(
                            color: AppColors.inkPrimary,
                            borderRadius: BorderRadius.circular(18),
                          ),
                          child: Text(
                            turn.content,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 13.5,
                              height: 1.4,
                            ),
                          ),
                        ),
                      );
                    }

                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          margin: const EdgeInsets.only(bottom: 12, right: 20),
                          padding: const EdgeInsets.all(15),
                          decoration: BoxDecoration(
                            color: AppColors.elevated,
                            borderRadius: BorderRadius.circular(18),
                            boxShadow: AppShadows.card,
                          ),
                          child: Text(
                            turn.content,
                            style: const TextStyle(fontSize: 13.5, height: 1.5),
                          ),
                        ),
                        if (turn.venues.isNotEmpty)
                          SizedBox(
                            height: 92,
                            child: ListView.separated(
                              scrollDirection: Axis.horizontal,
                              itemCount: turn.venues.length,
                              separatorBuilder: (_, __) => const SizedBox(width: 10),
                              itemBuilder: (context, vIdx) {
                                final v = turn.venues[vIdx];
                                return InkWell(
                                  onTap: () => Navigator.of(context).push(
                                    MaterialPageRoute(
                                      builder: (_) => BusinessDetailScreen(
                                        slugOrId: v['slug'] as String,
                                      ),
                                    ),
                                  ),
                                  borderRadius: BorderRadius.circular(16),
                                  child: Container(
                                    width: 265,
                                    padding: const EdgeInsets.all(10),
                                    decoration: BoxDecoration(
                                      color: AppColors.elevated,
                                      borderRadius: BorderRadius.circular(16),
                                      boxShadow: AppShadows.card,
                                    ),
                                    child: Row(
                                      children: [
                                        VenueImage(
                                          pathOrUrl: (v['coverPhotoUrl'] as String?) ??
                                              '/images/venues/dining-romantic.jpg',
                                          width: 68,
                                          height: 68,
                                          borderRadius: BorderRadius.circular(10),
                                        ),
                                        const SizedBox(width: 11),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            mainAxisAlignment: MainAxisAlignment.center,
                                            children: [
                                              Text(
                                                v['name'] as String,
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                                style: const TextStyle(
                                                  fontSize: 14,
                                                  fontWeight: FontWeight.w700,
                                                ),
                                              ),
                                              const SizedBox(height: 3),
                                              Text(
                                                '${v['neighborhood']}, ${v['city']}',
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                                style: const TextStyle(
                                                  fontSize: 11.5,
                                                  color: AppColors.inkMuted,
                                                ),
                                              ),
                                              const SizedBox(height: 4),
                                              Text(
                                                'From \$${(((v['startingPriceCents'] as num?) ?? 0) / 100).round()}',
                                                style: const TextStyle(
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.w700,
                                                  color: AppColors.accent,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        const Icon(
                                          LucideIcons.chevronRight,
                                          size: 16,
                                          color: AppColors.inkMuted,
                                        ),
                                      ],
                                    ),
                                  ),
                                );
                              },
                            ),
                          ),
                        const SizedBox(height: 14),
                      ],
                    );
                  },
                ),
        ),
        Container(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
          decoration: const BoxDecoration(
            color: AppColors.canvas,
            border: Border(top: BorderSide(color: AppColors.borderHairline, width: 0.7)),
          ),
          child: Container(
            height: 48,
            padding: const EdgeInsets.only(left: 16, right: 6),
            decoration: BoxDecoration(
              color: AppColors.elevated,
              borderRadius: BorderRadius.circular(999),
              boxShadow: AppShadows.card,
            ),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _inputController,
                    onSubmitted: _send,
                    style: const TextStyle(fontSize: 13.5),
                    decoration: InputDecoration(
                      hintText: s.askAiPlaceholder,
                      border: InputBorder.none,
                      enabledBorder: InputBorder.none,
                      focusedBorder: InputBorder.none,
                      fillColor: Colors.transparent,
                      contentPadding: EdgeInsets.zero,
                      isDense: true,
                    ),
                  ),
                ),
                InkWell(
                  onTap: _loading ? null : () => _send(_inputController.text),
                  borderRadius: BorderRadius.circular(999),
                  child: Container(
                    width: 36,
                    height: 36,
                    decoration: const BoxDecoration(
                      color: AppColors.accent,
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(LucideIcons.send, size: 15, color: Colors.white),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
