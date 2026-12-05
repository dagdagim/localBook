import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Building2, User } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiClientError } from '../../services/api';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/FormControls';

export function RegisterPage() {
  const { register } = useAuth();
  const { t, language } = useI18n();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const initialRole =
    new URLSearchParams(location.search).get('role') === 'BUSINESS_OWNER'
      ? 'BUSINESS_OWNER'
      : 'CUSTOMER';

  const [role, setRole] = useState<'CUSTOMER' | 'BUSINESS_OWNER'>(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register({
        name,
        email,
        password,
        role,
        phone: phone.trim() || undefined,
        preferredLanguage: language,
      });
      toast({
        tone: 'success',
        title: 'Account created',
        description: 'We sent a verification link to your email.',
      });
      navigate('/onboarding');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-160px)] max-w-lg flex-col justify-center px-4 py-12">
      <div className="rounded-card border border-border-hairline bg-elevated p-8 shadow-editorial">
        <h1 className="font-editorial text-3xl font-medium text-ink-primary">
          {t.auth.registerTitle}
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">{t.auth.registerSubtitle}</p>

        {error && (
          <div className="mt-5 rounded-md border border-crimson/30 bg-crimson-soft px-3.5 py-2.5 text-xs font-medium text-crimson">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <span className="mb-2 block text-xs font-semibold tracking-wide text-ink-secondary">
              {t.auth.accountType}
            </span>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setRole('CUSTOMER')}
                className={clsx(
                  'flex items-center gap-2.5 rounded-md border p-3 text-left text-xs transition-colors',
                  role === 'CUSTOMER'
                    ? 'border-accent bg-accent-soft text-ink-primary'
                    : 'border-border-hairline bg-elevated text-ink-secondary hover:bg-surface',
                )}
              >
                <User className="h-4 w-4 shrink-0 text-accent" />
                <span className="font-medium">{t.auth.roleCustomer}</span>
              </button>
              <button
                type="button"
                onClick={() => setRole('BUSINESS_OWNER')}
                className={clsx(
                  'flex items-center gap-2.5 rounded-md border p-3 text-left text-xs transition-colors',
                  role === 'BUSINESS_OWNER'
                    ? 'border-accent bg-accent-soft text-ink-primary'
                    : 'border-border-hairline bg-elevated text-ink-secondary hover:bg-surface',
                )}
              >
                <Building2 className="h-4 w-4 shrink-0 text-accent" />
                <span className="font-medium">{t.auth.roleOwner}</span>
              </button>
            </div>
          </div>

          <Input
            label={t.auth.fullName}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Selamawit Girma"
          />
          <Input
            label={t.auth.email}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <Input
            label={t.auth.phone}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+251 91 000 0000"
          />
          <Input
            label={t.auth.password}
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hint={t.auth.passwordRequirements}
          />

          <Button type="submit" loading={loading} className="w-full" size="lg">
            {t.auth.createAccountBtn}
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-ink-secondary">
          {t.auth.haveAccount}{' '}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            {t.auth.signInBtn}
          </Link>
        </p>
      </div>
    </div>
  );
}
