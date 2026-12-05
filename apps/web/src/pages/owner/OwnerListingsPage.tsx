import React, { useEffect, useState } from 'react';
import { Compass, ImagePlus, Plus, Star, Trash2 } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiClientError, apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { MapPinPicker } from '../../components/discovery/InteractiveMap';

interface OwnerBusiness {
  id: string;
  name: string;
  nameAm?: string | null;
  slug: string;
  status: string;
  tagline: string;
  description: string;
  priceTier: string;
  city: string;
  neighborhood: string;
  addressLine1: string;
  country: string;
  email: string;
  phone: string;
  latitude: number;
  longitude: number;
  categoryId: string;
  photos: Array<{ id: string; url: string; isCover: boolean }>;
}

interface CategoryOpt {
  id: string;
  name: string;
}

export function OwnerListingsPage() {
  const { t } = useI18n();
  const { toast } = useToast();

  const [businesses, setBusinesses] = useState<OwnerBusiness[]>([]);
  const [maxListings, setMaxListings] = useState(1);
  const [categories, setCategories] = useState<CategoryOpt[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OwnerBusiness | null>(null);
  const [saving, setSaving] = useState(false);
  const [geocoding, setGeocoding] = useState(false);

  const [form, setForm] = useState({
    categoryId: '',
    name: '',
    nameAm: '',
    tagline: '',
    description: '',
    priceTier: 'MODERATE',
    email: '',
    phone: '',
    addressLine1: '',
    neighborhood: '',
    city: 'Addis Ababa',
    country: 'Ethiopia',
    latitude: '9.0054',
    longitude: '38.7636',
  });

  const load = () => {
    apiRequest<{ businesses: OwnerBusiness[]; planLimits: { maxListings: number } }>(
      '/businesses/owner/mine',
    )
      .then((res) => {
        setBusinesses(res.data.businesses);
        setMaxListings(res.data.planLimits.maxListings);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
    apiRequest<CategoryOpt[]>('/categories')
      .then((res) => {
        setCategories(res.data);
        if (res.data[0]) setForm((f) => ({ ...f, categoryId: f.categoryId || res.data[0]!.id }));
      })
      .catch(() => {});
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      categoryId: categories[0]?.id || '',
      name: '',
      nameAm: '',
      tagline: '',
      description: '',
      priceTier: 'MODERATE',
      email: '',
      phone: '',
      addressLine1: '',
      neighborhood: '',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      latitude: '9.0054',
      longitude: '38.7636',
    });
    setModalOpen(true);
  };

  const openEdit = (b: OwnerBusiness) => {
    setEditing(b);
    setForm({
      categoryId: b.categoryId,
      name: b.name,
      nameAm: b.nameAm || '',
      tagline: b.tagline,
      description: b.description,
      priceTier: b.priceTier,
      email: b.email,
      phone: b.phone,
      addressLine1: b.addressLine1,
      neighborhood: b.neighborhood,
      city: b.city,
      country: b.country,
      latitude: String(b.latitude),
      longitude: String(b.longitude),
    });
    setModalOpen(true);
  };

  const handleLookupCoordinates = async () => {
    const addressQuery = [form.addressLine1, form.neighborhood, form.city, form.country]
      .filter(Boolean)
      .join(', ');
    if (addressQuery.trim().length < 3) {
      toast({ tone: 'info', title: 'Enter street address or city first' });
      return;
    }
    setGeocoding(true);
    try {
      const res = await apiRequest<{
        latitude: number;
        longitude: number;
        formattedAddress: string;
        provider: string;
      }>(`/businesses/geocode?address=${encodeURIComponent(addressQuery)}`);
      setForm((f) => ({
        ...f,
        latitude: String(res.data.latitude.toFixed(6)),
        longitude: String(res.data.longitude.toFixed(6)),
      }));
      toast({
        tone: 'success',
        title: `Coordinates resolved (${res.data.provider === 'photon' ? 'OpenStreetMap Photon' : 'OpenStreetMap Nominatim'})`,
        description: res.data.formattedAddress,
      });
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Geocoding unavailable',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setGeocoding(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        nameAm: form.nameAm.trim() || undefined,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
      };
      if (editing) {
        await apiRequest(`/businesses/${editing.id}`, { method: 'PATCH', body: payload });
        toast({ tone: 'success', title: 'Business updated' });
      } else {
        await apiRequest('/businesses', { method: 'POST', body: payload });
        toast({ tone: 'success', title: 'Business submitted for review' });
      }
      setModalOpen(false);
      load();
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

  const handlePhotoUpload = async (businessId: string, file: File) => {
    const fd = new FormData();
    fd.append('image', file);
    try {
      await apiRequest(`/businesses/${businessId}/photos`, {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      toast({ tone: 'success', title: 'Photo uploaded' });
      load();
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Upload failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const handleSetCover = async (businessId: string, photoId: string) => {
    await apiRequest(`/businesses/${businessId}/photos/${photoId}/cover`, { method: 'PATCH' });
    load();
  };

  const handleDeletePhoto = async (businessId: string, photoId: string) => {
    await apiRequest(`/businesses/${businessId}/photos/${photoId}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-ink-primary">
            {t.owner.listings}
          </h1>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            Plan usage: {businesses.length} / {maxListings} listings
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Business Listing
        </Button>
      </div>

      <div className="space-y-6">
        {businesses.map((b) => (
          <div
            key={b.id}
            className="rounded-card border border-border-hairline bg-elevated p-6 shadow-editorial"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-editorial text-2xl font-medium text-ink-primary">{b.name}</h2>
                  <Badge
                    tone={
                      b.status === 'APPROVED'
                        ? 'sage'
                        : b.status === 'PENDING_REVIEW'
                          ? 'ochre'
                          : 'crimson'
                    }
                  >
                    {b.status}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-ink-secondary">
                  {b.addressLine1}, {b.neighborhood}, {b.city}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => openEdit(b)}>
                Edit Profile
              </Button>
            </div>

            {/* Photos Gallery */}
            <div className="mt-5 border-t border-border-hairline pt-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-secondary">
                  Photographs ({b.photos.length})
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-canvas">
                  <ImagePlus className="h-3.5 w-3.5" />
                  Upload Image
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handlePhotoUpload(b.id, file);
                    }}
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {b.photos.map((p) => (
                  <div key={p.id} className="group relative overflow-hidden rounded-md border border-border-hairline">
                    <img src={p.url} alt="" className="h-28 w-full object-cover" />
                    <div className="flex items-center justify-between bg-canvas px-2 py-1 text-[11px]">
                      {p.isCover ? (
                        <span className="font-semibold text-accent">Cover</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSetCover(b.id, p.id)}
                          className="inline-flex items-center gap-1 text-ink-secondary hover:text-ink-primary"
                        >
                          <Star className="h-3 w-3" /> Make cover
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeletePhoto(b.id, p.id)}
                        className="text-crimson hover:opacity-80"
                        aria-label="Delete photo"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Create New Business Listing'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Category"
              value={form.categoryId}
              onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select
              label="Price Tier"
              value={form.priceTier}
              onChange={(e) => setForm((f) => ({ ...f, priceTier: e.target.value }))}
            >
              <option value="BUDGET">Budget ($)</option>
              <option value="MODERATE">Moderate ($$)</option>
              <option value="UPSCALE">Upscale ($$$)</option>
              <option value="LUXURY">Luxury ($$$$)</option>
            </Select>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Venue Name (English)"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <Input
              label="Venue Name (Amharic, optional)"
              value={form.nameAm}
              onChange={(e) => setForm((f) => ({ ...f, nameAm: e.target.value }))}
            />
          </div>
          <Input
            label="Editorial Tagline"
            required
            minLength={5}
            value={form.tagline}
            onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
          />
          <Textarea
            label="Full Description"
            required
            minLength={20}
            rows={4}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Contact Email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
            <Input
              label="Phone"
              required
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Street Address"
              required
              value={form.addressLine1}
              onChange={(e) => setForm((f) => ({ ...f, addressLine1: e.target.value }))}
            />
            <Input
              label="Neighborhood"
              required
              value={form.neighborhood}
              onChange={(e) => setForm((f) => ({ ...f, neighborhood: e.target.value }))}
            />
            <Input
              label="City"
              required
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Country"
              required
              value={form.country}
              onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
            />
            <Input
              label="Latitude"
              type="number"
              step="any"
              required
              value={form.latitude}
              onChange={(e) => setForm((f) => ({ ...f, latitude: e.target.value }))}
            />
            <Input
              label="Longitude"
              type="number"
              step="any"
              required
              value={form.longitude}
              onChange={(e) => setForm((f) => ({ ...f, longitude: e.target.value }))}
            />
          </div>
          <div className="space-y-2 rounded-md border border-border-hairline bg-canvas p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-ink-secondary">
                Lookup from address or click directly on the map to move the pin
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={geocoding}
                onClick={handleLookupCoordinates}
              >
                <Compass className="h-3.5 w-3.5" />
                Lookup Coordinates
              </Button>
            </div>
            <MapPinPicker
              lat={Number(form.latitude)}
              lng={Number(form.longitude)}
              onChange={(lat, lng) =>
                setForm((f) => ({ ...f, latitude: String(lat), longitude: String(lng) }))
              }
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" loading={saving}>
              {t.common.saveChanges}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
