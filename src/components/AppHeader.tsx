import React from 'react';
import { Language } from '../types';
import { Bell } from 'lucide-react';
import { NccuLoopLogo } from './NccuLoopLogo';
import { ICE_BLUE_GLASS_BADGE, LIQUID_GLASS_SURFACE } from '../utils/glass';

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
              className="relative min-w-[40px] min-h-[40px] rounded-2xl bg-white/55 hover:bg-white/80 dark:bg-white/[0.09] dark:hover:bg-white/[0.16] border border-white/70 dark:border-white/15 text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white backdrop-blur-md transition-colors cursor-pointer flex items-center justify-center shadow-2xs"
              title={lang === 'zh' ? '通知中心' : 'Notifications'}
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className={`absolute -top-1 -right-1 font-mono ${ICE_BLUE_GLASS_BADGE}`}>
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
