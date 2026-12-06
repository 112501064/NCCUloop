import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CHARCOAL_MODAL_HEADER,
  FOLDER_TAB_RAIL,
  FOLDER_TAB_ACTIVE,
  FOLDER_TAB_INACTIVE,
  GLASS_MODAL_BACKDROP,
  HIGH_CONTRAST_BUTTON,
  ICE_BLUE_GLASS_BADGE,
  IRIDESCENT_MODAL_FRAME,
  LIQUID_GLASS_CARD,
  MISTY_ICE_BLUE_GLOW,
  SPRING_PHYSICS,
} from '../utils/glass';
import { NotificationItem, Language } from '../types';
import {
  X,
  Bell,
  CheckCheck,
  MessageSquare,
  ChevronDown,
} from 'lucide-react';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAsRead: (notificationId: string) => Promise<void> | void;
  onMarkAllAsRead: () => Promise<void> | void;
  onOpenOrder?: (orderId: string) => void;
  lang: Language;
}

type MinimalTab = 'all' | 'tasks' | 'system';

function formatCompactTime(ms: number | undefined): string {
  if (!ms) return '';
  const diffSec = Math.floor(Math.max(0, Date.now() - ms) / 1000);
  if (diffSec < 60) return '剛剛';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onOpenOrder,
  lang,
}) => {
  const [activeTab, setActiveTab] = useState<MinimalTab>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Filter notifications based on Folder Tab
  const filteredNotifs = notifications.filter((n) => {
    if (activeTab === 'all') return true;
    const isTaskDynamic =
      Boolean(n.orderId) ||
      n.categoryTab === 'sent' ||
      n.categoryTab === 'received' ||
      n.title.includes('接單') ||
      n.title.includes('申請') ||
      n.title.includes('任務') ||
      n.title.includes('評價');
    if (activeTab === 'tasks') return isTaskDynamic;
    if (activeTab === 'system') return !isTaskDynamic;
    return true;
  });

  const tabOptions: { id: MinimalTab; labelZh: string; labelEn: string }[] = [
    { id: 'all', labelZh: '全部', labelEn: 'All' },
    { id: 'tasks', labelZh: '任務動態', labelEn: 'Tasks' },
    { id: 'system', labelZh: '系統通知', labelEn: 'System' },
  ];

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 ${GLASS_MODAL_BACKDROP}`}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative rounded-3xl max-w-md w-full overflow-hidden text-xs flex flex-col max-h-[85vh] ${LIQUID_GLASS_CARD} ${IRIDESCENT_MODAL_FRAME}`}
      >
        {/* Header */}
        <div className={`px-5 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-3.5 flex items-center justify-between shrink-0 ${CHARCOAL_MODAL_HEADER}`}>
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />
            <h3 className="text-sm font-bold flex items-center gap-2 truncate text-slate-900 dark:text-neutral-50">
              <span>{lang === 'zh' ? '通知中心' : 'Notifications'}</span>
              {unreadCount > 0 && (
                <span className={`font-mono ${ICE_BLUE_GLASS_BADGE}`}>
                  {unreadCount}
                </span>
              )}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void onMarkAllAsRead()}
                title={lang === 'zh' ? '全部標為已讀' : 'Mark all as read'}
                aria-label={lang === 'zh' ? '全部標為已讀' : 'Mark all as read'}
                className="w-8 h-8 rounded-full bg-white/55 dark:bg-white/[0.08] hover:bg-sky-400/20 text-sky-600 dark:text-sky-300 border border-white/60 dark:border-white/12 flex items-center justify-center cursor-pointer transition-colors"
              >
                <CheckCheck className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'zh' ? '關閉' : 'Close'}
              className="w-8 h-8 rounded-full text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Skeuomorphic Folder Drawer Tabs */}
        <div className="px-3 pt-2 bg-white/25 dark:bg-white/[0.03] backdrop-blur-xl shrink-0">
          <div className={FOLDER_TAB_RAIL}>
            {tabOptions.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setExpandedId(null);
                  }}
                  className={`flex-1 min-h-[36px] px-3 py-2 rounded-t-2xl text-xs whitespace-nowrap flex items-center justify-center gap-1.5 transition-all cursor-pointer select-none ${
                    active ? FOLDER_TAB_ACTIVE : FOLDER_TAB_INACTIVE
                  }`}
                >
                  <span>{lang === 'zh' ? tab.labelZh : tab.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Minimalist 1-Line Clean Notification Rows (ZERO left-side icons) */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-white/15 dark:bg-[#121316]/35">
          {filteredNotifs.length === 0 ? (
            <div className="py-14 text-center space-y-2 text-slate-400 dark:text-neutral-500">
              <Bell className="w-7 h-7 mx-auto text-slate-300 dark:text-neutral-600 opacity-60" />
              <p className="text-xs">
                {lang === 'zh' ? '目前沒有新通知' : 'No notifications'}
              </p>
            </div>
          ) : (
            filteredNotifs.map((notif) => {
              const isExpanded = expandedId === notif.id;

              return (
                <div
                  key={notif.id}
                  className={`rounded-2xl border transition-all overflow-hidden backdrop-blur-xl ${
                    !notif.read
                      ? 'bg-white/65 dark:bg-white/[0.11] border-sky-300/65 dark:border-sky-300/35 shadow-[0_4px_16px_rgba(56,189,248,0.1)]'
                      : 'bg-white/40 dark:bg-white/[0.05] border-white/60 dark:border-white/10'
                  }`}
                >
                  {/* Clean 1-Line Row: Title Only on Left | Time + 6px Glowing Unread Dot on Right */}
                  <button
                    type="button"
                    onClick={() => {
                      setExpandedId((prev) => (prev === notif.id ? null : notif.id));
                      if (!notif.read) {
                        void onMarkAsRead(notif.id);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-white/40 dark:hover:bg-white/[0.06] transition-colors"
                  >
                    <span
                      className={`text-xs truncate min-w-0 flex-1 ${
                        !notif.read
                          ? 'font-bold text-slate-900 dark:text-neutral-50'
                          : 'font-medium text-slate-600 dark:text-neutral-300'
                      }`}
                    >
                      {notif.title}
                    </span>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-mono text-slate-400 dark:text-neutral-400 tabular-nums">
                        {formatCompactTime(notif.createdAtMs)}
                      </span>
                      {/* 6px Glowing Ice-Blue Unread Dot */}
                      {!notif.read && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.85)] shrink-0"
                          aria-label="Unread"
                        />
                      )}
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {/* Smooth Expandable Content */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="px-4 pb-3.5 pt-1.5 border-t border-white/50 dark:border-white/10 space-y-2.5"
                      >
                        <p className="text-[11px] text-slate-600 dark:text-neutral-300 leading-relaxed whitespace-pre-line">
                          {notif.message}
                        </p>

                        {notif.orderId && onOpenOrder && (
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenOrder(notif.orderId!);
                              }}
                              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${MISTY_ICE_BLUE_GLOW}`}
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>{lang === 'zh' ? '前往任務聊天室' : 'View Order'}</span>
                            </button>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-white/35 dark:bg-white/[0.04] backdrop-blur-xl border-t border-white/55 dark:border-white/10 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className={`w-full py-2.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${HIGH_CONTRAST_BUTTON}`}
          >
            {lang === 'zh' ? '關閉' : 'Close'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
