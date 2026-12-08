import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  FROSTED_GLOW_CAPSULE_CARD,
  GLASS_MODAL_BACKDROP,
  HIGH_CONTRAST_BUTTON,
  LIQUID_GLASS_CARD,
  SPRING_PHYSICS,
} from '../utils/glass';
import { CampusZone, Language, UserProfile } from '../types';
import { Coordinates, findNearestLandmark } from '../utils/lbs';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { MapPin, Bell, Calendar, Shield, Smartphone } from 'lucide-react';

type PermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

interface DevicePermissionsCardProps {
  currentUser: UserProfile;
  onUpdateLocation?: (
    coords: Coordinates,
    areaLabel: string,
    zone: CampusZone,
    silent?: boolean
  ) => void;
  onToggleAutoCalendarSync: (enabled: boolean) => void;
  onOpenPwaGuide?: () => void;
  onShowToast?: (msg: string) => void;
  lang: Language;
  compact?: boolean;
}

const FrostedSwitch: React.FC<{
  checked: boolean;
  disabled?: boolean;
  label: string;
  onToggle: () => void;
}> = ({ checked, disabled, label, onToggle }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={onToggle}
    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-200 cursor-pointer disabled:opacity-50 ${
      checked
        ? 'bg-[#18191D] dark:bg-white border-[#18191D] dark:border-white shadow-xs'
        : 'bg-neutral-300 dark:bg-neutral-700 border-neutral-300 dark:border-neutral-600'
    }`}
  >
    <span
      className={`inline-block h-5.5 w-5.5 rounded-full shadow-sm transition-transform duration-200 ${
        checked
          ? 'translate-x-5 bg-white dark:bg-[#121316]'
          : 'translate-x-0 bg-white'
      }`}
    />
  </button>
);

export const DevicePermissionsCard: React.FC<DevicePermissionsCardProps> = ({
  currentUser,
  onUpdateLocation,
  onToggleAutoCalendarSync,
  onOpenPwaGuide,
  onShowToast,
  lang,
  compact = false,
}) => {
  const { isInstalled } = usePWAInstall();
  const [geoStatus, setGeoStatus] = useState<PermissionState>('prompt');
  const [notifStatus, setNotifStatus] = useState<PermissionState>('prompt');
  const [isBusyGeo, setIsBusyGeo] = useState<boolean>(false);
  const [isBusyNotif, setIsBusyNotif] = useState<boolean>(false);

  const refreshPermissionStates = useCallback(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const p = Notification.permission;
      setNotifStatus(p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : 'prompt');
    } else {
      setNotifStatus('unsupported');
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('unsupported');
    } else if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((perm) => {
          setGeoStatus(
            perm.state === 'granted'
              ? 'granted'
              : perm.state === 'denied'
                ? 'denied'
                : 'prompt'
          );
          perm.onchange = () => {
            setGeoStatus(
              perm.state === 'granted'
                ? 'granted'
                : perm.state === 'denied'
                  ? 'denied'
                  : 'prompt'
            );
          };
        })
        .catch(() => {
          setGeoStatus('prompt');
        });
    }
  }, []);

  useEffect(() => {
    refreshPermissionStates();
    const onFocusOrVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshPermissionStates();
      }
    };
    window.addEventListener('focus', refreshPermissionStates);
    document.addEventListener('visibilitychange', onFocusOrVisibility);
    return () => {
      window.removeEventListener('focus', refreshPermissionStates);
      document.removeEventListener('visibilitychange', onFocusOrVisibility);
    };
  }, [refreshPermissionStates]);

  const handleToggleGeo = () => {
    if (isBusyGeo) return;

    if (geoStatus === 'granted') {
      onShowToast?.(
        lang === 'zh'
          ? '定位已授權。若要關閉，請至手機或瀏覽器設定調整。'
          : 'Location is enabled. Manage revocation in browser/device settings.'
      );
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('unsupported');
      onShowToast?.(
        lang === 'zh' ? '此裝置目前不支援定位服務' : 'Geolocation is unsupported on this device.'
      );
      return;
    }

    setIsBusyGeo(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsBusyGeo(false);
        setGeoStatus('granted');
        const coords: Coordinates = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        const nearest = findNearestLandmark(coords);
        const areaLabel =
          lang === 'zh' ? nearest.landmark.name : nearest.landmark.nameEn;
        onUpdateLocation?.(coords, areaLabel, nearest.landmark.zone, true);
        onShowToast?.(
          lang === 'zh'
            ? `已開啟定位（目前靠近 ${nearest.landmark.name}）`
            : `Location enabled (near ${nearest.landmark.nameEn})`
        );
      },
      (err) => {
        setIsBusyGeo(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoStatus('denied');
          onShowToast?.(
            lang === 'zh'
              ? '定位權限被拒，請至手機或瀏覽器設定開啟定位權限'
              : 'Location denied. Please enable it in device settings.'
          );
        } else {
          onShowToast?.(
            lang === 'zh'
              ? '暫時無法取得 GPS 訊號，請稍後再試'
              : 'Unable to fetch GPS location right now.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleToggleNotif = async () => {
    if (isBusyNotif) return;

    if (notifStatus === 'granted') {
      onShowToast?.(
        lang === 'zh'
          ? '即時通知已開啟。若要關閉，請至裝置系統設定調整。'
          : 'Notifications are enabled. Manage revocation in device settings.'
      );
      return;
    }

    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifStatus('unsupported');
      onShowToast?.(
        lang === 'zh'
          ? 'iPhone 請先將網頁「加入主畫面」並從桌面圖示開啟'
          : 'On iPhone, please Add to Home Screen first to enable push alerts.'
      );
      return;
    }

    setIsBusyNotif(true);
    try {
      const res = await Notification.requestPermission();
      const nextState: PermissionState =
        res === 'granted' ? 'granted' : res === 'denied' ? 'denied' : 'prompt';
      setNotifStatus(nextState);
      if (res === 'granted') {
        onShowToast?.(
          lang === 'zh' ? '已開啟即時推播通知' : 'Push notifications enabled'
        );
      } else if (res === 'denied') {
        onShowToast?.(
          lang === 'zh'
            ? '通知權限已被封鎖，請至手機或瀏覽器設定開啟'
            : 'Notification permission blocked in browser settings.'
        );
      }
    } catch {
      setNotifStatus('unsupported');
    } finally {
      setIsBusyNotif(false);
    }
  };

  const handleToggleCalendar = () => {
    const next = !Boolean(currentUser.autoCalendarSync);
    onToggleAutoCalendarSync(next);
  };

  const isGeoOn = geoStatus === 'granted';
  const isNotifOn = notifStatus === 'granted';
  const isCalOn = Boolean(currentUser.autoCalendarSync);

  return (
    <div className={`relative overflow-hidden rounded-2xl ${LIQUID_GLASS_CARD}`}>
      <div className={`px-4 ${compact ? 'py-3' : 'py-3.5'} border-b border-slate-200/50 dark:border-white/10 flex items-center justify-between gap-2`}>
        <div className="flex items-center gap-2 min-w-0">
          <Shield className="w-4 h-4 text-slate-800 dark:text-neutral-200 shrink-0" />
          <h3 className="text-xs font-bold text-slate-900 dark:text-slate-50 truncate">
            {lang === 'zh' ? '裝置與系統權限' : 'Device & System Permissions'}
          </h3>
        </div>
        <span className="text-[10px] font-medium text-slate-400 dark:text-slate-400 whitespace-nowrap">
          {lang === 'zh' ? '左右撥動切換' : 'Toggle switches'}
        </span>
      </div>

      <div className="divide-y divide-slate-200/50 dark:divide-white/10">
        {/* 1. Location */}
        <div className={`px-4 ${compact ? 'py-3' : 'py-3.5'} flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/55 dark:bg-white/[0.08] border border-white/60 dark:border-white/15 text-slate-800 dark:text-neutral-100 backdrop-blur-md flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-50 truncate">
                {lang === 'zh' ? '位置定位' : 'Location'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {geoStatus === 'denied'
                  ? lang === 'zh'
                    ? '系統已封鎖'
                    : 'Blocked in settings'
                  : lang === 'zh'
                    ? '顯示附近任務'
                    : 'Nearby tasks'}
              </div>
            </div>
          </div>
          <FrostedSwitch
            checked={isGeoOn}
            disabled={isBusyGeo}
            label={lang === 'zh' ? '位置定位' : 'Location'}
            onToggle={handleToggleGeo}
          />
        </div>

        {/* 2. Push Notifications */}
        <div className={`px-4 ${compact ? 'py-3' : 'py-3.5'} flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-2xl bg-white/55 dark:bg-white/[0.08] border border-white/60 dark:border-white/15 text-slate-800 dark:text-neutral-100 backdrop-blur-md flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-50 truncate">
                {lang === 'zh' ? '即時通知' : 'Notifications'}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {notifStatus === 'unsupported'
                    ? lang === 'zh'
                      ? 'iPhone 請先加到主畫面'
                      : 'Add to Home Screen'
                    : notifStatus === 'denied'
                      ? lang === 'zh'
                        ? '系統已封鎖'
                        : 'Blocked in settings'
                      : lang === 'zh'
                        ? '私訊與進度提醒'
                        : 'DMs & updates'}
                </span>
                {notifStatus === 'unsupported' && !isInstalled && onOpenPwaGuide && (
                  <button
                    type="button"
                    onClick={onOpenPwaGuide}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/60 dark:bg-white/[0.08] border border-white/60 dark:border-white/15 text-slate-800 dark:text-neutral-200 text-[10px] font-bold cursor-pointer whitespace-nowrap"
                  >
                    <Smartphone className="w-2.5 h-2.5" />
                    <span>{lang === 'zh' ? '安裝教學' : 'Guide'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
          <FrostedSwitch
            checked={isNotifOn}
            disabled={isBusyNotif}
            label={lang === 'zh' ? '即時通知' : 'Notifications'}
            onToggle={() => void handleToggleNotif()}
          />
        </div>

        {/* 3. Local Calendar Sync */}
        <div className={`px-4 ${compact ? 'py-3' : 'py-3.5'} flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/55 dark:bg-white/[0.08] border border-white/60 dark:border-white/15 text-slate-800 dark:text-neutral-100 backdrop-blur-md flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-50 truncate">
                {lang === 'zh' ? '本機行事曆' : 'Local Calendar'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {lang === 'zh' ? '自動同步面交行程' : 'Auto-sync meetups'}
              </div>
            </div>
          </div>
          <FrostedSwitch
            checked={isCalOn}
            label={lang === 'zh' ? '本機行事曆' : 'Local Calendar'}
            onToggle={handleToggleCalendar}
          />
        </div>
      </div>
    </div>
  );
};

interface ThreePermissionsOnboardingModalProps {
  currentUser: UserProfile;
  onUpdateLocation?: (
    coords: Coordinates,
    areaLabel: string,
    zone: CampusZone,
    silent?: boolean
  ) => void;
  onToggleAutoCalendarSync: (enabled: boolean) => void;
  onOpenPwaGuide?: () => void;
  onShowToast?: (msg: string) => void;
  onComplete: () => void;
  lang: Language;
}

export const ThreePermissionsOnboardingModal: React.FC<
  ThreePermissionsOnboardingModalProps
> = ({
  currentUser,
  onUpdateLocation,
  onToggleAutoCalendarSync,
  onOpenPwaGuide,
  onShowToast,
  onComplete,
  lang,
}) => {
  const content = (
    <div
      className={`fixed inset-0 z-[99990] w-screen h-[100dvh] flex items-center justify-center p-4 overflow-y-auto ${GLASS_MODAL_BACKDROP}`}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative max-w-md w-full p-6 sm:p-7 space-y-4 bg-white/86 dark:bg-[#16181D]/88 ${FROSTED_GLOW_CAPSULE_CARD}`}
      >
        {/* Localized Bottom Monochrome Glow */}
        <div
          className="absolute -bottom-20 left-1/2 -translate-x-1/2 w-80 h-44 rounded-full pointer-events-none transition-all duration-700 blur-[65px] bg-white/40 dark:bg-white/10"
          aria-hidden="true"
        />

        <div className="relative z-10 space-y-1 text-center pt-1">
          <h2 className="text-base font-bold text-slate-900 dark:text-neutral-50">
            {lang === 'zh' ? '開啟即時校園互助體驗' : 'Enable Smart Campus Permissions'}
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-relaxed">
            {lang === 'zh'
              ? '依需求開啟定位、即時通知與行事曆自動同步，之後也能隨時在個人頁面調整。'
              : 'Toggle location, push notifications, and calendar sync anytime here or in Profile.'}
          </p>
        </div>

        <div className="relative z-10">
          <DevicePermissionsCard
            currentUser={currentUser}
            onUpdateLocation={onUpdateLocation}
            onToggleAutoCalendarSync={onToggleAutoCalendarSync}
            onOpenPwaGuide={onOpenPwaGuide}
            onShowToast={onShowToast}
            lang={lang}
            compact
          />
        </div>

        <button
          type="button"
          onClick={onComplete}
          className={`relative z-10 w-full py-3.5 px-5 rounded-full text-xs font-bold cursor-pointer transition-all ${HIGH_CONTRAST_BUTTON}`}
        >
          {lang === 'zh' ? '下一步：選擇感興趣的話題' : 'Next: Pick Your Topics'}
        </button>
      </motion.div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
};
