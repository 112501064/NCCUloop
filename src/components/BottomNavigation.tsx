import React from 'react';
import { motion } from 'motion/react';
import { LayoutGrid, MapPin, Plus, MessageCircle, User, ShieldAlert } from 'lucide-react';
import { Language } from '../types';
import { I18N } from '../data/i18n';
import { ICE_BLUE_GLASS_BADGE, LIQUID_GLASS_CARD, SPRING_PHYSICS, TACTILE_SPRING } from '../utils/glass';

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

  return (
    <nav
      aria-label={lang === 'zh' ? '主導覽列' : 'Main Navigation'}
      className="fixed bottom-3 sm:bottom-4 left-3 right-3 z-30 pointer-events-none"
    >
      <div className="max-w-lg w-full mx-auto flex items-center justify-center gap-2.5 pointer-events-none">
        {/* Left Split Floating Glass Tab Pill */}
        <div
          className={`relative flex-1 min-w-0 pointer-events-auto rounded-full px-1.5 py-1.5 grid ${
            isAdmin ? 'grid-cols-5' : 'grid-cols-4'
          } items-center overflow-hidden transition-colors ${LIQUID_GLASS_CARD}`}
        >
          {/* 1. 任務 (Tasks / Categories) */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={TACTILE_SPRING}
            onClick={() => onChangeTab('tasks')}
            className={`relative z-10 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 text-center rounded-full transition-colors cursor-pointer ${
              activeTab === 'tasks'
                ? 'text-slate-900 dark:text-slate-50 font-bold'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 font-medium'
            }`}
          >
            {activeTab === 'tasks' && (
              <motion.div
                layoutId="activeNavBubble"
                transition={SPRING_PHYSICS}
                className="absolute inset-0.5 rounded-full bg-gradient-to-b from-white/90 to-white/60 dark:from-white/20 dark:to-white/10 border border-white/85 dark:border-white/20 shadow-[0_4px_12px_rgba(15,23,42,0.08)] -z-10"
              />
            )}
            <LayoutGrid className={`w-[18px] h-[18px] ${activeTab === 'tasks' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
            <span className="text-[10px] leading-none whitespace-nowrap">{t.tabTasks}</span>
          </motion.button>

          {/* 2. 地點 (Locations / Nearby) */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={TACTILE_SPRING}
            onClick={() => onChangeTab('locations')}
            className={`relative z-10 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 text-center rounded-full transition-colors cursor-pointer ${
              activeTab === 'locations'
                ? 'text-slate-900 dark:text-slate-50 font-bold'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 font-medium'
            }`}
          >
            {activeTab === 'locations' && (
              <motion.div
                layoutId="activeNavBubble"
                transition={SPRING_PHYSICS}
                className="absolute inset-0.5 rounded-full bg-gradient-to-b from-white/90 to-white/60 dark:from-white/20 dark:to-white/10 border border-white/85 dark:border-white/20 shadow-[0_4px_12px_rgba(15,23,42,0.08)] -z-10"
              />
            )}
            <MapPin className={`w-[18px] h-[18px] ${activeTab === 'locations' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
            <span className="text-[10px] leading-none whitespace-nowrap">{t.tabLocations}</span>
          </motion.button>

          {/* 3. 聊天 (Chat / Orders) */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={TACTILE_SPRING}
            onClick={() => onChangeTab('chats')}
            className={`relative z-10 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 text-center rounded-full transition-colors cursor-pointer ${
              activeTab === 'chats'
                ? 'text-slate-900 dark:text-slate-50 font-bold'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 font-medium'
            }`}
          >
            {activeTab === 'chats' && (
              <motion.div
                layoutId="activeNavBubble"
                transition={SPRING_PHYSICS}
                className="absolute inset-0.5 rounded-full bg-gradient-to-b from-white/90 to-white/60 dark:from-white/20 dark:to-white/10 border border-white/85 dark:border-white/20 shadow-[0_4px_12px_rgba(15,23,42,0.08)] -z-10"
              />
            )}
            <div className="relative">
              <MessageCircle
                className={`w-[18px] h-[18px] ${activeTab === 'chats' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`}
              />
              {activeChatsCount > 0 && (
                <span className={`absolute -top-1.5 -right-2.5 font-mono ${ICE_BLUE_GLASS_BADGE}`}>
                  {activeChatsCount > 99 ? '99+' : activeChatsCount}
                </span>
              )}
            </div>
            <span className="text-[10px] leading-none whitespace-nowrap">{t.tabChats}</span>
          </motion.button>

          {/* 4. 個人 (Profile) */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={TACTILE_SPRING}
            onClick={() => onChangeTab('profile')}
            className={`relative z-10 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 text-center rounded-full transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'text-slate-900 dark:text-slate-50 font-bold'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 font-medium'
            }`}
          >
            {activeTab === 'profile' && (
              <motion.div
                layoutId="activeNavBubble"
                transition={SPRING_PHYSICS}
                className="absolute inset-0.5 rounded-full bg-gradient-to-b from-white/90 to-white/60 dark:from-white/20 dark:to-white/10 border border-white/85 dark:border-white/20 shadow-[0_4px_12px_rgba(15,23,42,0.08)] -z-10"
              />
            )}
            <User className={`w-[18px] h-[18px] ${activeTab === 'profile' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
            <span className="text-[10px] leading-none whitespace-nowrap">{t.tabProfile}</span>
          </motion.button>

          {/* 5. 管理 (Admin - ONLY rendered for admin accounts) */}
          {isAdmin && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={TACTILE_SPRING}
              onClick={() => onChangeTab('admin')}
              className={`relative z-10 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 text-center rounded-full transition-colors cursor-pointer ${
                activeTab === 'admin'
                  ? 'text-slate-900 dark:text-slate-50 font-bold'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 font-medium'
              }`}
            >
              {activeTab === 'admin' && (
                <motion.div
                  layoutId="activeNavBubble"
                  transition={SPRING_PHYSICS}
                  className="absolute inset-0.5 rounded-full bg-slate-900/10 dark:bg-white/15 border border-white/60 dark:border-white/15 -z-10"
                />
              )}
              <div className="relative">
                <ShieldAlert
                  className={`w-[18px] h-[18px] ${activeTab === 'admin' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`}
                />
                {pendingAdminCount > 0 && (
                  <span className={`absolute -top-1.5 -right-2.5 font-mono ${ICE_BLUE_GLASS_BADGE}`}>
                    {pendingAdminCount > 99 ? '99+' : pendingAdminCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] leading-none whitespace-nowrap">{t.tabAdmin}</span>
            </motion.button>
          )}
        </div>

        {/* Right Standalone Floating Circular Create FAB */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          whileHover={{ scale: 1.04 }}
          transition={TACTILE_SPRING}
          onClick={onOpenCreatePost}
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
          className={`pointer-events-auto w-[54px] h-[54px] shrink-0 rounded-full bg-[#18191D] dark:bg-white text-white dark:text-[#121316] flex items-center justify-center shadow-[0_12px_28px_rgba(15,23,42,0.22)] dark:shadow-[0_10px_26px_rgba(255,255,255,0.16)] border border-white/20 dark:border-white/80 hover:bg-[#25272D] dark:hover:bg-neutral-100 transition-colors cursor-pointer ${
            isCreateRestricted ? 'opacity-55' : ''
          }`}
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </motion.button>
      </div>
    </nav>
  );
};
