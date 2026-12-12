import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CampusZone, Language, PostItem, SexRestriction, UserProfile } from '../types';
import {
  calculateHaversineDistanceMeters,
  Coordinates,
  findNearestLandmark,
  formatDistance,
  isFemaleDormLocationName,
  isMaleDormLocationName,
  NCCU_CAMPUS_CENTER,
} from '../utils/lbs';
import {
  EIGHT_TASK_CATEGORIES,
  getCategoryLabel,
  getCategoryMeta,
  normalizeToPrimaryCategory,
  PrimaryTaskCategory,
} from '../utils/categories';
import { formatRemainingMinutes, getLiveRemainingMinutes } from '../utils/formatters';
import {
  useAutoTranslateLocation,
  useAutoTranslateText,
} from '../hooks/useAutoTranslate';
import { I18N } from '../data/i18n';
import { ArrowRight, Clock, Globe, Loader2, MapPin, Navigation, Users, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  FOLDER_TAB_ACTIVE,
  FOLDER_TAB_INACTIVE,
  FOLDER_TAB_RAIL,
  GLASS_SEGMENTED_BAR,
  GLASS_SEGMENTED_PILL_ACTIVE,
  HIGH_CONTRAST_BUTTON,
  LIQUID_GLASS_CARD,
  SPRING_PHYSICS,
  TACTILE_SPRING,
} from '../utils/glass';
import { triggerHaptic } from '../utils/haptics';

export type MapZoneFilter = 'all' | 'downhill' | 'uphill_dorms' | 'zhinan';

interface CampusMapViewProps {
  posts: PostItem[];
  currentUser: UserProfile;
  nowMs?: number;
  underReviewTaskIds?: Set<string>;
  blockedPeerUids?: Set<string>;
  onSelectPost: (post: PostItem) => void;
  onUpdateLocation: (
    coords: Coordinates,
    areaLabel: string,
    zone: CampusZone,
    silent?: boolean
  ) => void;
  lang: Language;
}

const NCCU_CENTER: Coordinates = NCCU_CAMPUS_CENTER;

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
  '綜合大樓',
  '綜合院館',
  '季陶',
  '果夫',
  '百年',
  '藝文',
  '水岸',
];

const UPHILL_DORM_KEYWORDS = ['自強', '莊敬', '山上', '宿舍', '社科', '舍區'];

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

function createTaskMarkerIcon(
  price: number,
  category: PostItem['category'],
  isFocused: boolean
): L.DivIcon {
  const meta = getCategoryMeta(category);
  const isEmergency = category === 'emergency';
  const useSolid = isEmergency || isFocused;
  const bg = useSolid ? meta.pinBg : 'rgba(255,255,255,0.96)';
  const fg = useSolid ? meta.pinText : '#18191D';
  const border = isFocused
    ? '2.5px solid #FFFFFF'
    : `1.5px solid ${meta.macaronDotColor}`;
  const scale = isFocused ? 'transform:scale(1.12);' : '';
  const text = price === 0 ? 'FREE' : `$${price}`;
  const dotHtml = useSolid
    ? ''
    : `<span style="width:6px;height:6px;border-radius:9999px;background:${meta.macaronDotColor};display:inline-block;margin-right:4px;"></span>`;
  return L.divIcon({
    className: 'nccu-leaflet-div-icon',
    iconSize: [64, 28],
    iconAnchor: [32, 26],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;${scale}">
        <span style="display:inline-flex;align-items:center;padding:2px 7px;border-radius:9999px;background:${bg};color:${fg};border:${border};font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(15,23,42,0.22);">
          ${dotHtml}${text}
        </span>
        <span style="width:6px;height:6px;background:${bg};transform:rotate(45deg);margin-top:-3px;"></span>
      </div>
    `,
  });
}

function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: 'nccu-leaflet-div-icon',
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    html: `
      <div style="width:20px;height:20px;border-radius:9999px;background:rgba(24,25,29,0.18);display:flex;align-items:center;justify-content:center;">
        <div style="width:11px;height:11px;border-radius:9999px;background:#18191D;border:2px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>
      </div>
    `,
  });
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
  const isOnlineTask = post.category === 'online_survey' || Boolean(post.isOnline);
  const categoryMeta = getCategoryMeta(post.category);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 16, scale: 0.96 }}
      transition={SPRING_PHYSICS}
      className={`absolute inset-x-3 bottom-3 z-[450] rounded-2xl p-3 overflow-hidden ${LIQUID_GLASS_CARD}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 flex-wrap">
            <span
              className={`px-2 py-0.5 rounded-lg font-bold font-mono inline-flex items-center gap-1.5 ${categoryMeta.badgeClass}`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: categoryMeta.macaronDotColor }}
                aria-hidden="true"
              />
              <span>{getCategoryLabel(post.category, lang)}</span>
            </span>
            <span aria-hidden="true">·</span>
            {isOnlineTask ? (
              <span className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-neutral-100">
                <Globe className="w-3 h-3" />
                <span>{lang === 'zh' ? '線上進行' : 'Online'}</span>
              </span>
            ) : (
              <>
                <span className="truncate max-w-[140px]">{displayLocation}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-semibold text-slate-800 dark:text-neutral-100 tabular-nums">
                  {lang === 'zh'
                    ? `距您 ${formatDistance(distanceMeters)}`
                    : `${formatDistance(distanceMeters)} away`}
                </span>
              </>
            )}
          </div>

          <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-50 line-clamp-1 leading-snug">
            {displayTitle}
          </h4>
        </div>

        <button
          type="button"
          aria-label={lang === 'zh' ? '關閉聚焦預覽' : 'Close focused preview'}
          onClick={onClose}
          className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-900/5 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 cursor-pointer shrink-0 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between gap-3">
        <div className="font-mono font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-50 tabular-nums">
          {post.rewardAmount === 0 ? (
            <span className="text-slate-800 dark:text-neutral-100">{t.free}</span>
          ) : (
            <span>NT$ {post.rewardAmount}</span>
          )}
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          transition={TACTILE_SPRING}
          onClick={() => onSelectPost(post)}
          className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all shrink-0 ${
            isEmergency
              ? 'bg-rose-600 hover:bg-rose-700 text-white'
              : HIGH_CONTRAST_BUTTON
          }`}
        >
          <span>{lang === 'zh' ? '查看詳情' : 'View Details'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </motion.button>
      </div>
    </motion.div>
  );
};

const DistanceSortedTaskCard: React.FC<{
  post: PostItem;
  distanceMeters: number;
  nowMs: number;
  isFocused: boolean;
  isPausedByReview: boolean;
  onFocusOnMap: () => void;
  onOpenDetail: () => void;
  lang: Language;
}> = ({
  post,
  distanceMeters,
  nowMs,
  isFocused,
  isPausedByReview,
  onFocusOnMap,
  onOpenDetail,
  lang,
}) => {
  const t = I18N[lang];
  const displayTitle = useAutoTranslateText(post.title, lang, post.titleEn);
  const displayLocation = useAutoTranslateLocation(
    post.locationName,
    lang,
    post.locationNameEn
  );
  const isEmergency = post.category === 'emergency';
  const isOnlineTask = post.category === 'online_survey' || Boolean(post.isOnline);
  const categoryMeta = getCategoryMeta(post.category);
  const liveMins = getLiveRemainingMinutes(post, nowMs);
  const displayTime = isPausedByReview
    ? lang === 'zh'
      ? '暫停開放'
      : 'Paused'
    : liveMins !== undefined
      ? formatRemainingMinutes(liveMins, lang)
      : post.timeRemainingText || post.expiresAt;
  const remainingSpots = post.remainingQuota ?? post.totalQuota ?? 1;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onFocusOnMap}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onFocusOnMap();
        }
      }}
      className={`relative overflow-hidden rounded-2xl p-3.5 transition-all cursor-pointer space-y-2.5 active:scale-[0.99] ${LIQUID_GLASS_CARD} ${
        isFocused
          ? 'border-slate-900/50 dark:border-white/50 ring-2 ring-black/10 dark:ring-white/15'
          : isEmergency
            ? 'ring-1 ring-rose-300/60 dark:ring-rose-500/30'
            : 'hover:border-slate-900/20 dark:hover:border-white/30'
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
            <span
              className={`px-2 py-0.5 rounded-lg font-bold font-mono inline-flex items-center gap-1.5 ${categoryMeta.badgeClass}`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: categoryMeta.macaronDotColor }}
                aria-hidden="true"
              />
              <span>{getCategoryLabel(post.category, lang)}</span>
            </span>

            {isOnlineTask ? (
              <span className="inline-flex items-center gap-1 font-mono font-bold px-2 py-0.5 rounded-lg bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/12 text-slate-800 dark:text-neutral-100">
                <Globe className="w-2.5 h-2.5" />
                <span>{lang === 'zh' ? '線上進行' : 'Online'}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-mono font-bold px-2 py-0.5 rounded-lg tabular-nums bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/12 text-slate-800 dark:text-neutral-100">
                <Navigation className="w-2.5 h-2.5" />
                <span>{formatDistance(distanceMeters)}</span>
              </span>
            )}

            {isFocused && (
              <span className="text-[10px] font-bold text-slate-700 dark:text-neutral-200">
                {lang === 'zh' ? '已聚焦地圖' : 'Focused'}
              </span>
            )}
          </div>

          <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50 line-clamp-1 leading-snug">
            {displayTitle}
          </h3>
        </div>

        <div className="shrink-0 text-right">
          {post.rewardAmount === 0 ? (
            <span className="font-bold px-2 py-0.5 rounded-lg text-[11px] whitespace-nowrap bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/12 text-slate-800 dark:text-neutral-100">
              {t.free}
            </span>
          ) : (
            <span className="font-mono font-extrabold text-slate-900 dark:text-neutral-50 text-xs sm:text-sm tabular-nums whitespace-nowrap">
              NT$ {post.rewardAmount}
            </span>
          )}
        </div>
      </div>

      <div className="pt-2 border-t border-black/5 dark:border-white/10 flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2 text-slate-600 dark:text-neutral-300 font-mono min-w-0 flex-wrap">
          <span className="inline-flex items-center gap-1 min-w-0">
            {isOnlineTask ? (
              <>
                <Globe className="w-3 h-3 text-slate-500 dark:text-neutral-400 shrink-0" />
                <span>{lang === 'zh' ? '線上進行' : 'Online'}</span>
              </>
            ) : (
              <>
                <MapPin className="w-3 h-3 text-slate-500 dark:text-neutral-400 shrink-0" />
                <span className="truncate max-w-[120px]">{displayLocation}</span>
              </>
            )}
          </span>
          <span className="text-slate-300 dark:text-neutral-600">·</span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="w-3 h-3 text-slate-400 shrink-0" />
            <span>{displayTime}</span>
          </span>
          <span className="text-slate-300 dark:text-neutral-600">·</span>
          <span className="inline-flex items-center gap-1 tabular-nums font-semibold">
            <Users className="w-3 h-3 text-slate-400 shrink-0" />
            <span>
              {remainingSpots > 0
                ? remainingSpots
                : lang === 'zh'
                  ? '額滿'
                  : 'Full'}
            </span>
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenDetail();
          }}
          className="px-2.5 py-1 rounded-lg bg-white/60 hover:bg-white/85 dark:bg-white/[0.08] dark:hover:bg-white/[0.16] text-slate-700 dark:text-neutral-100 border border-white/75 dark:border-white/12 font-bold text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <span>{lang === 'zh' ? '詳情' : 'Details'}</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};

export const CampusMapView: React.FC<CampusMapViewProps> = ({
  posts,
  currentUser,
  nowMs = Date.now(),
  underReviewTaskIds,
  blockedPeerUids,
  onSelectPost,
  onUpdateLocation,
  lang,
}) => {
  const mapWrapperRef = useRef<HTMLDivElement | null>(null);
  const leafletContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const taskLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const onUpdateLocationRef = useRef(onUpdateLocation);
  onUpdateLocationRef.current = onUpdateLocation;

  const [zoneFilter, setZoneFilter] = useState<MapZoneFilter>('all');
  const [mapCategoryFilter, setMapCategoryFilter] = useState<'all' | PrimaryTaskCategory>('all');
  const [focusedPostId, setFocusedPostId] = useState<string | null>(null);
  const [userGpsCoords, setUserGpsCoords] = useState<Coordinates | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'granted' | 'denied'>(
    'idle'
  );
  const [gpsDenyReason, setGpsDenyReason] = useState<'none' | 'permission_denied' | 'unavailable'>(
    'none'
  );
  const [mapFocus, setMapFocus] = useState<{
    coords: Coordinates;
    zoom: number;
    labelZh: string;
    labelEn: string;
  }>({
    coords: NCCU_CENTER,
    zoom: 17,
    labelZh: '國立政治大學',
    labelEn: 'NCCU Campus',
  });

  const visiblePosts = useMemo(
    () =>
      posts.filter((p) => {
        if (p.status === 'draft') return false;
        if (p.creatorId !== currentUser.id && blockedPeerUids?.has(p.creatorId)) return false;
        const effSex: SexRestriction =
          p.sexRestriction ??
          (p.isFemaleDormOnly || isFemaleDormLocationName(p.locationName)
            ? 'female'
            : isMaleDormLocationName(p.locationName)
              ? 'male'
              : 'none');
        if (p.creatorId !== currentUser.id) {
          if (effSex === 'female' && currentUser.biologicalSex !== 'female') return false;
          if (effSex === 'male' && currentUser.biologicalSex !== 'male') return false;
        }
        if (!matchesMapZone(p, zoneFilter)) return false;
        if (
          mapCategoryFilter !== 'all' &&
          normalizeToPrimaryCategory(p.category) !== mapCategoryFilter
        ) {
          return false;
        }
        return true;
      }),
    [posts, currentUser.id, currentUser.biologicalSex, blockedPeerUids, zoneFilter, mapCategoryFilter]
  );

  const activeReferenceCoords = userGpsCoords || currentUser.currentCoordinates;

  const sortedPosts = useMemo(() => {
    return visiblePosts
      .map((post) => ({
        post,
        distanceMeters: calculateHaversineDistanceMeters(
          activeReferenceCoords,
          post.locationCoordinates
        ),
      }))
      .sort((a, b) => a.distanceMeters - b.distanceMeters);
  }, [visiblePosts, activeReferenceCoords]);

  const focusedPost = useMemo(
    () => sortedPosts.find((item) => item.post.id === focusedPostId)?.post || null,
    [sortedPosts, focusedPostId]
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
        if (!silent) {
          setFocusedPostId(null);
          setMapFocus({
            coords,
            zoom: 17,
            labelZh: `我的位置（近 ${nearest.landmark.name}）`,
            labelEn: `My Location (near ${nearest.landmark.nameEn})`,
          });
        }
      },
      (err) => {
        const isPermissionDenied =
          err?.code === 1 ||
          (typeof err?.PERMISSION_DENIED === 'number' && err.code === err.PERMISSION_DENIED);
        setGpsDenyReason(isPermissionDenied ? 'permission_denied' : 'unavailable');
        setGpsStatus('denied');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  useEffect(() => {
    // Attempt silent geolocation on entering Locations tab
    requestGpsLocation(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectZone = (zone: MapZoneFilter) => {
    setZoneFilter(zone);
    setFocusedPostId(null);
    if (zone === 'all') {
      setMapFocus({
        coords: NCCU_CENTER,
        zoom: 17,
        labelZh: '國立政治大學',
        labelEn: 'NCCU Campus',
      });
    } else if (zone === 'downhill') {
      setMapFocus({
        coords: { lat: 24.9866, lng: 121.5768 },
        zoom: 17,
        labelZh: '山下校區',
        labelEn: 'Downhill Campus',
      });
    } else if (zone === 'uphill_dorms') {
      setMapFocus({
        coords: { lat: 24.9818, lng: 121.5742 },
        zoom: 17,
        labelZh: '山上舍區',
        labelEn: 'Uphill Dorms',
      });
    } else if (zone === 'zhinan') {
      setMapFocus({
        coords: { lat: 24.9879, lng: 121.5752 },
        zoom: 17,
        labelZh: '指南路商圈',
        labelEn: 'Zhinan Rd.',
      });
    }
  };

  const handleFocusTaskOnMap = (post: PostItem) => {
    if (post.category === 'online_survey' || post.isOnline) {
      onSelectPost(post);
      return;
    }
    const coords = post.locationCoordinates || NCCU_CENTER;
    setFocusedPostId(post.id);
    setMapFocus({
      coords,
      zoom: 17,
      labelZh: post.locationName,
      labelEn: post.locationNameEn || post.locationName,
    });
    mapWrapperRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleRecenterToUser = () => {
    // Trigger geolocation synchronously within the click handler so iOS Safari displays the OS permission prompt
    requestGpsLocation(false);
    if (userGpsCoords) {
      const nearest = findNearestLandmark(userGpsCoords);
      setFocusedPostId(null);
      setMapFocus({
        coords: userGpsCoords,
        zoom: 17,
        labelZh: `我的位置（近 ${nearest.landmark.name}）`,
        labelEn: `My Location (near ${nearest.landmark.nameEn})`,
      });
    }
  };

  const activeCoords = focusedPost?.locationCoordinates || mapFocus.coords;
  const activeZoom = focusedPost ? 17 : mapFocus.zoom;

  // Initialize Leaflet + OpenStreetMap Campus Map once
  useEffect(() => {
    const container = leafletContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: [NCCU_CENTER.lat, NCCU_CENTER.lng],
      zoom: 16,
      minZoom: 13,
      maxZoom: 19,
      zoomControl: false,
      attributionControl: false,
    });

    L.control.zoom({ position: 'topleft' }).addTo(map);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      crossOrigin: true,
    }).addTo(map);

    const taskGroup = L.layerGroup().addTo(map);
    const userGroup = L.layerGroup().addTo(map);
    taskLayerRef.current = taskGroup;
    userLayerRef.current = userGroup;
    mapInstanceRef.current = map;

    const timer = window.setTimeout(() => map.invalidateSize(), 100);
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => map.invalidateSize());
      resizeObserver.observe(container);
    }

    return () => {
      window.clearTimeout(timer);
      resizeObserver?.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      taskLayerRef.current = null;
      userLayerRef.current = null;
    };
  }, []);

  // Pan & zoom map smoothly when zone or focused task changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (Number.isFinite(activeCoords.lat) && Number.isFinite(activeCoords.lng)) {
      map.setView([activeCoords.lat, activeCoords.lng], activeZoom, { animate: true });
    }
  }, [activeCoords.lat, activeCoords.lng, activeZoom]);

  // Render live clickable task pins on Leaflet map
  useEffect(() => {
    const group = taskLayerRef.current;
    if (!group) return;
    group.clearLayers();

    sortedPosts.forEach(({ post }) => {
      if (post.category === 'online_survey' || post.isOnline) return;
      const coords = post.locationCoordinates;
      if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) return;

      const isEmergency = post.category === 'emergency';
      const isFocused = post.id === focusedPostId;
      const marker = L.marker([coords.lat, coords.lng], {
        icon: createTaskMarkerIcon(post.rewardAmount, post.category, isFocused),
        zIndexOffset: isFocused ? 500 : isEmergency ? 300 : 100,
      });

      marker.on('click', () => {
        setFocusedPostId(post.id);
        setMapFocus({
          coords,
          zoom: 17,
          labelZh: post.locationName,
          labelEn: post.locationNameEn || post.locationName,
        });
      });

      marker.addTo(group);
    });
  }, [sortedPosts, focusedPostId]);

  // Render user GPS marker on Leaflet map
  useEffect(() => {
    const group = userLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!userGpsCoords) return;

    L.marker([userGpsCoords.lat, userGpsCoords.lng], {
      icon: createUserLocationIcon(),
      zIndexOffset: 400,
      interactive: false,
    }).addTo(group);
  }, [userGpsCoords]);

  const zoneOptions: { id: MapZoneFilter; label: string }[] = [
    { id: 'all', label: lang === 'zh' ? '全景' : 'Campus' },
    { id: 'downhill', label: lang === 'zh' ? '山下校區' : 'Downhill' },
    { id: 'uphill_dorms', label: lang === 'zh' ? '山上舍區' : 'Dorms' },
    { id: 'zhinan', label: lang === 'zh' ? '指南路' : 'Zhinan Rd.' },
  ];

  const refNearest = findNearestLandmark(activeReferenceCoords);

  return (
    <div className="space-y-3 pb-24">
      {/* 100%-Width Non-Wrapping Zone Focus Bar */}
      <div className={`w-full grid grid-cols-4 gap-1 p-1 rounded-full ${GLASS_SEGMENTED_BAR}`}>
        {zoneOptions.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => handleSelectZone(opt.id)}
            className={`min-h-[38px] px-1.5 py-1.5 rounded-full text-[11px] sm:text-xs whitespace-nowrap transition-all cursor-pointer text-center ${
              zoneFilter === opt.id
                ? GLASS_SEGMENTED_PILL_ACTIVE
                : 'font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        ))}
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
                ? '暫時無法取得 GPS 定位訊號，目前顯示政大校區中心地圖。'
                : 'Unable to read GPS signal right now; showing NCCU campus center.'
              : lang === 'zh'
                ? '尚未開啟定位權限，請至裝置設定或瀏覽器開啟位置權限，目前顯示政大校區中心地圖。'
                : 'Location permission is off. Please enable Location Services in device Settings or browser permissions; showing NCCU campus center.'}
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

      {/* Fixed-Height Interactive Leaflet OpenStreetMap Container */}
      <div
        ref={mapWrapperRef}
        className="relative w-full h-[52vh] min-h-[300px] max-h-[540px] rounded-2xl overflow-hidden border border-white/70 dark:border-white/15 bg-white/30 dark:bg-[#18191D] shadow-2xs"
      >
        <div
          ref={leafletContainerRef}
          role="application"
          aria-label={lang === 'zh' ? '國立政治大學校園地圖' : 'NCCU Campus Interactive Map'}
          className="w-full h-full z-0"
        />

        {/* Top-Right Liquid Glass Active Pin & Count Pill */}
        <div
          className={`absolute top-3 right-3 z-[400] rounded-2xl px-3 py-1.5 flex items-center gap-2 text-[11px] text-slate-800 dark:text-slate-100 pointer-events-none overflow-hidden max-w-[75%] ${LIQUID_GLASS_CARD}`}
        >
          <MapPin className="w-3.5 h-3.5 text-slate-700 dark:text-neutral-200 shrink-0" />
          <span className="font-semibold truncate">
            {lang === 'zh' ? mapFocus.labelZh : mapFocus.labelEn}
          </span>
          <span className="text-slate-300 dark:text-slate-600">|</span>
          <span className="font-mono font-bold tabular-nums shrink-0">
            {sortedPosts.length}
          </span>
        </div>

        {/* Bottom-Right Floating Liquid Glass "Locate Me" Button */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          transition={TACTILE_SPRING}
          onClick={handleRecenterToUser}
          aria-label={lang === 'zh' ? '定位我的位置' : 'Locate my position'}
          className={`absolute right-3 z-[400] min-h-[42px] px-3.5 py-2 rounded-2xl text-slate-900 dark:text-slate-50 flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-[bottom] duration-200 overflow-hidden ${LIQUID_GLASS_CARD} ${
            focusedPost ? 'bottom-[118px]' : 'bottom-3'
          }`}
        >
          {gpsStatus === 'locating' ? (
            <>
              <Loader2 className="w-4 h-4 text-slate-700 dark:text-neutral-200 animate-spin" />
              <span className="whitespace-nowrap">
                {lang === 'zh' ? '定位中...' : 'Locating...'}
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <Navigation className="w-3.5 h-3.5 text-slate-700 dark:text-neutral-200" />
              <span>{lang === 'zh' ? '定位我的位置' : 'Locate Me'}</span>
            </span>
          )}
        </motion.button>

        {/* Bottom Liquid Glass Focused Task Overlay */}
        <AnimatePresence>
          {focusedPost && (
            <MapPreviewCard
              key={focusedPost.id}
              post={focusedPost}
              userCoords={activeReferenceCoords}
              onSelectPost={onSelectPost}
              onClose={() => setFocusedPostId(null)}
              lang={lang}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Distance-Sorted Task List Below Map (Nearest -> Farthest) with Category Folder Tabs */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-neutral-100">
            <Navigation className="w-3.5 h-3.5 text-slate-700 dark:text-neutral-200" />
            <span>
              {lang === 'zh'
                ? '附近任務（依距離由近到遠）'
                : 'Nearby Tasks (Closest First)'}
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-500 dark:text-neutral-400 truncate max-w-[160px]">
            {userGpsCoords
              ? lang === 'zh'
                ? `GPS · 近${refNearest.landmark.name}`
                : `GPS · ${refNearest.landmark.nameEn}`
              : lang === 'zh'
                ? `基準：${refNearest.landmark.name}`
                : `Ref: ${refNearest.landmark.nameEn}`}
          </span>
        </div>

        {/* Layered Skeuomorphic Folder Drawer Tabs by Category */}
        <div className={FOLDER_TAB_RAIL}>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setMapCategoryFilter('all');
              setFocusedPostId(null);
            }}
            className={`px-3 py-2 rounded-t-2xl text-[11px] whitespace-nowrap transition-all duration-200 cursor-pointer select-none ${
              mapCategoryFilter === 'all' ? FOLDER_TAB_ACTIVE : FOLDER_TAB_INACTIVE
            }`}
          >
            {lang === 'zh' ? '全部' : 'All'}
          </button>
          {EIGHT_TASK_CATEGORIES.map((cat) => {
            const isActive = mapCategoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setMapCategoryFilter(cat.id);
                  setFocusedPostId(null);
                }}
                className={`px-3 py-2 rounded-t-2xl text-[11px] whitespace-nowrap inline-flex items-center gap-1.5 transition-all duration-200 cursor-pointer select-none ${
                  isActive ? FOLDER_TAB_ACTIVE : FOLDER_TAB_INACTIVE
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: cat.macaronDotColor }}
                />
                <span>{lang === 'zh' ? cat.labelZh : cat.labelEn}</span>
              </button>
            );
          })}
        </div>

        {sortedPosts.length === 0 ? (
          <div className={`relative overflow-hidden rounded-2xl p-6 text-center text-xs text-slate-500 dark:text-neutral-400 ${LIQUID_GLASS_CARD}`}>
            {lang === 'zh'
              ? '此分類或區域目前暫無開放中的任務'
              : 'No live tasks for this category or zone right now.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {sortedPosts.map(({ post, distanceMeters }) => (
              <DistanceSortedTaskCard
                key={post.id}
                post={post}
                distanceMeters={distanceMeters}
                nowMs={nowMs}
                isFocused={post.id === focusedPostId}
                isPausedByReview={Boolean(underReviewTaskIds?.has(post.id))}
                onFocusOnMap={() => handleFocusTaskOnMap(post)}
                onOpenDetail={() => onSelectPost(post)}
                lang={lang}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
