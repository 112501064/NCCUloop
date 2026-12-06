import React from 'react';
import { Language } from '../types';
import { Bell } from 'lucide-react';
import { NccuLoopLogo } from './NccuLoopLogo';
import { LIQUID_GLASS_SURFACE } from '../utils/glass';

interface AppHeaderProps {
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
  lang: Language;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  unreadNotificationsCount = 0,
  onOpenNotifications,
  lang,
}) => {
  return (
    <header className={`sticky top-0 z-30 border-b transition-colors pt-[env(safe-area-inset-top)] ${LIQUID_GLASS_SURFACE}`}>
      <div className="max-w-4xl mx-auto px-4 h-13 flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center min-w-0">
          <NccuLoopLogo size="sm" layout="row" showWordmark className="shrink-0" />
        </div>

        {/* Minimal Right Control: Notification Bell Only */}
        <div className="flex items-center shrink-0">
          {onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              className="relative min-w-[40px] min-h-[40px] rounded-xl bg-slate-100/80 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-50 transition-colors cursor-pointer flex items-center justify-center"
              title={lang === 'zh' ? '通知中心' : 'Notifications'}
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-mono font-bold flex items-center justify-center tabular-nums">
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
