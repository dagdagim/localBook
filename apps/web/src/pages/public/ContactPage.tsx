import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiClientError, apiRequest } from '../../services/api';
import { Button } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/FormControls';

export function ContactPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest<{ id: string }>('/contact', {
        method: 'POST',
        body: { name, email, subject, message },
      });
      setSubmittedId(res.data.id);
      toast({ tone: 'success', title: 'Inquiry submitted' });
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Submission failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
            Concierge & Support
          </p>
          <h1 className="mt-2 font-editorial text-4xl font-normal text-ink-primary">
            How can we help?
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
            Whether you need assistance with a reservation, refund status, or onboarding your venue onto LocalBook, our team responds within one business day.
          </p>

          <div className="mt-8 space-y-4 border-t border-border-hairline pt-6 text-sm text-ink-secondary">
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-accent" />
              <span>concierge@localbook.app</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-accent" />
              <span>+251 11 660 0000 · +44 20 7946 0000</span>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="h-4 w-4 text-accent" />
              <span>Bole, Addis Ababa · Soho, London</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-card border border-border-hairline bg-elevated p-7 shadow-editorial">
            {submittedId ? (
              <div className="space-y-4 py-6 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-sage" />
                <h2 className="font-editorial text-2xl text-ink-primary">Message Received</h2>
                <p className="text-sm text-ink-secondary">
                  Reference ticket{' '}
                  <strong className="font-mono text-ink-primary">
                    {submittedId.slice(0, 8).toUpperCase()}
                  </strong>
                  . We have sent a confirmation to {email}.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Full name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <Input
                    label="Email address"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <Input
                  label="Subject"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Booking assistance, venue onboarding, billing..."
                />
                <Textarea
                  label="Message"
                  rows={5}
                  required
                  minLength={15}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
                <Button type="submit" loading={loading} size="lg">
                  Send Message
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
