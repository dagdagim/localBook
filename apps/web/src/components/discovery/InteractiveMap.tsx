import React, { useEffect, useState } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Link } from 'react-router-dom';
import type { BusinessSummary } from './BusinessCard';

type FreeTileStyle = 'voyager' | 'light' | 'street';

const FREE_TILE_STYLES: Record<
  FreeTileStyle,
  { label: string; url: string; attribution: string }
> = {
  voyager: {
    label: 'Editorial',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '© OpenStreetMap contributors © CARTO',
  },
  light: {
    label: 'Minimal',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '© OpenStreetMap contributors © CARTO',
  },
  street: {
    label: 'Street',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors',
  },
};

function MapBoundsController({ businesses }: { businesses: BusinessSummary[] }) {
  const map = useMap();

  useEffect(() => {
    if (businesses.length === 0) return;
    if (businesses.length === 1) {
      map.setView([businesses[0]!.latitude, businesses[0]!.longitude], 14, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(businesses.map((b) => [b.latitude, b.longitude]));
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
  }, [businesses, map]);

  return null;
}

export function InteractiveMap({
  businesses,
  activeId,
  heightClass = 'h-[480px]',
}: {
  businesses: BusinessSummary[];
  activeId?: string;
  heightClass?: string;
}) {
  const [tileStyle, setTileStyle] = useState<FreeTileStyle>('voyager');
  const mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;
  const activeLayer = FREE_TILE_STYLES[tileStyle];
  const tileUrl = mapboxToken
    ? `https://api.mapbox.com/styles/v1/mapbox/light-v11/tiles/{z}/{x}/{y}?access_token=${mapboxToken}`
    : activeLayer.url;
  const attribution = mapboxToken ? '© Mapbox © OpenStreetMap' : activeLayer.attribution;

  const center: [number, number] = businesses[0]
    ? [businesses[0].latitude, businesses[0].longitude]
    : [9.0054, 38.7636];

  return (
    <div
      className={`relative overflow-hidden rounded-card border border-border-hairline ${heightClass}`}
    >
      {!mapboxToken && (
        <div className="absolute right-3 top-3 z-[400] flex items-center gap-1 rounded-pill border border-border-hairline bg-elevated/95 p-1 shadow-editorial backdrop-blur-sm">
          {(Object.keys(FREE_TILE_STYLES) as FreeTileStyle[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTileStyle(key)}
              className={`rounded-pill px-2.5 py-1 text-[11px] font-medium transition ${
                tileStyle === key
                  ? 'bg-ink-primary text-elevated'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {FREE_TILE_STYLES[key].label}
            </button>
          ))}
        </div>
      )}

      <MapContainer center={center} zoom={12} className="h-full w-full" scrollWheelZoom={false}>
        <TileLayer url={tileUrl} attribution={attribution} />
        <MapBoundsController businesses={businesses} />
        {businesses.map((b) => {
          const priceLabel = b.services?.[0]
            ? `$${(b.services[0].priceCents / 100).toFixed(0)}`
            : `★ ${b.averageRating.toFixed(1)}`;
          const icon = L.divIcon({
            className: 'localbook-marker-wrapper',
            html: `<div class="localbook-map-pin ${activeId === b.id ? 'active' : ''}">${priceLabel}</div>`,
            iconSize: [52, 26],
            iconAnchor: [26, 13],
          });

          return (
            <Marker key={b.id} position={[b.latitude, b.longitude]} icon={icon}>
              <Popup>
                <div className="min-w-[200px] space-y-1.5 font-sans">
                  {b.photos?.[0]?.url && (
                    <img
                      src={b.photos[0].url}
                      alt={b.name}
                      className="h-20 w-full rounded object-cover"
                    />
                  )}
                  <p className="text-xs font-semibold text-ink-primary">{b.name}</p>
                  <p className="text-[11px] text-ink-muted">
                    {b.neighborhood}, {b.city} · ★ {b.averageRating.toFixed(1)}
                  </p>
                  <div className="flex items-center justify-between pt-0.5">
                    <Link
                      to={`/businesses/${b.slug}`}
                      className="inline-block text-xs font-semibold text-accent hover:underline"
                    >
                      View & Reserve →
                    </Link>
                    <a
                      href={`https://www.openstreetmap.org/directions?to=${b.latitude},${b.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-medium text-ink-secondary hover:underline"
                    >
                      Directions
                    </a>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}

function PinPickerController({
  lat,
  lng,
  onPick,
}: {
  lat: number;
  lng: number;
  onPick: (lat: number, lng: number) => void;
}) {
  const map = useMap();

  useEffect(() => {
    map.setView([lat, lng], Math.max(map.getZoom(), 13), { animate: true });
  }, [lat, lng, map]);

  useMapEvents({
    click(e) {
      onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });

  return null;
}

export function MapPinPicker({
  lat,
  lng,
  onChange,
}: {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
}) {
  const safeLat = Number.isFinite(lat) ? lat : 9.0054;
  const safeLng = Number.isFinite(lng) ? lng : 38.7636;
  const pinIcon = L.divIcon({
    className: 'localbook-marker-wrapper',
    html: '<div class="localbook-map-pin active">Pin</div>',
    iconSize: [42, 24],
    iconAnchor: [21, 12],
  });

  return (
    <div className="h-44 overflow-hidden rounded-md border border-border-hairline">
      <MapContainer center={[safeLat, safeLng]} zoom={13} className="h-full w-full">
        <TileLayer
          url={FREE_TILE_STYLES.voyager.url}
          attribution={FREE_TILE_STYLES.voyager.attribution}
        />
        <PinPickerController lat={safeLat} lng={safeLng} onPick={onChange} />
        <Marker position={[safeLat, safeLng]} icon={pinIcon} />
      </MapContainer>
    </div>
  );
}
