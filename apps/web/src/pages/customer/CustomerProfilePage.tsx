import React, { useEffect, useState } from 'react';
import { BellRing, CheckCircle2, ExternalLink, Laptop, LogOut, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiClientError, apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/FormControls';

interface SessionRow {
  id: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt: string;
  expiresAt: string;
}

interface PaymentRow {
  id: string;
  amountCents: number;
  refundedAmountCents: number;
  currency: string;
  status: string;
  receiptUrl?: string | null;
  createdAt: string;
  booking: { referenceCode: string; bookingDate: string };
  business: { name: string };
}

export function CustomerProfilePage() {
  const { user, refreshUser, logout } = useAuth();
  const { t, setLanguage } = useI18n();
  const { toast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'am'>(
    user?.preferredLanguage === 'am' ? 'am' : 'en',
  );
  const [saving, setSaving] = useState(false);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setPhone(user.phone || '');
    setPreferredLanguage(user.preferredLanguage === 'am' ? 'am' : 'en');
    apiRequest<SessionRow[]>('/auth/sessions')
      .then((res) => setSessions(res.data))
      .catch(() => {});
    apiRequest<PaymentRow[]>('/payments/mine')
      .then((res) => setPayments(res.data))
      .catch(() => {});
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/users/profile', {
        method: 'PATCH',
        body: { name, phone: phone.trim() || null, preferredLanguage },
      });
      setLanguage(preferredLanguage);
      await refreshUser();
      toast({ tone: 'success', title: 'Profile updated' });
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Save failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResendVerification = async () => {
    try {
      await apiRequest('/auth/resend-verification', { method: 'POST' });
      toast({ tone: 'success', title: 'Verification email sent' });
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Could not send verification',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    await apiRequest(`/auth/sessions/${sessionId}`, { method: 'DELETE' });
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    toast({ tone: 'info', title: 'Session revoked' });
  };

  const handleLogoutAll = async () => {
    await apiRequest('/auth/logout-all', { method: 'POST' });
    await logout();
  };

  const handleEnableBrowserPush = async () => {
    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
    const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
    if (!vapidKey || !projectId) {
      toast({
        tone: 'info',
        title: 'FCM Web Push not configured',
        description: 'Set VITE_FIREBASE_* credentials to register browser push tokens.',
      });
      return;
    }
    try {
      const { initializeApp, getApps } = await import('firebase/app');
      const { getMessaging, getToken } = await import('firebase/messaging');
      const app = getApps()[0] ?? initializeApp({
        apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
        authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId,
        messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
        appId: import.meta.env.VITE_FIREBASE_APP_ID,
      });
      const messaging = getMessaging(app);
      const token = await getToken(messaging, { vapidKey });
      if (token) {
        await apiRequest('/users/fcm-token', {
          method: 'POST',
          body: { token, deviceLabel: navigator.userAgent.slice(0, 60) },
        });
        toast({ tone: 'success', title: 'Push notifications enabled' });
      }
    } catch {
      toast({ tone: 'error', title: 'Could not register push notifications' });
    }
  };

  if (!user) return null;

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-border-hairline pb-6">
        <h1 className="font-editorial text-3xl font-medium text-ink-primary">{t.nav.profile}</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Manage your identity, language preferences, security sessions, and Stripe payment receipts.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Profile Form */}
        <div className="rounded-card border border-border-hairline bg-elevated p-6 lg:col-span-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-editorial text-xl font-medium">Account Details</h2>
            {user.emailVerifiedAt ? (
              <Badge tone="sage">
                <CheckCircle2 className="h-3 w-3" />
                Verified Email
              </Badge>
            ) : (
              <button
                type="button"
                onClick={handleResendVerification}
                className="inline-flex items-center gap-1 text-xs font-semibold text-ochre hover:underline"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Verify Email
              </button>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <Input label="Email" value={user.email} disabled />
            <Input
              label="Full name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              label="Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Select
              label="Language"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as 'en' | 'am')}
            >
              <option value="en">English</option>
              <option value="am">አማርኛ (Amharic)</option>
            </Select>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button type="submit" loading={saving}>
                {t.common.saveChanges}
              </Button>
              <Button type="button" variant="outline" onClick={handleEnableBrowserPush}>
                <BellRing className="h-3.5 w-3.5" />
                Enable Push Alerts
              </Button>
            </div>
          </form>
        </div>

        {/* Active Sessions */}
        <div className="rounded-card border border-border-hairline bg-elevated p-6 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-editorial text-xl font-medium">Active Sessions</h2>
            <Button variant="ghost" size="sm" className="text-crimson" onClick={handleLogoutAll}>
              <LogOut className="h-3.5 w-3.5" />
              Sign out all devices
            </Button>
          </div>
          <div className="space-y-3">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 rounded-md border border-border-hairline bg-surface p-3 text-xs"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Laptop className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink-primary">
                      {s.userAgent || 'Web Browser Session'}
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      IP {s.ipAddress || 'local'} · Started {new Date(s.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => handleRevokeSession(s.id)}>
                  Revoke
                </Button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Payment History */}
      <div className="rounded-card border border-border-hairline bg-elevated p-6">
        <h2 className="font-editorial text-xl font-medium">Payment History & Receipts</h2>
        {payments.length === 0 ? (
          <p className="mt-3 text-xs text-ink-muted">No online payment transactions recorded yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-hairline text-ink-muted">
                <tr>
                  <th className="py-2 pr-4 font-semibold">Booking</th>
                  <th className="py-2 pr-4 font-semibold">Venue</th>
                  <th className="py-2 pr-4 font-semibold">Date</th>
                  <th className="py-2 pr-4 font-semibold">Amount</th>
                  <th className="py-2 pr-4 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-4 font-mono font-semibold">{p.booking.referenceCode}</td>
                    <td className="py-3 pr-4">{p.business.name}</td>
                    <td className="py-3 pr-4 text-ink-muted">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 pr-4 font-semibold tabular-nums">
                      ${(p.amountCents / 100).toFixed(2)} {p.currency}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge tone={p.status === 'PAID' ? 'sage' : 'neutral'}>{p.status}</Badge>
                    </td>
                    <td className="py-3">
                      {p.receiptUrl ? (
                        <a
                          href={p.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                        >
                          Stripe Receipt <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-ink-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
