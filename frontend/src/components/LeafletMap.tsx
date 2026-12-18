import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { SafeRouteResponse } from '../types';

interface LeafletMapProps {
  routeData: SafeRouteResponse | null;
  internetConnected: boolean;
}

const RISK_COLORS: Record<string, string> = {
  Critical: '#ef4444', // Red
  High: '#f97316', // Orange
  Moderate: '#eab308', // Yellow
  Low: '#22c55e', // Green
};

export const LeafletMap: React.FC<LeafletMapProps> = ({ routeData, internetConnected }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [16.45, 80.2],
      zoom: 7,
      zoomControl: true,
      attributionControl: true,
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

  // Toggle OpenStreetMap tiles based on online/offline simulation mode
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

  // Draw regional graph edges, flooded roads, shelters, villages, affected locations, and safe route
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group || !routeData) return;

    group.clearLayers();

    if (!internetConnected) {
      L.rectangle(
        [
          [13.5, 76.5],
          [19.5, 84.5],
        ],
        {
          color: '#1e3a5f',
          weight: 1,
          fillColor: '#071326',
          fillOpacity: 0.9,
          interactive: false,
        }
      ).addTo(group);

      for (let lat = 14; lat <= 19; lat += 0.5) {
        L.polyline(
          [
            [lat, 76.5],
            [lat, 84.5],
          ],
          { color: '#132847', weight: 1, dashArray: '4 6', interactive: false }
        ).addTo(group);
      }
      for (let lng = 77; lng <= 84; lng += 0.5) {
        L.polyline(
          [
            [13.5, lng],
            [19.5, lng],
          ],
          { color: '#132847', weight: 1, dashArray: '4 6', interactive: false }
        ).addTo(group);
      }
    }

    routeData.all_edges.forEach((edge) => {
      const color =
        edge.status === 'flooded' ? '#ef4444' : edge.status === 'caution' ? '#f59e0b' : '#475569';
      const dash = edge.status === 'flooded' ? '6 6' : undefined;
      L.polyline(edge.coordinates, {
        color,
        weight: edge.status === 'flooded' ? 4 : 3,
        opacity: 0.85,
        dashArray: dash,
      })
        .bindPopup(
          `<div class="text-xs space-y-1">
            <div class="font-semibold text-white">${edge.road_name}</div>
            <div>Status: <span style="color:${color};font-weight:700">${edge.status.toUpperCase()}</span></div>
            <div>Distance: ${edge.distance_km} km</div>
            <div>Ref Water Level: ${edge.ref_water_level_m.toFixed(1)} m</div>
          </div>`
        )
        .addTo(group);
    });

    if (routeData.path_coordinates.length >= 2) {
      L.polyline(routeData.path_coordinates, {
        color: '#22d3ee',
        weight: 6,
        opacity: 0.95,
      })
        .bindPopup(
          `<div class="text-xs"><strong>Recommended Safe Route</strong><br/>${routeData.algorithm_used}<br/>Distance: ${routeData.total_distance_km} km</div>`
        )
        .addTo(group);
    }

    routeData.all_nodes.forEach((node) => {
      const isOrigin = node.id === routeData.origin.id;
      const isDest = node.id === routeData.destination.id;

      let fillColor = '#64748b';
      let radius = 5;
      if (node.type === 'shelter') {
        fillColor = '#3b82f6'; // Blue for shelters
        radius = isDest ? 10 : 8;
      } else if (node.type === 'village' || node.type === 'affected_location') {
        fillColor = RISK_COLORS[node.risk_level || 'Low'] || '#22c55e';
        radius = isOrigin ? 11 : node.type === 'village' ? 9 : 7;
      }

      L.circleMarker([node.lat, node.lng], {
        radius,
        color: isOrigin ? '#22d3ee' : '#ffffff',
        weight: isOrigin || isDest ? 3 : 1.5,
        fillColor,
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<div class="text-xs space-y-1">
            <div class="font-bold text-white">${node.name}</div>
            <div>Category: ${node.type.replace('_', ' ').toUpperCase()}</div>
            ${node.risk_level ? `<div>Risk: <strong>${node.risk_level}</strong></div>` : ''}
            ${node.location_type ? `<div>Location Type: ${node.location_type}</div>` : ''}
            ${node.capacity ? `<div>Shelter Capacity: ${node.capacity.toLocaleString()}</div>` : ''}
          </div>`
        )
        .addTo(group);
    });

    if (routeData.path_coordinates.length >= 2) {
      const bounds = L.latLngBounds(routeData.path_coordinates);
      map.fitBounds(bounds.pad(0.45), { maxZoom: 11 });
    }
  }, [routeData, internetConnected]);

  return (
    <div className="relative h-[430px] w-full overflow-hidden rounded-xl border border-slate-800 bg-[#071224]">
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap gap-2.5 rounded-lg border border-slate-700/80 bg-[#091426]/90 px-3 py-2 text-[11px] text-slate-300 backdrop-blur">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" /> Safe Route
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Critical / Flooded
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> High Risk
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-yellow-500" /> Moderate
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-green-500" /> Low Risk
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-500" /> Shelter
        </span>
      </div>
      {!internetConnected && (
        <div className="pointer-events-none absolute right-3 top-3 z-[400] rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-300">
          Offline Cartographic Mesh Layer
        </div>
      )}
    </div>
  );
};
