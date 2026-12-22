import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

// Clean Leaflet wrapper using OpenStreetMap tiles (no external marker PNG breakage)
export function MapView({ center = [16.5062, 80.6480], zoom = 7, markers = [], height = '280px', onPickLocation }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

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
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    if (onPickLocation) {
      map.on('click', (e) => {
        onPickLocation(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setView(center, zoom, { animate: true });
  }, [center[0], center[1], zoom]);

  useEffect(() => {
    if (!layerRef.current) return;
    layerRef.current.clearLayers();
    markers.forEach((m) => {
      if (typeof m.lat !== 'number' || typeof m.lng !== 'number') return;
      const color = m.critical ? '#DC2626' : m.resolved ? '#15803D' : '#1D4ED8';
      const circle = L.circleMarker([m.lat, m.lng], {
        radius: m.critical ? 9 : 7,
        fillColor: color,
        color: '#FFFFFF',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9,
      });
      if (m.label || m.sublabel) {
        circle.bindPopup(`<strong>${m.label || 'Location'}</strong>${m.sublabel ? `<br/><span>${m.sublabel}</span>` : ''}`);
      }
      circle.addTo(layerRef.current);
    });
  }, [markers]);

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className="w-full rounded-lg border border-slate-200 overflow-hidden bg-slate-100"
    />
  );
}
