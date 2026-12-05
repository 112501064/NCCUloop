import React from 'react';
import { Language } from '../types';
import { Globe, Bell } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import { NccuLoopLogo } from './NccuLoopLogo';

interface AppHeaderProps {
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
  lang: Language;
  onToggleLang: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  unreadNotificationsCount = 0,
  onOpenNotifications,
  lang,
  onToggleLang,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-4xl mx-auto px-4 h-13 flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          <NccuLoopLogo size="sm" className="shrink-0" />
          <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            {lang === 'zh' ? '政大圈圈' : APP_CONFIG.appNameEn}
          </span>
        </div>

        {/* Minimal Right Controls: Notification Bell + Bilingual Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          {onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              className="relative min-w-[40px] min-h-[40px] rounded-xl bg-slate-100/80 hover:bg-slate-200/80 text-slate-700 hover:text-slate-900 transition-colors cursor-pointer flex items-center justify-center"
              title={lang === 'zh' ? '系統通知' : 'Notifications'}
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-mono font-bold flex items-center justify-center tabular-nums">
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-700 hover:text-slate-900 bg-slate-100/80 hover:bg-slate-200/80 rounded-xl transition-colors cursor-pointer font-mono font-semibold whitespace-nowrap shrink-0"
            title="切換繁體中文 / English"
          >
            <Globe className="w-3.5 h-3.5 text-slate-500" />
            <span>{lang === 'zh' ? 'EN' : '繁中'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
