import React, { useMemo, useRef, useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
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

const LAT_MIN = 24.9802;
const LAT_MAX = 24.9905;
const LNG_MIN = 121.5705;
const LNG_MAX = 121.5828;

const OSM_ZOOM = 16;
const TILE_COUNT = 2 ** OSM_ZOOM;

function lngToMercX(lng: number): number {
  return (lng + 180) / 360;
}

function latToMercY(lat: number): number {
  const rad = (lat * Math.PI) / 180;
  return (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2;
}

function mercXToLng(x: number): number {
  return x * 360 - 180;
}

function mercYToLat(y: number): number {
  const n = Math.PI - 2 * Math.PI * y;
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

const MERC_X_MIN = lngToMercX(LNG_MIN);
const MERC_X_MAX = lngToMercX(LNG_MAX);
const MERC_Y_MIN = latToMercY(LAT_MAX);
const MERC_Y_MAX = latToMercY(LAT_MIN);

function clampCoordinates(coord: Coordinates): Coordinates {
  return {
    lat: Math.max(LAT_MIN, Math.min(LAT_MAX, Number(coord.lat.toFixed(6)))),
    lng: Math.max(LNG_MIN, Math.min(LNG_MAX, Number(coord.lng.toFixed(6)))),
  };
}

function coordsToPct(coord: Coordinates): { xPct: number; yPct: number } {
  const mx = lngToMercX(coord.lng);
  const my = latToMercY(coord.lat);
  const u = (mx - MERC_X_MIN) / (MERC_X_MAX - MERC_X_MIN);
  const v = (my - MERC_Y_MIN) / (MERC_Y_MAX - MERC_Y_MIN);
  return {
    xPct: Math.max(2, Math.min(98, u * 100)),
    yPct: Math.max(4, Math.min(96, v * 100)),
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

export const CampusPinPickerMap: React.FC<CampusPinPickerMapProps> = ({
  coordinates,
  onChangeCoordinates,
  visibleLandmarks,
  lang,
}) => {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const clampedCoords = useMemo(() => clampCoordinates(coordinates), [coordinates]);
  const pinPct = useMemo(() => coordsToPct(clampedCoords), [clampedCoords]);

  const osmTiles = useMemo(() => {
    const minTileX = Math.floor(MERC_X_MIN * TILE_COUNT);
    const maxTileX = Math.floor(MERC_X_MAX * TILE_COUNT);
    const minTileY = Math.floor(MERC_Y_MIN * TILE_COUNT);
    const maxTileY = Math.floor(MERC_Y_MAX * TILE_COUNT);
    const items: {
      key: string;
      url: string;
      leftPct: number;
      topPct: number;
      widthPct: number;
      heightPct: number;
    }[] = [];

    const xSpan = MERC_X_MAX - MERC_X_MIN;
    const ySpan = MERC_Y_MAX - MERC_Y_MIN;
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      for (let ty = minTileY; ty <= maxTileY; ty++) {
        const leftMerc = tx / TILE_COUNT;
        const rightMerc = (tx + 1) / TILE_COUNT;
        const topMerc = ty / TILE_COUNT;
        const bottomMerc = (ty + 1) / TILE_COUNT;
        items.push({
          key: `${tx}_${ty}`,
          url: `https://tile.openstreetmap.org/${OSM_ZOOM}/${tx}/${ty}.png`,
          leftPct: ((leftMerc - MERC_X_MIN) / xSpan) * 100,
          topPct: ((topMerc - MERC_Y_MIN) / ySpan) * 100,
          widthPct: ((rightMerc - leftMerc) / xSpan) * 100,
          heightPct: ((bottomMerc - topMerc) / ySpan) * 100,
        });
      }
    }
    return items;
  }, []);

  const updateFromClientPoint = (clientX: number, clientY: number) => {
    const rect = mapRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const u = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const mx = MERC_X_MIN + u * (MERC_X_MAX - MERC_X_MIN);
    const my = MERC_Y_MIN + v * (MERC_Y_MAX - MERC_Y_MIN);
    const nextCoords = clampCoordinates({
      lat: mercYToLat(my),
      lng: mercXToLng(mx),
    });
    const nearest = findClosestVisibleLandmark(nextCoords, visibleLandmarks);
    onChangeCoordinates(nextCoords, nearest);
  };

  const handleMapPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-landmark-btn="true"]')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handleMapPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handleMapPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
  };

  const nearestLandmarkInfo = useMemo(
    () => findClosestVisibleLandmark(clampedCoords, visibleLandmarks),
    [clampedCoords, visibleLandmarks]
  );

  return (
    <div className="space-y-2.5">
      <div
        ref={mapRef}
        onPointerDown={handleMapPointerDown}
        onPointerMove={handleMapPointerMove}
        onPointerUp={handleMapPointerUp}
        onPointerCancel={handleMapPointerUp}
        role="application"
        aria-label={lang === 'zh' ? '政治大學互動地圖選點' : 'Interactive NCCU Campus Pin Map'}
        className="relative w-full h-64 rounded-2xl overflow-hidden border border-white/75 dark:border-white/15 bg-[#EAECEF] dark:bg-[#16181D] select-none touch-none cursor-crosshair shadow-inner"
      >
        {/* Fallback Vector NCCU Terrain & Jingmei River */}
        <svg
          viewBox="0 0 400 260"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none opacity-65 dark:opacity-45"
        >
          <path
            d="M 0,48 Q 110,18 220,38 T 400,28"
            fill="none"
            stroke="currentColor"
            strokeWidth="12"
            className="text-slate-300/70 dark:text-neutral-700/70"
          />
          <path
            d="M 155,0 L 175,260 M 30,90 L 380,145 M 115,72 Q 210,130 330,220"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeDasharray="4 4"
            className="text-slate-400/70 dark:text-neutral-600/80"
          />
        </svg>

        {/* Calibrated OSM Campus Tiles (strictly pointer-events-none so drags & clicks always work) */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {osmTiles.map((tile) => (
            <img
              key={tile.key}
              src={tile.url}
              alt=""
              draggable={false}
              className="absolute max-w-none select-none opacity-90 dark:opacity-75 dark:invert dark:hue-rotate-180 dark:contrast-90"
              style={{
                left: `${tile.leftPct}%`,
                top: `${tile.topPct}%`,
                width: `${tile.widthPct}%`,
                height: `${tile.heightPct}%`,
              }}
            />
          ))}
        </div>

        {/* Clickable Campus Landmark Dots */}
        {visibleLandmarks.map((lm) => {
          const { xPct, yPct } = coordsToPct(lm.coordinates);
          const isNearest = nearestLandmarkInfo?.landmark.id === lm.id;
          return (
            <button
              key={lm.id}
              type="button"
              data-landmark-btn="true"
              onClick={(e) => {
                e.stopPropagation();
                onChangeCoordinates(
                  { ...lm.coordinates },
                  { landmark: lm, distanceMeters: 0 }
                );
              }}
              style={{ left: `${xPct}%`, top: `${yPct}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-10 group cursor-pointer"
              title={lang === 'zh' ? lm.name : lm.nameEn}
            >
              <span
                className={`block w-2.5 h-2.5 rounded-full border transition-transform group-hover:scale-125 ${
                  isNearest
                    ? 'bg-[#18191D] dark:bg-white border-white dark:border-[#18191D] scale-110 shadow-sm'
                    : 'bg-white/90 dark:bg-[#1E2025]/90 border-slate-700/80 dark:border-white/70'
                }`}
              />
              <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-1 px-1.5 py-0.5 rounded-md bg-white/90 dark:bg-[#18191D]/90 border border-white/80 dark:border-white/15 text-[9px] font-bold text-slate-800 dark:text-neutral-100 whitespace-nowrap shadow-2xs opacity-85 group-hover:opacity-100">
                {lang === 'zh' ? lm.name : lm.nameEn}
              </span>
            </button>
          );
        })}

        {/* Draggable Target Pin Marker */}
        <div
          style={{ left: `${pinPct.xPct}%`, top: `${pinPct.yPct}%` }}
          className={`absolute -translate-x-1/2 -translate-y-full z-20 pointer-events-none transition-transform duration-75 ${
            isDragging ? 'scale-115 -translate-y-[108%]' : 'scale-100'
          }`}
        >
          <div className="relative flex flex-col items-center">
            <div className="w-8 h-8 rounded-full bg-[#18191D] dark:bg-white text-white dark:text-[#121316] shadow-[0_6px_16px_rgba(0,0,0,0.35)] border-2 border-white dark:border-[#18191D] flex items-center justify-center">
              <MapPin className="w-4 h-4" />
            </div>
            <div className="w-2 h-2 rotate-45 -mt-1 bg-[#18191D] dark:bg-white border-r border-b border-white dark:border-[#18191D]" />
            <div className="w-3 h-1 rounded-full bg-black/30 blur-[1px] mt-0.5" />
          </div>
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
