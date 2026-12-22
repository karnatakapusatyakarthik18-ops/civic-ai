import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

/**
 * Helper to determine map pin status color for any complaint:
 * - 'green'  = Solved (Resolved / Closed)
 * - 'orange' = In Process (Assigned / Accepted / In Progress / Pending Verification / Submitted)
 * - 'red'    = Not Solved / Escalated / Reopened / Overdue / Emergency
 */
export function getComplaintMapStatus(complaint) {
  if (!complaint) return 'orange';
  if (['Resolved', 'Closed'].includes(complaint.status)) return 'green';
  const overdue =
    complaint.slaDeadline &&
    !['Resolved', 'Closed'].includes(complaint.status) &&
    new Date(complaint.slaDeadline).getTime() < Date.now();
  if (
    complaint.isEmergency ||
    ['Escalated', 'Reopened'].includes(complaint.status) ||
    overdue
  ) {
    return 'red';
  }
  return 'orange';
}

const COLOR_HEX = {
  green: '#16A34A',
  orange: '#EA580C',
  red: '#DC2626',
  blue: '#1D4ED8',
};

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
      const colorKey = m.statusColor || (m.critical ? 'red' : m.resolved ? 'green' : 'blue');
      const color = COLOR_HEX[colorKey] || COLOR_HEX.blue;
      const circle = L.circleMarker([m.lat, m.lng], {
        radius: colorKey === 'red' ? 10 : 8,
        fillColor: color,
        color: '#FFFFFF',
        weight: 2.5,
        opacity: 1,
        fillOpacity: 0.92,
      });
      if (m.label || m.sublabel) {
        circle.bindPopup(
          `<div style="font-family:Inter,sans-serif;font-size:12px;line-height:1.4">
            <strong style="color:${color}">${m.label || 'Location'}</strong>
            ${m.sublabel ? `<div style="margin-top:2px;color:#334155">${m.sublabel}</div>` : ''}
          </div>`
        );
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
