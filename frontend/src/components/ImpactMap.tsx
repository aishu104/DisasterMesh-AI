import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { AffectedLocation, RoadEdge, Shelter, Village } from '../types';

interface ImpactMapProps {
  villages: Village[];
  affectedLocations: AffectedLocation[];
  shelters: Shelter[];
  roads: RoadEdge[];
  internetConnected: boolean;
  pickMode: boolean;
  pickedCoords: { lat: number; lng: number } | null;
  onPickCoordinates: (lat: number, lng: number) => void;
  onRouteFromLocation: (originId: string, nearestShelterId: string) => void;
}

const RISK_COLORS: Record<string, string> = {
  Critical: '#ef4444', // Red
  High: '#f97316', // Orange
  Moderate: '#eab308', // Yellow
  Low: '#22c55e', // Green
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

export const ImpactMap: React.FC<ImpactMapProps> = ({
  villages,
  affectedLocations,
  shelters,
  roads,
  internetConnected,
  pickMode,
  pickedCoords,
  onPickCoordinates,
  onRouteFromLocation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const pickModeRef = useRef(pickMode);
  const onPickRef = useRef(onPickCoordinates);
  const onRouteRef = useRef(onRouteFromLocation);
  const hasFittedRef = useRef(false);

  pickModeRef.current = pickMode;
  onPickRef.current = onPickCoordinates;
  onRouteRef.current = onRouteFromLocation;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [16.45, 80.3],
      zoom: 7,
      zoomControl: true,
      attributionControl: true,
    });

    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (pickModeRef.current) {
        const lat = Number(ev.latlng.lat.toFixed(4));
        const lng = Number(ev.latlng.lng.toFixed(4));
        onPickRef.current(lat, lng);
      }
    });

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  // OpenStreetMap online tiles or offline grid
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    if (internetConnected) {
      const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '&copy; OpenStreetMap contributors',
      });
      tiles.addTo(map);
      tileLayerRef.current = tiles;
    }
  }, [internetConnected]);

  // Render markers, popups, roads, and coordinate picker pin
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (!internetConnected) {
      L.rectangle(
        [
          [13.0, 76.0],
          [20.0, 85.0],
        ],
        {
          color: '#1e3a5f',
          weight: 1,
          fillColor: '#071326',
          fillOpacity: 0.92,
          interactive: false,
        }
      ).addTo(group);
    }

    // Roads backdrop
    roads.forEach((edge) => {
      const color =
        edge.status === 'flooded' ? '#ef4444' : edge.status === 'caution' ? '#f59e0b' : '#334155';
      L.polyline(edge.coordinates, {
        color,
        weight: edge.status === 'flooded' ? 3 : 2,
        opacity: 0.65,
        dashArray: edge.status === 'flooded' ? '5 5' : undefined,
      }).addTo(group);
    });

    const findNearestShelterId = (lat: number, lng: number) => {
      if (!shelters.length) return 'shelter_hub_1';
      return shelters.reduce((best, curr) =>
        haversineKm(lat, lng, curr.lat, curr.lng) < haversineKm(lat, lng, best.lat, best.lng) ? curr : best
      ).id;
    };

    const allPoints: [number, number][] = [];

    // Shelters -> Blue (#3b82f6)
    shelters.forEach((s) => {
      allPoints.push([s.lat, s.lng]);
      L.circleMarker([s.lat, s.lng], {
        radius: 8,
        color: '#ffffff',
        weight: 2,
        fillColor: '#3b82f6',
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<div class="text-xs space-y-1">
            <div class="font-bold text-blue-300">SHELTER: ${s.name}</div>
            <div>Capacity: ${s.capacity.toLocaleString()}</div>
            <div>Elevation: ${s.elevation_m} m</div>
            <div>Coords: ${s.lat.toFixed(4)}, ${s.lng.toFixed(4)}</div>
          </div>`
        )
        .addTo(group);
    });

    // Villages -> Color-coded by risk_level
    villages.forEach((v) => {
      allPoints.push([v.lat, v.lng]);
      const color = RISK_COLORS[v.risk_level] || '#22c55e';
      const nearestShelter = findNearestShelterId(v.lat, v.lng);

      const popupEl = document.createElement('div');
      popupEl.className = 'text-xs space-y-1.5 min-w-[200px]';
      popupEl.innerHTML = `
        <div class="font-bold text-white">${v.name}</div>
        <div class="text-slate-300">${v.district}, ${v.state}</div>
        <div>Risk: <strong style="color:${color}">${v.risk_level}</strong> (${v.confidence.toFixed(0)}% conf.)</div>
        <div>Rain: ${v.rainfall_mm} mm · River: ${v.water_level_m} m</div>
        <div>Affected Est.: ${v.affected_people.toLocaleString()} / ${v.population.toLocaleString()}</div>
        <div>Shelters: ${v.shelters_available} (cap ${v.shelter_capacity.toLocaleString()})</div>
      `;
      const btn = document.createElement('button');
      btn.textContent = 'Calculate Safe Route to Shelter →';
      btn.className =
        'mt-1 w-full rounded bg-blue-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-blue-500';
      btn.onclick = () => onRouteRef.current(v.id, nearestShelter);
      popupEl.appendChild(btn);

      L.circleMarker([v.lat, v.lng], {
        radius: 10,
        color: '#ffffff',
        weight: 2.5,
        fillColor: color,
        fillOpacity: 0.95,
      })
        .bindPopup(popupEl)
        .addTo(group);
    });

    // Affected Locations -> Color-coded by risk_level (diamond/smaller ring with dark border)
    affectedLocations.forEach((loc) => {
      allPoints.push([loc.lat, loc.lng]);
      const color = RISK_COLORS[loc.risk_level] || '#eab308';
      const nearestShelter = findNearestShelterId(loc.lat, loc.lng);

      const popupEl = document.createElement('div');
      popupEl.className = 'text-xs space-y-1.5 min-w-[210px]';
      popupEl.innerHTML = `
        <div class="font-bold text-white">${loc.name}</div>
        <div class="text-cyan-300">${loc.location_type} · ${loc.village_name || loc.village_id}</div>
        <div>Risk: <strong style="color:${color}">${loc.risk_level}</strong> · Water: ${loc.flood_water_level_m} m</div>
        <div>Affected: ${loc.estimated_affected.toLocaleString()} (Vulnerable: ${loc.vulnerable_population.toLocaleString()})</div>
        ${loc.description ? `<div class="text-slate-300">${loc.description}</div>` : ''}
      `;
      const btn = document.createElement('button');
      btn.textContent = 'Find Safe Evacuation Route →';
      btn.className =
        'mt-1 w-full rounded bg-cyan-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-cyan-500';
      btn.onclick = () => onRouteRef.current(loc.id, nearestShelter);
      popupEl.appendChild(btn);

      L.circleMarker([loc.lat, loc.lng], {
        radius: 7,
        color: '#0f172a',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.95,
      })
        .bindPopup(popupEl)
        .addTo(group);
    });

    // Coordinate picker pin
    if (pickedCoords) {
      L.circleMarker([pickedCoords.lat, pickedCoords.lng], {
        radius: 9,
        color: '#22d3ee',
        weight: 3,
        fillColor: '#ffffff',
        fillOpacity: 0.8,
      })
        .bindPopup(
          `<div class="text-xs"><strong>Picked Coordinates</strong><br/>Lat: ${pickedCoords.lat}<br/>Lng: ${pickedCoords.lng}</div>`
        )
        .addTo(group);
    }

    if (!hasFittedRef.current && allPoints.length > 0) {
      map.fitBounds(L.latLngBounds(allPoints).pad(0.25), { maxZoom: 10 });
      hasFittedRef.current = true;
    }
  }, [villages, affectedLocations, shelters, roads, internetConnected, pickedCoords]);

  return (
    <div className="relative h-[440px] w-full overflow-hidden rounded-xl border border-slate-800 bg-[#071224]">
      <div
        ref={containerRef}
        className={`h-full w-full ${pickMode ? 'cursor-crosshair' : ''}`}
      />

      {pickMode && (
        <div className="pointer-events-none absolute left-1/2 top-3 z-[400] -translate-x-1/2 rounded-full border border-cyan-400 bg-[#091426]/95 px-4 py-1.5 text-xs font-semibold text-cyan-200 shadow-lg">
          Click anywhere on the map to capture Latitude & Longitude
        </div>
      )}

      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap gap-2.5 rounded-lg border border-slate-700/80 bg-[#091426]/90 px-3 py-2 text-[11px] text-slate-300 backdrop-blur">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Critical
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> High
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-yellow-500" /> Moderate
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-green-500" /> Low
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-500" /> Shelters
        </span>
      </div>
    </div>
  );
};
