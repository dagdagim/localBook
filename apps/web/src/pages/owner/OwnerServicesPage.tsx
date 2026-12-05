import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiClientError, apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';

interface ServiceItem {
  id: string;
  name: string;
  nameAm?: string | null;
  description?: string | null;
  durationMinutes: number;
  priceCents: number;
  capacity: number;
  isActive: boolean;
}

interface OwnerBizWithServices {
  id: string;
  name: string;
  services: ServiceItem[];
}

export function OwnerServicesPage() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [businesses, setBusinesses] = useState<OwnerBizWithServices[]>([]);
  const [selectedBizId, setSelectedBizId] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    nameAm: '',
    description: '',
    durationMinutes: '60',
    priceDollars: '55',
    capacity: '2',
  });

  const load = () => {
    apiRequest<{ businesses: OwnerBizWithServices[] }>('/businesses/owner/mine')
      .then((res) => {
        setBusinesses(res.data.businesses);
        if (res.data.businesses[0] && !selectedBizId) {
          setSelectedBizId(res.data.businesses[0].id);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const currentBiz = businesses.find((b) => b.id === selectedBizId) || businesses[0];

  const openCreateModal = () => {
    setEditingService(null);
    setForm({
      name: '',
      nameAm: '',
      description: '',
      durationMinutes: '60',
      priceDollars: '55',
      capacity: '2',
    });
    setModalOpen(true);
  };

  const openEditModal = (svc: ServiceItem) => {
    setEditingService(svc);
    setForm({
      name: svc.name,
      nameAm: svc.nameAm || '',
      description: svc.description || '',
      durationMinutes: String(svc.durationMinutes),
      priceDollars: (svc.priceCents / 100).toFixed(2),
      capacity: String(svc.capacity),
    });
    setModalOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBiz) return;
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        nameAm: form.nameAm.trim() || undefined,
        description: form.description.trim() || undefined,
        durationMinutes: Number(form.durationMinutes),
        priceCents: Math.round(Number(form.priceDollars) * 100),
        currency: 'USD',
        capacity: Number(form.capacity),
        isActive: editingService?.isActive ?? true,
        sortOrder: currentBiz.services.length,
      };
      if (editingService) {
        await apiRequest(`/businesses/${currentBiz.id}/services/${editingService.id}`, {
          method: 'PATCH',
          body: payload,
        });
        toast({ tone: 'success', title: 'Service updated' });
      } else {
        await apiRequest(`/businesses/${currentBiz.id}/services`, {
          method: 'POST',
          body: payload,
        });
        toast({ tone: 'success', title: 'Service added' });
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Unable to save service',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (svc: ServiceItem) => {
    if (!currentBiz) return;
    await apiRequest(`/businesses/${currentBiz.id}/services/${svc.id}`, {
      method: 'PATCH',
      body: { isActive: !svc.isActive },
    });
    load();
  };

  const handleDelete = async (svcId: string) => {
    if (!currentBiz) return;
    await apiRequest(`/businesses/${currentBiz.id}/services/${svcId}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-ink-primary">
            {t.owner.services}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Configure service pricing, duration, and concurrent slot capacity.
          </p>
        </div>
        {currentBiz && (
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Service
          </Button>
        )}
      </div>

      {businesses.length > 1 && (
        <div className="max-w-xs">
          <Select
            label="Select Venue"
            value={currentBiz?.id || ''}
            onChange={(e) => setSelectedBizId(e.target.value)}
          >
            {businesses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>
      )}

      {currentBiz && (
        <div className="divide-y divide-border-hairline rounded-card border border-border-hairline bg-elevated">
          {currentBiz.services.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-ink-primary">{s.name}</h3>
                  <Badge tone={s.isActive ? 'sage' : 'neutral'}>
                    {s.isActive ? 'Active' : 'Archived'}
                  </Badge>
                </div>
                {s.description && <p className="mt-1 text-xs text-ink-secondary">{s.description}</p>}
                <p className="mt-1.5 text-xs text-ink-muted tabular-nums">
                  {s.durationMinutes} min · ${(s.priceCents / 100).toFixed(2)} · Capacity {s.capacity} slot(s)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => openEditModal(s)}>
                  {t.common.edit}
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleToggleActive(s)}>
                  {s.isActive ? 'Pause' : 'Activate'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-crimson"
                  onClick={() => handleDelete(s.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingService ? `Edit ${editingService.name}` : 'Add Bookable Service'}
      >
        <form onSubmit={handleSaveService} className="space-y-4">
          <Input
            label="Service Name (English)"
            required
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
          <Input
            label="Service Name (Amharic, optional)"
            value={form.nameAm}
            onChange={(e) => setForm((f) => ({ ...f, nameAm: e.target.value }))}
          />
          <Textarea
            label="Description"
            rows={2}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Duration (min)"
              type="number"
              min={10}
              required
              value={form.durationMinutes}
              onChange={(e) => setForm((f) => ({ ...f, durationMinutes: e.target.value }))}
            />
            <Input
              label="Price (USD)"
              type="number"
              min={0}
              step="0.01"
              required
              value={form.priceDollars}
              onChange={(e) => setForm((f) => ({ ...f, priceDollars: e.target.value }))}
            />
            <Input
              label="Slot Capacity"
              type="number"
              min={1}
              required
              value={form.capacity}
              onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" loading={saving}>
              Save Service
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
