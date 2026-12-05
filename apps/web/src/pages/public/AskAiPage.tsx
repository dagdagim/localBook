import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Database, MapPin, Send, Sparkles } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { ApiClientError, apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { RatingStars } from '../../components/ui/Feedback';

interface AiVenueCard {
  id: string;
  slug: string;
  name: string;
  nameAm?: string | null;
  tagline: string;
  city: string;
  neighborhood: string;
  averageRating: number;
  reviewCount: number;
  coverPhotoUrl?: string | null;
  startingPriceCents: number;
  categoryName: string;
}

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
  venues?: AiVenueCard[];
  errorHint?: string;
}

export function AskAiPage() {
  const [searchParams] = useSearchParams();
  const { t, language, pickLocalized } = useI18n();

  const [input, setInput] = useState(searchParams.get('q') || '');
  const [city, setCity] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);

  const sendMessage = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const history = turns.map((turn) => ({ role: turn.role, content: turn.content }));
    setTurns((prev) => [...prev, { role: 'user', content: trimmed }]);
    setInput('');
    setLoading(true);

    try {
      const res = await apiRequest<{
        reply: string;
        recommendedBusinesses: AiVenueCard[];
      }>('/ai/ask', {
        method: 'POST',
        body: {
          message: trimmed,
          city: city || undefined,
          language,
          history,
        },
      });

      setTurns((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.data.reply,
          venues: res.data.recommendedBusinesses,
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : t.common.errorGeneric;
      setTurns((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: msg,
          errorHint:
            err instanceof ApiClientError && err.code === 'OPENAI_NOT_CONFIGURED'
              ? 'Add OPENAI_API_KEY to apps/api/.env to activate live OpenAI concierge responses, or browse venues directly via Explore.'
              : err instanceof ApiClientError &&
                  (err.code === 'OPENAI_QUOTA_EXCEEDED' || err.code === 'OPENAI_AUTH_ERROR')
                ? 'Verify your OpenAI API billing credits and key status on platform.openai.com, or browse venues directly via Explore.'
                : undefined,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-border-hairline pb-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
          <Sparkles className="h-3.5 w-3.5" />
          Ask LocalBook AI
        </div>
        <h1 className="mt-3 font-editorial text-4xl font-normal text-ink-primary">
          {t.ai.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-secondary">
          {t.ai.subtitle}
        </p>
        <div className="mt-3 inline-flex items-center gap-1.5 text-xs text-sage">
          <Database className="h-3.5 w-3.5" />
          {t.ai.groundedBadge}
        </div>
      </div>

      {/* City Focus Bar */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-ink-muted">City context:</span>
          {['', 'Addis Ababa', 'London', 'New York'].map((c) => (
            <button
              key={c || 'any'}
              type="button"
              onClick={() => setCity(c)}
              className={`rounded-full border px-3 py-1 transition-colors ${
                city === c
                  ? 'border-ink-primary bg-ink-primary text-white'
                  : 'border-border-hairline bg-elevated text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {c || 'All cities'}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation Thread */}
      <div className="mt-6 space-y-6 rounded-card border border-border-hairline bg-elevated p-5 sm:p-7">
        {turns.length === 0 ? (
          <div className="py-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {t.ai.examplesTitle}
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              {[t.ai.example1, t.ai.example2, t.ai.example3].map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => sendMessage(example)}
                  className="rounded-card border border-border-hairline bg-surface p-4 text-left text-xs leading-relaxed text-ink-primary transition-colors hover:border-accent"
                >
                  “{example}”
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {turns.map((turn, idx) => (
              <div key={idx} className={turn.role === 'user' ? 'flex justify-end' : 'space-y-4'}>
                {turn.role === 'user' ? (
                  <div className="max-w-xl rounded-card bg-ink-primary px-4 py-3 text-sm text-white">
                    {turn.content}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="rounded-card border border-border-hairline bg-surface p-5 text-sm leading-relaxed text-ink-primary">
                      <p className="whitespace-pre-line">{turn.content}</p>
                      {turn.errorHint && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border-hairline pt-3 text-xs text-ink-secondary">
                          <span>{turn.errorHint}</span>
                          <Link to="/explore" className="font-semibold text-accent hover:underline">
                            Open Explore Filters →
                          </Link>
                        </div>
                      )}
                    </div>

                    {turn.venues && turn.venues.length > 0 && (
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {turn.venues.map((v) => (
                          <Link
                            key={v.id}
                            to={`/businesses/${v.slug}`}
                            className="group flex gap-3.5 rounded-card border border-border-hairline bg-elevated p-3 transition-shadow hover:shadow-editorial"
                          >
                            <img
                              src={v.coverPhotoUrl || '/images/venues/dining-romantic.jpg'}
                              alt={v.name}
                              className="h-24 w-24 shrink-0 rounded-md object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <Badge tone="neutral">{v.categoryName}</Badge>
                                <RatingStars rating={v.averageRating} count={v.reviewCount} />
                              </div>
                              <h4 className="mt-1 truncate font-editorial text-lg font-medium text-ink-primary group-hover:text-accent">
                                {pickLocalized(v.name, v.nameAm)}
                              </h4>
                              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-muted">
                                <MapPin className="h-3 w-3" />
                                {v.neighborhood}, {v.city}
                              </p>
                              <div className="mt-2 flex items-center justify-between text-xs">
                                <span className="font-semibold text-ink-primary tabular-nums">
                                  From ${(v.startingPriceCents / 100).toFixed(0)}
                                </span>
                                <span className="inline-flex items-center gap-1 font-semibold text-accent">
                                  Reserve <ArrowRight className="h-3 w-3" />
                                </span>
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <Sparkles className="h-4 w-4 animate-spin text-accent" />
                {t.ai.thinking}
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex gap-2 border-t border-border-hairline pt-4">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.ai.placeholder}
            className="flex-1 rounded-md border border-border-hairline bg-canvas px-4 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
          <Button type="submit" loading={loading} disabled={!input.trim()}>
            <Send className="h-4 w-4" />
            {t.ai.send}
          </Button>
        </form>
      </div>
    </div>
  );
}
