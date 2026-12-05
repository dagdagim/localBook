import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiClientError, apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';

interface AdminCategoryRow {
  id: string;
  name: string;
  nameAm: string;
  slug: string;
  icon: string;
  parentId?: string | null;
  isActive: boolean;
  parent?: { name: string } | null;
  _count: { businesses: number; children: number };
}

export function AdminCategoriesPage() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [items, setItems] = useState<AdminCategoryRow[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    nameAm: '',
    slug: '',
    icon: 'Compass',
    parentId: '',
  });

  const load = () => {
    apiRequest<AdminCategoryRow[]>('/admin/categories')
      .then((res) => setItems(res.data))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/categories', {
        method: 'POST',
        body: {
          name: form.name,
          nameAm: form.nameAm,
          slug: form.slug.toLowerCase(),
          icon: form.icon,
          parentId: form.parentId || null,
        },
      });
      toast({ tone: 'success', title: 'Category created' });
      setModalOpen(false);
      setForm({ name: '', nameAm: '', slug: '', icon: 'Compass', parentId: '' });
      load();
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Create failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const toggleActive = async (cat: AdminCategoryRow) => {
    await apiRequest(`/admin/categories/${cat.id}`, {
      method: 'PATCH',
      body: { isActive: !cat.isActive },
    });
    load();
  };

  const topCategories = items.filter((c) => !c.parentId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-ink-primary">
            {t.admin.categories}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Administer bilingual categories and nested subcategories across the catalog.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          New Category
        </Button>
      </div>

      <div className="overflow-x-auto rounded-card border border-border-hairline bg-elevated p-5">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="py-2 pr-4 font-semibold">Name (EN / አማ)</th>
              <th className="py-2 pr-4 font-semibold">Slug</th>
              <th className="py-2 pr-4 font-semibold">Parent</th>
              <th className="py-2 pr-4 font-semibold">Venues</th>
              <th className="py-2 pr-4 font-semibold">Status</th>
              <th className="py-2 font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {items.map((c) => (
              <tr key={c.id}>
                <td className="py-3 pr-4">
                  <p className="font-semibold text-ink-primary">{c.name}</p>
                  <p className="text-[11px] text-ink-muted">{c.nameAm}</p>
                </td>
                <td className="py-3 pr-4 font-mono">{c.slug}</td>
                <td className="py-3 pr-4 text-ink-secondary">{c.parent?.name || 'Top Level'}</td>
                <td className="py-3 pr-4 tabular-nums">{c._count.businesses}</td>
                <td className="py-3 pr-4">
                  <Badge tone={c.isActive ? 'sage' : 'neutral'}>
                    {c.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </td>
                <td className="py-3">
                  <Button variant="outline" size="sm" onClick={() => toggleActive(c)}>
                    {c.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Category">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Name (English)"
            required
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
          <Input
            label="Name (Amharic)"
            required
            value={form.nameAm}
            onChange={(e) => setForm((f) => ({ ...f, nameAm: e.target.value }))}
          />
          <Input
            label="URL Slug"
            required
            value={form.slug}
            onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
            placeholder="grooming-beauty"
          />
          <Select
            label="Parent Category (optional)"
            value={form.parentId}
            onChange={(e) => setForm((f) => ({ ...f, parentId: e.target.value }))}
          >
            <option value="">None (Top-Level Category)</option>
            {topCategories.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">Create</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
