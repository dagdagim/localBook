import React, { useEffect, useState } from 'react';
import { CalendarOff, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiClientError, apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/FormControls';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface OpeningHour {
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
  isClosed: boolean;
}

interface AvailabilityRule {
  id: string;
  dayOfWeek: number | null;
  specificDate: string | null;
  startTime: string;
  endTime: string;
  capacity: number;
  isBlocked: boolean;
}

interface OwnerBizAvail {
  id: string;
  name: string;
  openingHours: OpeningHour[];
  availabilitySlots: AvailabilityRule[];
}

export function OwnerAvailabilityPage() {
  const { t } = useI18n();
  const { toast } = useToast();

  const [businesses, setBusinesses] = useState<OwnerBizAvail[]>([]);
  const [selectedBizId, setSelectedBizId] = useState('');
  const [hours, setHours] = useState<OpeningHour[]>([]);
  const [savingHours, setSavingHours] = useState(false);

  const [ruleDate, setRuleDate] = useState('');
  const [ruleStart, setRuleStart] = useState('09:00');
  const [ruleEnd, setRuleEnd] = useState('17:00');
  const [ruleBlocked, setRuleBlocked] = useState(true);
  const [ruleCapacity, setRuleCapacity] = useState('1');

  const load = () => {
    apiRequest<{ businesses: OwnerBizAvail[] }>('/businesses/owner/mine')
      .then((res) => {
        setBusinesses(res.data.businesses);
        const target =
          res.data.businesses.find((b) => b.id === selectedBizId) || res.data.businesses[0];
        if (target) {
          setSelectedBizId(target.id);
          setHours(target.openingHours);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const currentBiz = businesses.find((b) => b.id === selectedBizId);

  const handleSelectBiz = (id: string) => {
    setSelectedBizId(id);
    const biz = businesses.find((b) => b.id === id);
    if (biz) setHours(biz.openingHours);
  };

  const handleSaveHours = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBiz) return;
    setSavingHours(true);
    try {
      await apiRequest(`/businesses/${currentBiz.id}/hours`, {
        method: 'PUT',
        body: { openingHours: hours },
      });
      toast({ tone: 'success', title: 'Opening hours updated' });
      load();
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Failed to save hours',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setSavingHours(false);
    }
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBiz || !ruleDate) return;
    try {
      await apiRequest(`/businesses/${currentBiz.id}/availability-rules`, {
        method: 'POST',
        body: {
          specificDate: ruleDate,
          startTime: ruleStart,
          endTime: ruleEnd,
          isBlocked: ruleBlocked,
          capacity: Number(ruleCapacity),
        },
      });
      toast({ tone: 'success', title: 'Availability rule created' });
      setRuleDate('');
      load();
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Invalid rule',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const handleDeleteRule = async (ruleId: string) => {
    if (!currentBiz) return;
    await apiRequest(`/businesses/${currentBiz.id}/availability-rules/${ruleId}`, {
      method: 'DELETE',
    });
    load();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-ink-primary">
            {t.owner.availability}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Manage weekly opening schedules, blackout windows, and date-specific capacity rules.
          </p>
        </div>
        {businesses.length > 1 && (
          <div className="w-64">
            <Select value={selectedBizId} onChange={(e) => handleSelectBiz(e.target.value)}>
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      {/* Weekly Opening Hours */}
      <form
        onSubmit={handleSaveHours}
        className="rounded-card border border-border-hairline bg-elevated p-6"
      >
        <div className="flex items-center justify-between border-b border-border-hairline pb-4">
          <h2 className="font-editorial text-xl font-medium">Weekly Opening Hours</h2>
          <Button type="submit" size="sm" loading={savingHours}>
            {t.common.saveChanges}
          </Button>
        </div>
        <div className="mt-4 space-y-3">
          {hours.map((h, idx) => (
            <div
              key={h.dayOfWeek}
              className="grid grid-cols-1 items-center gap-3 border-b border-border-hairline/60 pb-3 sm:grid-cols-12"
            >
              <span className="text-sm font-medium text-ink-primary sm:col-span-3">
                {WEEKDAYS[h.dayOfWeek]}
              </span>
              <label className="flex items-center gap-2 text-xs text-ink-secondary sm:col-span-3">
                <input
                  type="checkbox"
                  checked={h.isClosed}
                  onChange={(e) => {
                    const next = [...hours];
                    next[idx] = { ...h, isClosed: e.target.checked };
                    setHours(next);
                  }}
                />
                Closed all day
              </label>
              <div className="flex items-center gap-2 sm:col-span-6">
                <input
                  type="time"
                  disabled={h.isClosed}
                  value={h.openTime}
                  onChange={(e) => {
                    const next = [...hours];
                    next[idx] = { ...h, openTime: e.target.value };
                    setHours(next);
                  }}
                  className="rounded border border-border-hairline px-2.5 py-1.5 text-xs tabular-nums disabled:opacity-40"
                />
                <span className="text-xs text-ink-muted">to</span>
                <input
                  type="time"
                  disabled={h.isClosed}
                  value={h.closeTime}
                  onChange={(e) => {
                    const next = [...hours];
                    next[idx] = { ...h, closeTime: e.target.value };
                    setHours(next);
                  }}
                  className="rounded border border-border-hairline px-2.5 py-1.5 text-xs tabular-nums disabled:opacity-40"
                />
              </div>
            </div>
          ))}
        </div>
      </form>

      {/* Date Blackout / Capacity Overrides */}
      <div className="rounded-card border border-border-hairline bg-elevated p-6">
        <h2 className="font-editorial text-xl font-medium">Date Exceptions & Blackout Slots</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Block specific dates/hours for private events or increase concurrent slot capacity.
        </p>

        <form onSubmit={handleAddRule} className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-5">
          <Input
            label="Date"
            type="date"
            required
            value={ruleDate}
            onChange={(e) => setRuleDate(e.target.value)}
          />
          <Input
            label="From"
            type="time"
            required
            value={ruleStart}
            onChange={(e) => setRuleStart(e.target.value)}
          />
          <Input
            label="To"
            type="time"
            required
            value={ruleEnd}
            onChange={(e) => setRuleEnd(e.target.value)}
          />
          <Select
            label="Rule Type"
            value={ruleBlocked ? 'BLOCK' : 'OVERRIDE'}
            onChange={(e) => setRuleBlocked(e.target.value === 'BLOCK')}
          >
            <option value="BLOCK">Block Window</option>
            <option value="OVERRIDE">Custom Capacity</option>
          </Select>
          <div className="flex items-end gap-2">
            {!ruleBlocked && (
              <Input
                label="Cap"
                type="number"
                min={1}
                value={ruleCapacity}
                onChange={(e) => setRuleCapacity(e.target.value)}
              />
            )}
            <Button type="submit" className="w-full">
              <Plus className="h-4 w-4" />
              Add Rule
            </Button>
          </div>
        </form>

        <div className="mt-6 space-y-2">
          {(currentBiz?.availabilitySlots ?? []).length === 0 ? (
            <div className="flex items-center gap-2 rounded-md bg-surface p-4 text-xs text-ink-muted">
              <CalendarOff className="h-4 w-4" />
              No date exceptions configured.
            </div>
          ) : (
            currentBiz!.availabilitySlots.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-md border border-border-hairline px-4 py-2.5 text-xs"
              >
                <div className="flex items-center gap-3">
                  <Badge tone={r.isBlocked ? 'crimson' : 'sage'}>
                    {r.isBlocked ? 'Blocked' : `Capacity ${r.capacity}`}
                  </Badge>
                  <span className="font-medium tabular-nums">
                    {r.specificDate ? r.specificDate.slice(0, 10) : `Weekday ${r.dayOfWeek}`} ·{' '}
                    {r.startTime} – {r.endTime}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteRule(r.id)}
                  className="text-crimson hover:opacity-80"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
