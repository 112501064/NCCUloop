import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  BRIGHT_MODAL_CARD,
  GLASS_SEGMENTED_BAR,
  GLASS_SEGMENTED_PILL_ACTIVE,
  HIGH_CONTRAST_BUTTON,
  IRIDESCENT_MODAL_FRAME,
  SPRING_PHYSICS,
} from '../utils/glass';
import {
  Smartphone,
  Share,
  PlusSquare,
  MoreVertical,
  Download,
  CheckCircle2,
  ArrowRight,
  Laptop,
} from 'lucide-react';
import { Language } from '../types';
import { DevicePlatform, usePWAInstall } from '../hooks/usePWAInstall';
import { NccuLoopLogo } from './NccuLoopLogo';

interface PwaInstallGuideModalProps {
  lang: Language;
  onDismiss: () => void;
}

export const PwaInstallGuideModal: React.FC<PwaInstallGuideModalProps> = ({
  lang,
  onDismiss,
}) => {
  const { canPromptInstall, isInstalled, platform, promptInstall } = usePWAInstall();
  const [selectedPlatform, setSelectedPlatform] = useState<DevicePlatform>(platform);
  const [justInstalled, setJustInstalled] = useState(false);

  const handleNativeInstall = async () => {
    const ok = await promptInstall();
    if (ok) {
      setJustInstalled(true);
    }
  };

  const content = (
    <div className="fixed inset-0 z-[99990] w-screen h-[100dvh] ambient-mesh-bg flex flex-col items-center justify-center p-5 pt-[max(env(safe-area-inset-top),20px)] pb-[max(env(safe-area-inset-bottom),20px)] overflow-y-auto transition-colors">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative w-full max-w-md rounded-3xl p-6 sm:p-7 space-y-5 overflow-hidden ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
      >
        <div className="flex items-center justify-between">
          <NccuLoopLogo size="sm" />
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-neutral-300 bg-white/60 dark:bg-white/[0.08] px-2.5 py-1 rounded-lg border border-white/60 dark:border-white/15">
            <Smartphone className="w-3.5 h-3.5 text-slate-700 dark:text-neutral-200" />
            PWA App
          </span>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
            {lang === 'zh'
              ? '將 LOOP NCCU 加到手機／iPad 主畫面'
              : 'Add LOOP NCCU to Home Screen'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {lang === 'zh'
              ? '免從商店下載，一鍵建立桌面捷徑，獲得全螢幕獨立 App 體驗並即時收發校園任務。'
              : 'Get a full-screen standalone app experience on your phone or iPad with one-tap campus access.'}
          </p>
        </div>

        {(isInstalled || justInstalled) && (
          <div className="bg-white/65 dark:bg-white/[0.08] border border-white/60 dark:border-white/15 rounded-xl p-3.5 flex items-center gap-2.5 text-xs font-bold text-slate-900 dark:text-neutral-100">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-slate-800 dark:text-neutral-100" />
            {lang === 'zh'
              ? '太棒了！LOOP NCCU 已成功安裝為獨立應用程式。'
              : 'LOOP NCCU is installed as a standalone app!'}
          </div>
        )}

        {canPromptInstall && !justInstalled && (
          <button
            type="button"
            onClick={handleNativeInstall}
            className={`w-full py-3.5 rounded-full text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
          >
            <Download className="w-4 h-4" />
            {lang === 'zh' ? '立即一鍵安裝到主畫面' : 'Install App Now'}
          </button>
        )}

        {/* Platform Switcher Tabs */}
        <div className={`grid grid-cols-3 gap-1.5 p-1 rounded-xl ${GLASS_SEGMENTED_BAR}`}>
          {(
            [
              { id: 'ios', labelZh: 'iOS / iPad', labelEn: 'iOS / iPad' },
              { id: 'android', labelZh: 'Android', labelEn: 'Android' },
              { id: 'desktop', labelZh: '電腦瀏覽器', labelEn: 'Desktop' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedPlatform(tab.id)}
              className={`py-2 px-2 rounded-lg text-xs transition-all cursor-pointer ${
                selectedPlatform === tab.id
                  ? GLASS_SEGMENTED_PILL_ACTIVE
                  : 'font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {lang === 'zh' ? tab.labelZh : tab.labelEn}
            </button>
          ))}
        </div>

        {/* 2-Step Visual Instructions */}
        {selectedPlatform === 'ios' && (
          <div className="space-y-2.5">
            <div className="flex items-start gap-3 p-3.5 bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl">
              <div className="w-8 h-8 rounded-lg bg-[#18191D] dark:bg-white/15 text-white flex items-center justify-center shrink-0 text-xs font-bold">
                1
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-neutral-50">
                  <Share className="w-4 h-4 text-slate-700 dark:text-neutral-300" />
                  {lang === 'zh' ? '點擊底部／右上角「分享」圖示' : 'Tap the "Share" icon in Safari'}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-relaxed">
                  {lang === 'zh'
                    ? '建議使用 Safari 瀏覽器開啟，點擊工具列上的正方形向上箭頭「分享」按鈕。'
                    : 'Open in Safari and tap the square-with-arrow Share button.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3.5 bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl">
              <div className="w-8 h-8 rounded-lg bg-white/75 dark:bg-white/12 border border-white/85 dark:border-white/20 text-slate-900 dark:text-neutral-50 flex items-center justify-center shrink-0 text-xs font-bold shadow-2xs">
                2
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-neutral-50">
                  <PlusSquare className="w-4 h-4 text-slate-800 dark:text-neutral-200" />
                  {lang === 'zh' ? '選擇「加入主畫面」並點選新增' : 'Select "Add to Home Screen"'}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-relaxed">
                  {lang === 'zh'
                    ? '向下滑動選單找到「加入主畫面」，點擊右上角「新增」即完成安裝。'
                    : 'Scroll down and tap "Add to Home Screen", then tap "Add".'}
                </p>
              </div>
            </div>
          </div>
        )}

        {selectedPlatform === 'android' && (
          <div className="space-y-2.5">
            <div className="flex items-start gap-3 p-3.5 bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl">
              <div className="w-8 h-8 rounded-lg bg-[#18191D] dark:bg-white/15 text-white flex items-center justify-center shrink-0 text-xs font-bold">
                1
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-neutral-50">
                  <MoreVertical className="w-4 h-4 text-slate-700 dark:text-neutral-300" />
                  {lang === 'zh' ? '點擊瀏覽器右上角「⋮」選單' : 'Tap the "⋮" menu in Chrome'}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-relaxed">
                  {lang === 'zh'
                    ? '若上方沒有跳出自動安裝提示，請點擊 Chrome 右上角更多選項圖示。'
                    : 'If no install prompt appeared, open the top-right browser menu.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3.5 bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl">
              <div className="w-8 h-8 rounded-lg bg-white/75 dark:bg-white/12 border border-white/85 dark:border-white/20 text-slate-900 dark:text-neutral-50 flex items-center justify-center shrink-0 text-xs font-bold shadow-2xs">
                2
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-neutral-50">
                  <Download className="w-4 h-4 text-slate-800 dark:text-neutral-200" />
                  {lang === 'zh' ? '點選「安裝應用程式 / 加到主畫面」' : 'Tap "Install app" or "Add to Home screen"'}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-relaxed">
                  {lang === 'zh'
                    ? '確認後桌面就會出現 LOOP NCCU 專屬圖示，點開即為全螢幕 App。'
                    : 'Confirm to place the LOOP NCCU app icon directly on your home screen.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {selectedPlatform === 'desktop' && (
          <div className="space-y-2.5">
            <div className="flex items-start gap-3 p-3.5 bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl">
              <div className="w-8 h-8 rounded-lg bg-[#18191D] dark:bg-white/15 text-white flex items-center justify-center shrink-0 text-xs font-bold">
                1
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-neutral-50">
                  <Laptop className="w-4 h-4 text-slate-700 dark:text-neutral-300" />
                  {lang === 'zh' ? '點擊網址列右側的「安裝」圖示' : 'Click the Install icon in the address bar'}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-relaxed">
                  {lang === 'zh'
                    ? '在 Chrome 或 Edge 網址列右側可點擊「安裝 LOOP NCCU」圖示，或用手機掃描開啟獲得最佳行動體驗。'
                    : 'Use Chrome or Edge address bar install icon, or open on your phone for mobile standalone mode.'}
                </p>
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onDismiss}
          className={`w-full py-3.5 rounded-full text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
        >
          {lang === 'zh' ? '下一步：設定裝置權限' : 'Next: Device Permissions'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </motion.div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
};
