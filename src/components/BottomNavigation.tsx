import React from 'react';
import { motion } from 'motion/react';
import { LayoutGrid, MapPin, Plus, MessageCircle, User, ShieldAlert } from 'lucide-react';
import { Language } from '../types';
import { I18N } from '../data/i18n';
import { ICE_BLUE_GLASS_BADGE, TACTILE_SPRING } from '../utils/glass';
import { triggerHaptic } from '../utils/haptics';

export type AppNavTab = 'tasks' | 'locations' | 'post' | 'chats' | 'profile' | 'admin';

interface BottomNavigationProps {
  activeTab: AppNavTab;
  onChangeTab: (tab: AppNavTab) => void;
  onOpenCreatePost: () => void;
  activeChatsCount?: number;
  isCreateRestricted?: boolean;
  isAdmin?: boolean;
  pendingAdminCount?: number;
  lang: Language;
}

export const BottomNavigation: React.FC<BottomNavigationProps> = ({
  activeTab,
  onChangeTab,
  onOpenCreatePost,
  activeChatsCount = 0,
  isCreateRestricted = false,
  isAdmin = false,
  pendingAdminCount = 0,
  lang,
}) => {
  const t = I18N[lang];

  const handleSelectTab = (tab: AppNavTab) => {
    triggerHaptic('light');
    onChangeTab(tab);
  };

  const navItems: {
    id: AppNavTab;
    label: string;
    icon: (isActive: boolean) => React.ReactNode;
    badgeCount?: number;
  }[] = [
    {
      id: 'tasks',
      label: t.tabTasks,
      icon: (isActive) => (
        <LayoutGrid className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'stroke-[2.3]' : 'stroke-[1.85]'}`} />
      ),
    },
    {
      id: 'locations',
      label: t.tabLocations,
      icon: (isActive) => (
        <MapPin className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'stroke-[2.3]' : 'stroke-[1.85]'}`} />
      ),
    },
    {
      id: 'chats',
      label: t.tabChats,
      badgeCount: activeChatsCount,
      icon: (isActive) => (
        <MessageCircle className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'stroke-[2.3]' : 'stroke-[1.85]'}`} />
      ),
    },
    {
      id: 'profile',
      label: t.tabProfile,
      icon: (isActive) => (
        <User className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'stroke-[2.3]' : 'stroke-[1.85]'}`} />
      ),
    },
    ...(isAdmin
      ? [
          {
            id: 'admin' as AppNavTab,
            label: t.tabAdmin,
            badgeCount: pendingAdminCount,
            icon: (isActive: boolean) => (
              <ShieldAlert className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'stroke-[2.3]' : 'stroke-[1.85]'}`} />
            ),
          },
        ]
      : []),
  ];

  return (
    <nav
      aria-label={lang === 'zh' ? '主導覽列' : 'Main Navigation'}
      className="fixed bottom-3 sm:bottom-4 left-3 right-3 z-30 pointer-events-none"
    >
      <div className="max-w-lg w-full mx-auto flex items-center justify-center gap-2.5 pointer-events-none">
        {/* Left Split Floating High-Translucency Liquid Glass Elastic Tab Pill */}
        <div
          className="relative flex-1 min-w-0 pointer-events-auto rounded-full p-1.5 flex items-center justify-between gap-1 overflow-hidden bg-white/46 dark:bg-[#16181E]/52 backdrop-blur-2xl backdrop-saturate-[165%] border border-white/75 dark:border-white/20 shadow-[0_14px_38px_rgba(15,23,42,0.09),inset_0_1px_1px_rgba(255,255,255,0.88)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.58),inset_0_1px_1px_rgba(255,255,255,0.16)]"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const badgeCount = item.badgeCount || 0;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSelectTab(item.id)}
                style={{
                  transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
                className={`relative z-10 min-h-[44px] h-[44px] flex items-center justify-center rounded-full cursor-pointer select-none overflow-hidden transition-[flex-grow,padding,background-color,color,box-shadow] duration-[380ms] active:scale-[0.94] ${
                  isActive
                    ? 'flex-[2.2] min-w-[80px] px-3.5 bg-gradient-to-b from-white/82 to-white/54 dark:from-white/[0.22] dark:to-white/[0.10] border border-white/90 dark:border-white/25 shadow-[0_4px_14px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.22)] text-slate-900 dark:text-white font-bold'
                    : 'flex-[1] min-w-[44px] px-1.5 border border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white font-medium hover:bg-white/25 dark:hover:bg-white/[0.06]'
                }`}
              >
                <div className="relative flex items-center justify-center shrink-0">
                  {item.icon(isActive)}
                  {badgeCount > 0 && (
                    <span
                      className={`absolute -top-1.5 -right-2 font-mono ${ICE_BLUE_GLASS_BADGE}`}
                    >
                      {badgeCount > 99 ? '99+' : badgeCount}
                    </span>
                  )}
                </div>

                <span
                  style={{
                    transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
                  }}
                  className={`text-xs leading-none whitespace-nowrap overflow-hidden transition-[max-width,opacity,margin] duration-[360ms] ${
                    isActive
                      ? 'max-w-[64px] opacity-100 ml-1.5'
                      : 'max-w-0 opacity-0 ml-0'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right Standalone Circular High-Translucency Liquid Glass Create FAB */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          whileHover={{ scale: 1.04 }}
          transition={TACTILE_SPRING}
          onClick={() => {
            triggerHaptic('light');
            onOpenCreatePost();
          }}
          aria-disabled={isCreateRestricted}
          aria-label={lang === 'zh' ? '發布任務' : 'Create Task'}
          title={
            isCreateRestricted
              ? lang === 'zh'
                ? '信任指數低於 60 分，暫停發佈功能'
                : 'Trust Score below 60: creating restricted'
              : lang === 'zh'
                ? '發布任務'
                : 'Create Task'
          }
          className={`pointer-events-auto w-[56px] h-[56px] shrink-0 rounded-full bg-white/50 dark:bg-[#16181E]/55 backdrop-blur-2xl backdrop-saturate-[165%] border border-white/80 dark:border-white/22 text-slate-900 dark:text-white flex items-center justify-center shadow-[0_14px_34px_rgba(15,23,42,0.12),inset_0_1px_1px_rgba(255,255,255,0.92)] dark:shadow-[0_16px_38px_rgba(0,0,0,0.58),inset_0_1px_1px_rgba(255,255,255,0.2)] hover:bg-white/68 dark:hover:bg-white/[0.18] transition-colors cursor-pointer ${
            isCreateRestricted ? 'opacity-55' : ''
          }`}
        >
          <Plus className="w-6 h-6 stroke-[2.3]" />
        </motion.button>
      </div>
    </nav>
  );
};
