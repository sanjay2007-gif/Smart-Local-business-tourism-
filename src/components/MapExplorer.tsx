import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapMarkerItem {
  id: number | string;
  title: string;
  subtitle: string;
  latitude: number;
  longitude: number;
  priceLabel?: string;
  href?: string;
}

interface MapExplorerProps {
  markers: MapMarkerItem[];
  selectedId?: number | string | null;
  onSelectMarker?: (id: number | string) => void;
  heightClass?: string;
  center?: [number, number];
  zoom?: number;
}

export const MapExplorer: React.FC<MapExplorerProps> = ({
  markers,
  selectedId = null,
  onSelectMarker,
  heightClass = 'h-[440px]',
  center = [22.5, 77.5],
  zoom = 5,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (markers.length === 0) {
      map.setView(center, zoom);
      return;
    }

    const bounds: L.LatLngExpression[] = [];

    markers.forEach((m) => {
      const isSelected = selectedId !== null && String(selectedId) === String(m.id);
      const pinColor = isSelected ? '#8C6239' : '#163829';

      const icon = L.divIcon({
        className: 'custom-tournest-pin',
        html: `<div style="display:flex;align-items:center;justify-content:center;width:${
          isSelected ? '32px' : '26px'
        };height:${
          isSelected ? '32px' : '26px'
        };border-radius:9999px;background:${pinColor};color:#ffffff;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(0,0,0,0.28);font-size:11px;font-weight:700;">●</div>`,
        iconSize: [isSelected ? 32 : 26, isSelected ? 32 : 26],
        iconAnchor: [isSelected ? 16 : 13, isSelected ? 16 : 13],
      });

      const marker = L.marker([m.latitude, m.longitude], { icon });

      const directionsUrl = `https://www.openstreetmap.org/directions?to=${m.latitude}%2C${m.longitude}`;
      const linkHtml = m.href
        ? `<a href="${m.href}" style="display:inline-block;margin-top:6px;font-size:12px;font-weight:600;color:#163829;text-decoration:underline;">View listing</a>`
        : '';

      marker.bindPopup(
        `<div style="min-width:170px;font-family:'Plus Jakarta Sans',sans-serif;">
          <div style="font-weight:600;font-size:13px;color:#17211B;margin-bottom:2px;">${m.title}</div>
          <div style="font-size:11px;color:#526057;">${m.subtitle}</div>
          ${
            m.priceLabel
              ? `<div style="font-size:12px;font-weight:600;color:#163829;margin-top:4px;">${m.priceLabel}</div>`
              : ''
          }
          <div style="display:flex;gap:10px;align-items:center;">
            ${linkHtml}
            <a href="${directionsUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;font-size:11px;color:#526057;text-decoration:underline;">Directions</a>
          </div>
        </div>`,
      );

      marker.on('click', () => {
        if (onSelectMarker) onSelectMarker(m.id);
      });

      marker.addTo(group);
      bounds.push([m.latitude, m.longitude]);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 13);
    } else {
      map.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 12 });
    }
  }, [markers, selectedId, onSelectMarker, center, zoom]);

  return (
    <div className="bg-white border border-stone-200/80 rounded-xl overflow-hidden">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
    </div>
  );
};
