import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { Language } from '../types';

export const OfflineIndicator: React.FC<{ lang: Language }> = ({ lang }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-slate-900 dark:bg-slate-800 text-white dark:text-slate-50 px-4 py-2 rounded-xl shadow-lg flex items-center gap-2 text-xs font-bold border border-slate-700">
      <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
      <span>
        {lang === 'zh'
          ? '目前處於離線模式，部分即時功能暫時無法更新'
          : 'Offline mode — live updates paused until reconnected'}
      </span>
    </div>
  );
};
