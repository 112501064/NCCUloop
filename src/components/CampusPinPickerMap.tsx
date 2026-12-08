import React, { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Navigation } from 'lucide-react';
import { Language } from '../types';
import {
  calculateHaversineDistanceMeters,
  CampusLandmark,
  Coordinates,
} from '../utils/lbs';

interface CampusPinPickerMapProps {
  coordinates: Coordinates;
  onChangeCoordinates: (
    coords: Coordinates,
    nearest?: { landmark: CampusLandmark; distanceMeters: number }
  ) => void;
  visibleLandmarks: CampusLandmark[];
  lang: Language;
}

const LAT_MIN = 24.9785;
const LAT_MAX = 24.9925;
const LNG_MIN = 121.5685;
const LNG_MAX = 121.5855;

function clampCoordinates(coord: Coordinates): Coordinates {
  const safeLat = Number.isFinite(coord.lat) ? coord.lat : 24.9875;
  const safeLng = Number.isFinite(coord.lng) ? coord.lng : 121.5761;
  return {
    lat: Math.max(LAT_MIN, Math.min(LAT_MAX, Number(safeLat.toFixed(6)))),
    lng: Math.max(LNG_MIN, Math.min(LNG_MAX, Number(safeLng.toFixed(6)))),
  };
}

function findClosestVisibleLandmark(
  coord: Coordinates,
  landmarks: CampusLandmark[]
): { landmark: CampusLandmark; distanceMeters: number } | undefined {
  if (landmarks.length === 0) return undefined;
  let nearest = landmarks[0];
  let minDistance = calculateHaversineDistanceMeters(coord, nearest.coordinates);
  for (let i = 1; i < landmarks.length; i++) {
    const candidate = landmarks[i];
    const dist = calculateHaversineDistanceMeters(coord, candidate.coordinates);
    if (dist < minDistance) {
      nearest = candidate;
      minDistance = dist;
    }
  }
  return { landmark: nearest, distanceMeters: minDistance };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createDraggablePinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'nccu-leaflet-div-icon',
    iconSize: [36, 44],
    iconAnchor: [18, 42],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;cursor:grab;">
        <div style="width:32px;height:32px;border-radius:9999px;background:#18191D;color:#FFFFFF;border:2.5px solid #FFFFFF;box-shadow:0 6px 18px rgba(0,0,0,0.38);display:flex;align-items:center;justify-content:center;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path>
            <circle cx="12" cy="10" r="3"></circle>
          </svg>
        </div>
        <div style="width:8px;height:8px;background:#18191D;transform:rotate(45deg);margin-top:-5px;border-right:2px solid #FFFFFF;border-bottom:2px solid #FFFFFF;"></div>
        <div style="width:14px;height:4px;border-radius:9999px;background:rgba(0,0,0,0.28);filter:blur(1px);margin-top:2px;"></div>
      </div>
    `,
  });
}

function createLandmarkIcon(label: string, isNearest: boolean): L.DivIcon {
  const safeLabel = escapeHtml(label);
  const dotBg = isNearest ? '#18191D' : 'rgba(255,255,255,0.92)';
  const dotBorder = isNearest ? '#FFFFFF' : 'rgba(51,65,85,0.85)';
  const dotSize = isNearest ? '11px' : '9px';
  return L.divIcon({
    className: 'nccu-leaflet-div-icon',
    iconSize: [120, 32],
    iconAnchor: [60, 26],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;pointer-events:auto;cursor:pointer;">
        <span style="padding:1px 6px;border-radius:6px;background:rgba(255,255,255,0.92);color:#1E293B;border:1px solid rgba(255,255,255,0.85);font-size:9px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(15,23,42,0.14);margin-bottom:2px;">
          ${safeLabel}
        </span>
        <span style="display:block;width:${dotSize};height:${dotSize};border-radius:9999px;background:${dotBg};border:1.5px solid ${dotBorder};box-shadow:0 1px 4px rgba(0,0,0,0.22);"></span>
      </div>
    `,
  });
}

export const CampusPinPickerMap: React.FC<CampusPinPickerMapProps> = ({
  coordinates,
  onChangeCoordinates,
  visibleLandmarks,
  lang,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const landmarkLayerRef = useRef<L.LayerGroup | null>(null);
  const onChangeRef = useRef(onChangeCoordinates);
  const landmarksRef = useRef(visibleLandmarks);
  onChangeRef.current = onChangeCoordinates;
  landmarksRef.current = visibleLandmarks;

  const clampedCoords = useMemo(() => clampCoordinates(coordinates), [coordinates]);
  const nearestLandmarkInfo = useMemo(
    () => findClosestVisibleLandmark(clampedCoords, visibleLandmarks),
    [clampedCoords, visibleLandmarks]
  );

  // Mount interactive Leaflet + OpenStreetMap instance once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: [clampedCoords.lat, clampedCoords.lng],
      zoom: 16,
      minZoom: 14,
      maxZoom: 19,
      zoomControl: false,
      attributionControl: false,
    });

    L.control.zoom({ position: 'topleft' }).addTo(map);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      crossOrigin: true,
    }).addTo(map);

    const landmarkGroup = L.layerGroup().addTo(map);
    landmarkLayerRef.current = landmarkGroup;

    const mainMarker = L.marker([clampedCoords.lat, clampedCoords.lng], {
      draggable: true,
      icon: createDraggablePinIcon(),
      zIndexOffset: 500,
    }).addTo(map);

    const emitCoordinates = (lat: number, lng: number) => {
      const nextCoords = clampCoordinates({ lat, lng });
      mainMarker.setLatLng([nextCoords.lat, nextCoords.lng]);
      const nearest = findClosestVisibleLandmark(nextCoords, landmarksRef.current);
      onChangeRef.current(nextCoords, nearest);
    };

    mainMarker.on('dragend', () => {
      const pos = mainMarker.getLatLng();
      emitCoordinates(pos.lat, pos.lng);
    });

    map.on('click', (ev: L.LeafletMouseEvent) => {
      emitCoordinates(ev.latlng.lat, ev.latlng.lng);
    });

    mapInstanceRef.current = map;
    markerRef.current = mainMarker;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 90);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize();
      });
      resizeObserver.observe(container);
    }

    return () => {
      window.clearTimeout(resizeTimer);
      resizeObserver?.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
      landmarkLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external coordinate changes smoothly onto draggable marker & viewport
  useEffect(() => {
    const map = mapInstanceRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    const current = marker.getLatLng();
    const moved =
      Math.abs(current.lat - clampedCoords.lat) > 0.00001 ||
      Math.abs(current.lng - clampedCoords.lng) > 0.00001;
    if (moved) {
      marker.setLatLng([clampedCoords.lat, clampedCoords.lng]);
      map.panTo([clampedCoords.lat, clampedCoords.lng], { animate: true, duration: 0.35 });
    }
  }, [clampedCoords.lat, clampedCoords.lng]);

  // Render clickable NCCU landmark dots on the Leaflet layer
  useEffect(() => {
    const group = landmarkLayerRef.current;
    const map = mapInstanceRef.current;
    if (!group || !map) return;

    group.clearLayers();
    visibleLandmarks.forEach((lm) => {
      const isNearest = nearestLandmarkInfo?.landmark.id === lm.id;
      const lmMarker = L.marker([lm.coordinates.lat, lm.coordinates.lng], {
        icon: createLandmarkIcon(lang === 'zh' ? lm.name : lm.nameEn, isNearest),
        zIndexOffset: isNearest ? 200 : 100,
      });
      lmMarker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        markerRef.current?.setLatLng([lm.coordinates.lat, lm.coordinates.lng]);
        map.panTo([lm.coordinates.lat, lm.coordinates.lng], { animate: true, duration: 0.3 });
        onChangeRef.current({ ...lm.coordinates }, { landmark: lm, distanceMeters: 0 });
      });
      lmMarker.addTo(group);
    });
  }, [visibleLandmarks, nearestLandmarkInfo?.landmark.id, lang]);

  return (
    <div className="space-y-2.5">
      <div
        role="application"
        aria-label={lang === 'zh' ? '政治大學互動地圖選點' : 'Interactive NCCU Campus Pin Map'}
        className="relative w-full h-64 rounded-2xl overflow-hidden border border-white/75 dark:border-white/15 bg-[#EAECEF] dark:bg-[#16181D] shadow-inner"
      >
        <div ref={mapContainerRef} className="w-full h-full z-0" />
        <div className="pointer-events-none absolute top-2.5 right-2.5 z-[400] px-2.5 py-1 rounded-full bg-white/85 dark:bg-[#18191D]/85 border border-white/80 dark:border-white/15 backdrop-blur-md text-[10px] font-bold text-slate-700 dark:text-neutral-200 shadow-2xs">
          {lang === 'zh' ? '拖曳或點擊地圖設定地標' : 'Drag pin or tap map'}
        </div>
      </div>

      {/* Live Coordinates & Nearest Landmark Readout */}
      <div className="px-3 py-2 rounded-xl bg-white/75 dark:bg-white/[0.07] border border-white/80 dark:border-white/15 text-[11px] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Navigation className="w-3.5 h-3.5 text-slate-700 dark:text-neutral-200 shrink-0" />
          <span className="font-bold text-slate-900 dark:text-neutral-50 truncate">
            {nearestLandmarkInfo
              ? lang === 'zh'
                ? nearestLandmarkInfo.distanceMeters <= 90
                  ? nearestLandmarkInfo.landmark.name
                  : `${nearestLandmarkInfo.landmark.name}周邊 (${nearestLandmarkInfo.distanceMeters}m)`
                : nearestLandmarkInfo.distanceMeters <= 90
                  ? nearestLandmarkInfo.landmark.nameEn
                  : `Near ${nearestLandmarkInfo.landmark.nameEn} (${nearestLandmarkInfo.distanceMeters}m)`
              : lang === 'zh'
                ? '政大校園'
                : 'NCCU Campus'}
          </span>
        </div>
        <span className="font-mono text-[10px] text-slate-600 dark:text-neutral-300 shrink-0 tabular-nums">
          {clampedCoords.lat.toFixed(4)}, {clampedCoords.lng.toFixed(4)}
        </span>
      </div>
    </div>
  );
};
