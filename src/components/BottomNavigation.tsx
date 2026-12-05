import React from 'react';
import { LayoutGrid, MapPin, Plus, MessageCircle, User } from 'lucide-react';
import { Language } from '../types';
import { I18N } from '../data/i18n';

export type AppNavTab = 'tasks' | 'locations' | 'post' | 'chats' | 'profile';

interface BottomNavigationProps {
  activeTab: AppNavTab;
  onChangeTab: (tab: AppNavTab) => void;
  onOpenCreatePost: () => void;
  activeChatsCount?: number;
  lang: Language;
}

export const BottomNavigation: React.FC<BottomNavigationProps> = ({
  activeTab,
  onChangeTab,
  onOpenCreatePost,
  activeChatsCount = 0,
  lang,
}) => {
  const t = I18N[lang];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 bg-white/90 backdrop-blur-md border-t border-slate-200/80">
      <div className="max-w-xl mx-auto px-2 h-16 grid grid-cols-5 items-center">
        {/* 1. 任務 (Tasks / Categories) */}
        <button
          type="button"
          onClick={() => onChangeTab('tasks')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-1 py-1 text-center transition-colors cursor-pointer ${
            activeTab === 'tasks'
              ? 'text-slate-900 font-bold'
              : 'text-slate-400 hover:text-slate-600 font-medium'
          }`}
        >
          <LayoutGrid className={`w-5 h-5 ${activeTab === 'tasks' ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
          <span className="text-[11px] leading-none whitespace-nowrap">{t.tabTasks}</span>
        </button>

        {/* 2. 地點 (Locations / Nearby) */}
        <button
          type="button"
          onClick={() => onChangeTab('locations')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-1 py-1 text-center transition-colors cursor-pointer ${
            activeTab === 'locations'
              ? 'text-slate-900 font-bold'
              : 'text-slate-400 hover:text-slate-600 font-medium'
          }`}
        >
          <MapPin className={`w-5 h-5 ${activeTab === 'locations' ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
          <span className="text-[11px] leading-none whitespace-nowrap">{t.tabLocations}</span>
        </button>

        {/* 3. 發布 (Post) - Centered Elevated Circular Button */}
        <div className="flex flex-col items-center justify-center">
          <button
            type="button"
            onClick={onOpenCreatePost}
            className="flex flex-col items-center justify-center -mt-4 cursor-pointer group"
            title={lang === 'zh' ? '發布任務' : 'Create Task'}
          >
            <div className="w-12 h-12 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-md ring-4 ring-white/95 group-hover:bg-emerald-700 transition-all group-active:scale-95">
              <Plus className="w-6 h-6 stroke-[2.5]" />
            </div>
            <span className="text-[10px] text-slate-700 font-bold mt-1 leading-none whitespace-nowrap">
              {t.tabPost}
            </span>
          </button>
        </div>

        {/* 4. 聊天 (Chat / Orders) - MessageCircle Icon + Unread/Pending Red Badge */}
        <button
          type="button"
          onClick={() => onChangeTab('chats')}
          className={`relative min-h-[44px] flex flex-col items-center justify-center gap-1 py-1 text-center transition-colors cursor-pointer ${
            activeTab === 'chats'
              ? 'text-slate-900 font-bold'
              : 'text-slate-400 hover:text-slate-600 font-medium'
          }`}
        >
          <div className="relative">
            <MessageCircle
              className={`w-5 h-5 ${activeTab === 'chats' ? 'stroke-[2.4]' : 'stroke-[1.8]'}`}
            />
            {activeChatsCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white font-mono text-[9px] font-bold flex items-center justify-center shadow-2xs tabular-nums">
                {activeChatsCount > 99 ? '99+' : activeChatsCount}
              </span>
            )}
          </div>
          <span className="text-[11px] leading-none whitespace-nowrap">{t.tabChats}</span>
        </button>

        {/* 5. 個人 (Profile) */}
        <button
          type="button"
          onClick={() => onChangeTab('profile')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-1 py-1 text-center transition-colors cursor-pointer ${
            activeTab === 'profile'
              ? 'text-slate-900 font-bold'
              : 'text-slate-400 hover:text-slate-600 font-medium'
          }`}
        >
          <User className={`w-5 h-5 ${activeTab === 'profile' ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
          <span className="text-[11px] leading-none whitespace-nowrap">{t.tabProfile}</span>
        </button>
      </div>
    </nav>
  );
};
