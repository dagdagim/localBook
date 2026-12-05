import React, { useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiClientError } from '../../services/api';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/FormControls';

export function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectTo = new URLSearchParams(location.search).get('redirect') || '/';
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const routeAfterAuth = (role: string, onboardingCompleted: boolean) => {
    if (!onboardingCompleted && role !== 'ADMIN') {
      navigate('/onboarding');
      return;
    }
    if (redirectTo !== '/') {
      navigate(redirectTo);
      return;
    }
    if (role === 'ADMIN') navigate('/admin');
    else if (role === 'BUSINESS_OWNER') navigate('/owner');
    else navigate('/');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      toast({ tone: 'success', title: `Welcome back, ${user.name.split(' ')[0]}` });
      routeAfterAuth(user.role, user.onboardingCompleted);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  };

  const quickFillDev = (devEmail: string, devPassword: string) => {
    setEmail(devEmail);
    setPassword(devPassword);
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-160px)] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-card border border-border-hairline bg-elevated p-8 shadow-editorial">
        <h1 className="font-editorial text-3xl font-medium text-ink-primary">{t.auth.loginTitle}</h1>
        <p className="mt-2 text-sm text-ink-secondary">{t.auth.loginSubtitle}</p>

        {error && (
          <div className="mt-5 rounded-md border border-crimson/30 bg-crimson-soft px-3.5 py-2.5 text-xs font-medium text-crimson">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Input
            label={t.auth.email}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <div>
            <Input
              label={t.auth.password}
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
            <div className="mt-1.5 text-right">
              <Link to="/forgot-password" className="text-xs font-medium text-accent hover:underline">
                {t.auth.forgotPassword}
              </Link>
            </div>
          </div>
          <Button type="submit" loading={loading} className="w-full" size="lg">
            <Lock className="h-4 w-4" />
            {t.auth.signInBtn}
          </Button>
        </form>

        {googleClientId && (
          <div className="mt-6">
            <div className="relative flex items-center justify-center">
              <span className="border-t border-border-hairline w-full" />
              <span className="bg-elevated px-3 text-xs text-ink-muted">{t.auth.orContinueWith}</span>
              <span className="border-t border-border-hairline w-full" />
            </div>
            <div className="mt-4 flex justify-center">
              <GoogleLogin
                onSuccess={async (cred) => {
                  if (!cred.credential) return;
                  try {
                    const user = await loginWithGoogle(cred.credential);
                    routeAfterAuth(user.role, user.onboardingCompleted);
                  } catch (err) {
                    setError(err instanceof ApiClientError ? err.message : t.common.errorGeneric);
                  }
                }}
                onError={() => setError('Google sign-in failed')}
              />
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-ink-secondary">
          {t.auth.noAccount}{' '}
          <Link to="/register" className="font-semibold text-accent hover:underline">
            {t.auth.createAccountBtn}
          </Link>
        </p>
      </div>

      {import.meta.env.DEV && (
        <div className="mt-5 rounded-card border border-border-hairline bg-surface p-4 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-ink-primary">
            <Mail className="h-3.5 w-3.5 text-accent" />
            {t.auth.devCredentials} (Dev Seed Only)
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => quickFillDev('selam.customer@localbook.dev', 'LocalBookCustomer2026!')}
              className="rounded border border-border-hairline bg-elevated px-2 py-1.5 text-left hover:border-accent"
            >
              <span className="block font-semibold text-ink-primary">Customer</span>
              <span className="text-[10px] text-ink-muted">selam.customer</span>
            </button>
            <button
              type="button"
              onClick={() => quickFillDev('dawit.owner@localbook.dev', 'LocalBookOwner2026!')}
              className="rounded border border-border-hairline bg-elevated px-2 py-1.5 text-left hover:border-accent"
            >
              <span className="block font-semibold text-ink-primary">Owner</span>
              <span className="text-[10px] text-ink-muted">dawit.owner</span>
            </button>
            <button
              type="button"
              onClick={() => quickFillDev('admin@localbook.dev', 'LocalBookAdmin2026!')}
              className="rounded border border-border-hairline bg-elevated px-2 py-1.5 text-left hover:border-accent"
            >
              <span className="block font-semibold text-ink-primary">Admin</span>
              <span className="text-[10px] text-ink-muted">admin</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
