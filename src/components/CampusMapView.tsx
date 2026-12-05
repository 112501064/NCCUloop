import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CampusZone, Language, PostItem, UserProfile } from '../types';
import {
  calculateHaversineDistanceMeters,
  Coordinates,
  findNearestLandmark,
  formatDistance,
} from '../utils/lbs';
import { getCategoryLabel } from '../utils/categories';
import {
  useAutoTranslateLocation,
  useAutoTranslateText,
} from '../hooks/useAutoTranslate';
import { I18N } from '../data/i18n';
import { ArrowRight, Loader2, MapPin, X } from 'lucide-react';
import { motion, AnimatePresence, type PanInfo } from 'motion/react';
import { LIQUID_GLASS_CARD, SPRING_PHYSICS, TACTILE_SPRING } from '../utils/glass';

export type MapZoneFilter = 'all' | 'downhill' | 'uphill_dorms' | 'zhinan';

interface CampusMapViewProps {
  posts: PostItem[];
  currentUser: UserProfile;
  onSelectPost: (post: PostItem) => void;
  onUpdateLocation: (
    coords: Coordinates,
    areaLabel: string,
    zone: CampusZone,
    silent?: boolean
  ) => void;
  lang: Language;
}

const NCCU_CENTER: Coordinates = { lat: 24.9875, lng: 121.576 };

const DOWNHILL_KEYWORDS = [
  '總圖',
  '中正圖書',
  '商院',
  '商學院',
  '商館',
  '達賢',
  '麥側',
  '校門口',
  '山下',
  '行政',
  '綜院',
  '綜合院館',
  '季陶',
  '果夫',
  '百年',
  '藝文',
  '水岸',
];

const UPHILL_DORM_KEYWORDS = ['自強', '莊敬', '山上', '宿舍', '女宿', '男宿', '舍區'];

const ZHINAN_KEYWORDS = [
  '指南',
  '政大一街',
  '政大二街',
  '麥側',
  '商圈',
  '木柵',
  '道南',
  '校門口',
  '康是美',
  '全家',
  '7-11',
];

function matchesMapZone(post: PostItem, zoneFilter: MapZoneFilter): boolean {
  if (zoneFilter === 'all') return true;
  const locText = `${post.locationName} ${post.locationNameEn || ''}`.toLowerCase();
  if (zoneFilter === 'downhill') {
    return (
      post.locationZone === 'downhill' ||
      DOWNHILL_KEYWORDS.some((kw) => locText.includes(kw.toLowerCase()))
    );
  }
  if (zoneFilter === 'uphill_dorms') {
    return (
      post.locationZone === 'dorms' ||
      post.locationZone === 'uphill' ||
      UPHILL_DORM_KEYWORDS.some((kw) => locText.includes(kw.toLowerCase()))
    );
  }
  if (zoneFilter === 'zhinan') {
    return (
      post.locationZone === 'off_campus' ||
      ZHINAN_KEYWORDS.some((kw) => locText.includes(kw.toLowerCase()))
    );
  }
  return true;
}

const MapPreviewCard: React.FC<{
  post: PostItem;
  userCoords: Coordinates;
  onSelectPost: (post: PostItem) => void;
  onClose: () => void;
  lang: Language;
}> = ({ post, userCoords, onSelectPost, onClose, lang }) => {
  const t = I18N[lang];
  const displayTitle = useAutoTranslateText(post.title, lang, post.titleEn);
  const displayLocation = useAutoTranslateLocation(
    post.locationName,
    lang,
    post.locationNameEn
  );
  const distanceMeters = calculateHaversineDistanceMeters(
    userCoords,
    post.locationCoordinates
  );
  const isEmergency = post.category === 'emergency';

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 55 || info.velocity.y > 280) {
      onClose();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 28, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 24, scale: 0.96 }}
      transition={SPRING_PHYSICS}
      drag="y"
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0.16, bottom: 0.65 }}
      onDragEnd={handleDragEnd}
      className={`absolute inset-x-3 bottom-3 z-[450] rounded-3xl p-3.5 pt-2.5 overflow-hidden cursor-grab active:cursor-grabbing ${LIQUID_GLASS_CARD}`}
    >
      <div className="w-9 h-1 rounded-full bg-slate-300/90 dark:bg-white/25 mx-auto mb-2.5" />

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 flex-wrap">
            <span
              className={`font-semibold ${
                isEmergency ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-slate-100'
              }`}
            >
              {getCategoryLabel(post.category, lang)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[140px]">{displayLocation}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {lang === 'zh'
                ? `距您 ${formatDistance(distanceMeters)}`
                : `${formatDistance(distanceMeters)} away`}
            </span>
          </div>

          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-50 line-clamp-1 leading-snug">
            {displayTitle}
          </h4>
        </div>

        <button
          type="button"
          aria-label={lang === 'zh' ? '關閉預覽' : 'Close preview'}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          className="w-8 h-8 -mt-1 -mr-1 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-900/5 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 cursor-pointer shrink-0 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-2.5 pt-2.5 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between gap-3">
        <div className="font-mono font-bold text-sm text-slate-900 dark:text-slate-50 tabular-nums">
          {post.rewardAmount === 0 ? (
            <span className="text-emerald-700 dark:text-emerald-400">{t.free}</span>
          ) : (
            <span>NT$ {post.rewardAmount}</span>
          )}
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          transition={TACTILE_SPRING}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onSelectPost(post)}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
            isEmergency
              ? 'bg-rose-600 hover:bg-rose-700'
              : 'bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500'
          }`}
        >
          <span>{lang === 'zh' ? '查看詳情' : 'View Details'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </motion.button>
      </div>
    </motion.div>
  );
};

export const CampusMapView: React.FC<CampusMapViewProps> = ({
  posts,
  currentUser,
  onSelectPost,
  onUpdateLocation,
  lang,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const onUpdateLocationRef = useRef(onUpdateLocation);
  onUpdateLocationRef.current = onUpdateLocation;

  const [zoneFilter, setZoneFilter] = useState<MapZoneFilter>('all');
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [userGpsCoords, setUserGpsCoords] = useState<Coordinates | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'granted' | 'denied'>(
    'idle'
  );
  const [gpsDenyReason, setGpsDenyReason] = useState<'none' | 'permission_denied' | 'unavailable'>(
    'none'
  );

  const visiblePosts = useMemo(
    () => posts.filter((p) => matchesMapZone(p, zoneFilter)),
    [posts, zoneFilter]
  );

  const selectedPost = useMemo(
    () => visiblePosts.find((p) => p.id === selectedPostId) || null,
    [visiblePosts, selectedPostId]
  );

  const requestGpsLocation = (silent: boolean) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsDenyReason('unavailable');
      setGpsStatus('denied');
      return;
    }
    setGpsDenyReason('none');
    setGpsStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: Coordinates = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserGpsCoords(coords);
        setGpsDenyReason('none');
        setGpsStatus('granted');
        const nearest = findNearestLandmark(coords);
        onUpdateLocationRef.current(
          coords,
          lang === 'zh' ? nearest.landmark.name : nearest.landmark.nameEn,
          nearest.landmark.zone,
          silent
        );
        if (!silent && mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([coords.lat, coords.lng], 17, {
            duration: 0.6,
          });
        }
      },
      (err) => {
        const isPermissionDenied =
          err?.code === 1 || (typeof err?.PERMISSION_DENIED === 'number' && err.code === err.PERMISSION_DENIED);
        setGpsDenyReason(isPermissionDenied ? 'permission_denied' : 'unavailable');
        setGpsStatus('denied');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Initialize Leaflet Map with CartoDB Positron / Dark Matter tiles matching theme
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const getTileUrl = () =>
      document.documentElement.classList.contains('dark')
        ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
        : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';

    const map = L.map(mapContainerRef.current, {
      center: [NCCU_CENTER.lat, NCCU_CENTER.lng],
      zoom: 16,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: 'topleft' }).addTo(map);

    const tileLayer = L.tileLayer(getTileUrl(), {
      subdomains: 'abcd',
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap &copy; CARTO',
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);

    map.on('click', () => {
      setSelectedPostId(null);
    });

    mapInstanceRef.current = map;
    tileLayerRef.current = tileLayer;
    markersLayerRef.current = markersLayer;

    // Watch .dark class mutations to swap basemap tiles dynamically
    const observer = new MutationObserver(() => {
      tileLayerRef.current?.setUrl(getTileUrl());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    // Auto-request browser geolocation on entering Locations tab
    requestGpsLocation(true);

    return () => {
      observer.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      userMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update pulsing blue GPS marker whenever userGpsCoords updates
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !userGpsCoords) return;

    const pulseIcon = L.divIcon({
      className: 'nccu-user-gps-marker',
      html: `<div class="nccu-user-gps-core"><span class="nccu-user-gps-ring"></span></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([userGpsCoords.lat, userGpsCoords.lng]);
    } else {
      userMarkerRef.current = L.marker([userGpsCoords.lat, userGpsCoords.lng], {
        icon: pulseIcon,
        zIndexOffset: 900,
        interactive: false,
      }).addTo(map);
    }
  }, [userGpsCoords]);

  // Render task pins (with deterministic spiral spread when multiple tasks share a landmark)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const coordBuckets = new Map<string, PostItem[]>();
    visiblePosts.forEach((post) => {
      const lat = post.locationCoordinates?.lat ?? NCCU_CENTER.lat;
      const lng = post.locationCoordinates?.lng ?? NCCU_CENTER.lng;
      const key = `${lat.toFixed(4)}_${lng.toFixed(4)}`;
      const bucket = coordBuckets.get(key) || [];
      bucket.push(post);
      coordBuckets.set(key, bucket);
    });

    coordBuckets.forEach((bucket) => {
      bucket.forEach((post, idx) => {
        const baseLat = post.locationCoordinates?.lat ?? NCCU_CENTER.lat;
        const baseLng = post.locationCoordinates?.lng ?? NCCU_CENTER.lng;

        let pinLat = baseLat;
        let pinLng = baseLng;
        if (bucket.length > 1) {
          const angle = (idx / bucket.length) * Math.PI * 2;
          const radius = 0.00014;
          pinLat = baseLat + Math.sin(angle) * radius;
          pinLng = baseLng + Math.cos(angle) * radius;
        }

        const isEmergency = post.category === 'emergency';
        const isSelected = post.id === selectedPostId;
        const toneClass = isEmergency ? 'is-emergency' : 'is-normal';
        const pinIcon = L.divIcon({
          className: 'nccu-task-marker-wrapper',
          html: `${
            isSelected ? `<span class="nccu-task-pin-halo ${toneClass}"></span>` : ''
          }<div class="nccu-task-pin ${toneClass} ${
            isSelected ? 'is-selected' : ''
          }"><span class="nccu-task-pin-dot"></span></div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 26],
        });

        const marker = L.marker([pinLat, pinLng], {
          icon: pinIcon,
          zIndexOffset: isSelected ? 700 : isEmergency ? 500 : 300,
        });

        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSelectedPostId(post.id);
          map.panTo([pinLat, pinLng], { animate: true });
        });

        marker.addTo(layer);
      });
    });
  }, [visiblePosts, selectedPostId]);

  const handleSelectZone = (zone: MapZoneFilter) => {
    setZoneFilter(zone);
    setSelectedPostId(null);
    const map = mapInstanceRef.current;
    if (!map) return;
    if (zone === 'all') {
      map.flyTo([NCCU_CENTER.lat, NCCU_CENTER.lng], 16, { duration: 0.5 });
    } else if (zone === 'downhill') {
      map.flyTo([24.9866, 121.5758], 16.5, { duration: 0.5 });
    } else if (zone === 'uphill_dorms') {
      map.flyTo([24.9818, 121.5805], 16.5, { duration: 0.5 });
    } else if (zone === 'zhinan') {
      map.flyTo([24.9881, 121.5772], 17, { duration: 0.5 });
    }
  };

  const handleRecenterToUser = () => {
    // Trigger geolocation synchronously within the click handler so iOS Safari displays the OS permission prompt
    requestGpsLocation(false);
    if (userGpsCoords && mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([userGpsCoords.lat, userGpsCoords.lng], 17, {
        duration: 0.6,
      });
    }
  };

  const zoneOptions: { id: MapZoneFilter; label: string }[] = [
    { id: 'all', label: lang === 'zh' ? '校區全景' : 'Full Campus' },
    { id: 'downhill', label: lang === 'zh' ? '山下校區' : 'Downhill' },
    { id: 'uphill_dorms', label: lang === 'zh' ? '山上宿舍區' : 'Uphill & Dorms' },
    { id: 'zhinan', label: lang === 'zh' ? '指南路商圈' : 'Zhinan Rd.' },
  ];

  const activeReferenceCoords = userGpsCoords || currentUser.currentCoordinates;

  return (
    <div className="space-y-3 pb-24">
      {/* Quick Zone Focus Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
          {zoneOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleSelectZone(opt.id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-full text-xs whitespace-nowrap shrink-0 font-semibold border transition-colors cursor-pointer ${
                zoneFilter === opt.id
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-emerald-600 dark:border-emerald-500'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 tabular-nums hidden sm:inline">
          {visiblePosts.length} {lang === 'zh' ? '件進行中' : 'pins'}
        </span>
      </div>

      {/* Friendly Liquid Glass Location Guidance Banner when Denied / Unavailable */}
      {gpsStatus === 'denied' && (
        <div
          role="status"
          className={`relative rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-slate-700 dark:text-slate-200 overflow-hidden ${LIQUID_GLASS_CARD}`}
        >
          <p className="leading-relaxed">
            {gpsDenyReason === 'unavailable'
              ? lang === 'zh'
                ? '📍 暫時無法取得 GPS 定位訊號，目前為您顯示政大校區中心地圖。'
                : '📍 Unable to read GPS signal right now; showing NCCU campus center.'
              : lang === 'zh'
                ? '📍 尚未開啟定位權限，請至手機『設定 > 隱私權 > 定位服務』或瀏覽器網址列左側開啟位置權限，目前為您顯示政大校區中心地圖。'
                : '📍 Location permission is off. Please enable Location Services in device Settings or browser permissions; showing NCCU campus center.'}
          </p>
          <button
            type="button"
            onClick={() => requestGpsLocation(false)}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-900/90 dark:bg-white/15 text-white text-[11px] font-bold shrink-0 cursor-pointer hover:bg-slate-800 dark:hover:bg-white/25 transition-colors"
          >
            {lang === 'zh' ? '重新定位' : 'Retry'}
          </button>
        </div>
      )}

      {/* Interactive CartoDB Campus Map */}
      <div className="relative w-full h-[calc(100dvh-215px)] min-h-[420px] max-h-[680px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shadow-2xs">
        <div ref={mapContainerRef} className="w-full h-full z-10" />

        {/* Subtle Top-Right Pin Count & Legend Indicator */}
        <div
          className={`absolute top-3 right-3 z-[420] rounded-2xl px-3 py-1.5 flex items-center gap-2.5 text-[11px] text-slate-800 dark:text-slate-100 pointer-events-none overflow-hidden ${LIQUID_GLASS_CARD}`}
        >
          <span className="inline-flex items-center gap-1 font-medium">
            <MapPin className="w-3 h-3 text-slate-800 dark:text-slate-200" />
            <span className="font-mono font-bold tabular-nums">{visiblePosts.length}</span>
            <span>{lang === 'zh' ? '個任務點' : 'tasks'}</span>
          </span>
          <span className="text-slate-300 dark:text-slate-600">|</span>
          <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-semibold">
            <span className="w-2 h-2 rounded-full bg-rose-600 dark:bg-rose-400" />
            <span>{lang === 'zh' ? '急件' : 'SOS'}</span>
          </span>
        </div>

        {/* Bottom-Right Floating Liquid Glass "Locate Me" Button */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          transition={TACTILE_SPRING}
          onClick={handleRecenterToUser}
          aria-label={lang === 'zh' ? '定位我的位置' : 'Locate my position'}
          className={`absolute right-3 z-[440] min-h-[44px] px-4 py-2 rounded-2xl text-slate-900 dark:text-slate-50 flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-[bottom] duration-200 overflow-hidden ${LIQUID_GLASS_CARD} ${
            selectedPost ? 'bottom-[146px]' : 'bottom-4'
          }`}
        >
          {gpsStatus === 'locating' ? (
            <>
              <Loader2 className="w-4 h-4 text-sky-600 dark:text-sky-400 animate-spin" />
              <span className="whitespace-nowrap">
                {lang === 'zh' ? '定位中...' : 'Locating...'}
              </span>
            </>
          ) : (
            <span className="whitespace-nowrap">
              {lang === 'zh' ? '🎯 定位我的位置' : '🎯 Locate Me'}
            </span>
          )}
        </motion.button>

        {/* Bottom Draggable Liquid Glass Preview Sheet on Pin Tap */}
        <AnimatePresence>
          {selectedPost && (
            <MapPreviewCard
              key={selectedPost.id}
              post={selectedPost}
              userCoords={activeReferenceCoords}
              onSelectPost={onSelectPost}
              onClose={() => setSelectedPostId(null)}
              lang={lang}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
