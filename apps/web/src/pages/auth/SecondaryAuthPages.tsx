import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, KeyRound, MailCheck, XCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiClientError, apiRequest } from '../../services/api';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/FormControls';

export function ForgotPasswordPage() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: { email },
      });
      setSent(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-160px)] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-card border border-border-hairline bg-elevated p-8 shadow-editorial">
        <h1 className="font-editorial text-3xl font-medium text-ink-primary">
          {t.auth.forgotPassword}
        </h1>
        {sent ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm leading-relaxed text-ink-secondary">
              If an account matches <strong>{email}</strong>, password reset instructions have been sent.
            </p>
            <Link to="/login">
              <Button variant="outline" className="w-full">
                Return to Sign in
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Input
              label={t.auth.email}
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" loading={loading} className="w-full">
              Send Reset Link
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const token = new URLSearchParams(location.search).get('token') || '';
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: { token, password },
      });
      toast({ tone: 'success', title: 'Password updated', description: 'Please sign in.' });
      navigate('/login');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to reset password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-160px)] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-card border border-border-hairline bg-elevated p-8 shadow-editorial">
        <KeyRound className="h-6 w-6 text-accent" />
        <h1 className="mt-3 font-editorial text-3xl font-medium text-ink-primary">Set New Password</h1>
        {error && (
          <div className="mt-4 rounded-md bg-crimson-soft p-3 text-xs text-crimson">{error}</div>
        )}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Input
            label="New password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hint="Min 8 chars, uppercase, lowercase, number"
          />
          <Button type="submit" loading={loading} disabled={!token} className="w-full">
            Reset Password
          </Button>
        </form>
      </div>
    </div>
  );
}

export function VerifyEmailPage() {
  const location = useLocation();
  const token = new URLSearchParams(location.search).get('token') || '';
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Verification token missing.');
      return;
    }
    apiRequest('/auth/verify-email', { method: 'POST', body: { token } })
      .then(() => setStatus('success'))
      .catch((err) => {
        setStatus('error');
        setMessage(err instanceof ApiClientError ? err.message : 'Verification failed.');
      });
  }, [token]);

  return (
    <div className="mx-auto flex min-h-[calc(100vh-160px)] max-w-md flex-col justify-center px-4 py-12 text-center">
      <div className="rounded-card border border-border-hairline bg-elevated p-8 shadow-editorial">
        {status === 'verifying' && <MailCheck className="mx-auto h-8 w-8 animate-pulse text-accent" />}
        {status === 'success' && <CheckCircle2 className="mx-auto h-8 w-8 text-sage" />}
        {status === 'error' && <XCircle className="mx-auto h-8 w-8 text-crimson" />}
        <h1 className="mt-4 font-editorial text-2xl font-medium text-ink-primary">
          {status === 'verifying'
            ? 'Verifying your email...'
            : status === 'success'
              ? 'Email Verified'
              : 'Verification Failed'}
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          {status === 'success'
            ? 'Your email address is now confirmed.'
            : message || 'Please wait while we confirm your token.'}
        </p>
        <div className="mt-6">
          <Link to="/login">
            <Button variant="primary">Continue to LocalBook</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

export function OnboardingPage() {
  const { user, refreshUser } = useAuth();
  const { setLanguage } = useI18n();
  const navigate = useNavigate();

  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'am'>(
    user?.preferredLanguage === 'am' ? 'am' : 'en',
  );
  const [phone, setPhone] = useState(user?.phone || '');
  const [interests, setInterests] = useState<string[]>(['dining', 'wellness']);
  const [saving, setSaving] = useState(false);

  const toggleInterest = (slug: string) => {
    setInterests((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
  };

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/users/onboarding', {
        method: 'POST',
        body: { preferredLanguage, phone: phone.trim() || undefined, interests },
      });
      setLanguage(preferredLanguage);
      await refreshUser();
      navigate(user?.role === 'BUSINESS_OWNER' ? '/owner' : '/explore');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-160px)] max-w-lg flex-col justify-center px-4 py-12">
      <div className="rounded-card border border-border-hairline bg-elevated p-8 shadow-editorial">
        <span className="text-xs font-semibold uppercase tracking-wider text-accent">
          Role Onboarding
        </span>
        <h1 className="mt-1 font-editorial text-3xl font-medium text-ink-primary">
          Personalize your LocalBook experience
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Choose your default language and interests so recommendations feel tailored from day one.
        </p>

        <form onSubmit={handleComplete} className="mt-6 space-y-5">
          <Select
            label="Preferred Language"
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value as 'en' | 'am')}
          >
            <option value="en">English</option>
            <option value="am">አማርኛ (Amharic)</option>
          </Select>

          <Input
            label="Mobile number for booking alerts (optional)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+251 91 000 0000"
          />

          {user?.role !== 'BUSINESS_OWNER' && (
            <div>
              <span className="mb-2 block text-xs font-semibold text-ink-secondary">
                What would you like to discover?
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  { slug: 'dining', label: 'Dining & Culinary' },
                  { slug: 'wellness', label: 'Wellness & Spa' },
                  { slug: 'experiences', label: 'Cultural Workshops' },
                  { slug: 'venues', label: 'Creative Venues' },
                ].map((opt) => {
                  const active = interests.includes(opt.slug);
                  return (
                    <button
                      key={opt.slug}
                      type="button"
                      onClick={() => toggleInterest(opt.slug)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-accent bg-accent text-white'
                          : 'border-border-hairline bg-surface text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <Button type="submit" loading={saving} className="w-full" size="lg">
            {user?.role === 'BUSINESS_OWNER' ? 'Continue to Owner Workspace' : 'Start Exploring'}
          </Button>
        </form>
      </div>
    </div>
  );
}
