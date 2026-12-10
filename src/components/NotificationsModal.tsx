import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BRIGHT_MODAL_CARD,
  CHARCOAL_MODAL_HEADER,
  FOLDER_TAB_RAIL,
  FOLDER_TAB_ACTIVE,
  FOLDER_TAB_INACTIVE,
  GLASS_MODAL_BACKDROP,
  HIGH_CONTRAST_BUTTON,
  ICE_BLUE_GLASS_BADGE,
  IRIDESCENT_MODAL_FRAME,
  SPRING_PHYSICS,
} from '../utils/glass';
import { NotificationItem, Language } from '../types';
import {
  X,
  Bell,
  CheckCheck,
  MessageSquare,
  ChevronDown,
  ShieldAlert,
  ExternalLink,
} from 'lucide-react';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAsRead: (notificationId: string) => Promise<void> | void;
  onMarkAllAsRead: () => Promise<void> | void;
  onOpenOrder?: (orderId: string) => void;
  onOpenTask?: (taskId: string) => void;
  onOpenAdmin?: () => void;
  lang: Language;
}

type MinimalTab = 'all' | 'tasks' | 'system';

function formatCompactTime(ms: number | undefined, lang: Language): string {
  if (!ms) return '';
  const diffSec = Math.floor(Math.max(0, Date.now() - ms) / 1000);
  if (diffSec < 60) return lang === 'zh' ? '剛剛' : 'Now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function getConciseNotifCategory(notif: NotificationItem, lang: Language): string {
  const combined = `${notif.title} ${notif.message}`;
  if (notif.type === 'admin_report') {
    return lang === 'zh' ? '管理員檢舉案件' : 'Admin Report';
  }
  if (notif.type === 'keyword_match') {
    return lang === 'zh' ? '關鍵字通知' : 'Keyword Alert';
  }
  if (notif.type === 'violation_confirmed' || notif.type === 'malicious_report_warning' || combined.includes('違規') || combined.includes('審查')) {
    return lang === 'zh' ? '安全審查' : 'Safety Review';
  }
  if (combined.includes('結案') || combined.includes('已完成')) {
    return lang === 'zh' ? '結案通知' : 'Completed';
  }
  if (combined.includes('評價')) {
    return lang === 'zh' ? '評價通知' : 'Review';
  }
  if (combined.includes('信任') || combined.includes('扣分') || notif.subCategory === 'credit_score') {
    return lang === 'zh' ? '信用變動' : 'Trust Update';
  }
  if (combined.includes('客服') || combined.includes('回覆') || combined.includes('管理員')) {
    return lang === 'zh' ? '客服回覆' : 'Support Reply';
  }
  if (combined.includes('申請') || notif.subCategory === 'applications') {
    return lang === 'zh' ? '申請進度' : 'Application';
  }
  if (notif.orderId || combined.includes('接單') || combined.includes('任務')) {
    return lang === 'zh' ? '接單通知' : 'Order Update';
  }
  return lang === 'zh' ? '系統通知' : 'System';
}

function stripLeadingSymbol(text: string): string {
  return text.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s]+/u, '').trim();
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onOpenOrder,
  onOpenTask,
  onOpenAdmin,
  lang,
}) => {
  const [activeTab, setActiveTab] = useState<MinimalTab>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  const filteredNotifs = notifications.filter((n) => {
    if (activeTab === 'all') return true;
    const isTaskDynamic =
      Boolean(n.orderId) ||
      n.type === 'keyword_match' ||
      n.categoryTab === 'sent' ||
      n.categoryTab === 'received' ||
      n.title.includes('接單') ||
      n.title.includes('申請') ||
      n.title.includes('任務') ||
      n.title.includes('評價');
    if (activeTab === 'tasks') return isTaskDynamic && n.type !== 'admin_report';
    if (activeTab === 'system') return !isTaskDynamic || n.type === 'admin_report';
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
        className={`relative rounded-[28px] max-w-md w-full overflow-hidden text-xs flex flex-col max-h-[85vh] ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
      >
        {/* Header */}
        <div className={`px-5 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-3.5 flex items-center justify-between shrink-0 ${CHARCOAL_MODAL_HEADER}`}>
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-4 h-4 text-slate-700 dark:text-neutral-200 shrink-0" />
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
                className="w-9 h-9 rounded-full bg-white/75 dark:bg-white/[0.08] hover:bg-white dark:hover:bg-white/15 text-slate-700 dark:text-neutral-200 border border-white/80 dark:border-white/15 flex items-center justify-center cursor-pointer transition-colors"
              >
                <CheckCheck className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'zh' ? '關閉' : 'Close'}
              className="w-9 h-9 rounded-full bg-white/75 dark:bg-white/[0.08] hover:bg-white dark:hover:bg-white/15 text-slate-700 dark:text-neutral-200 border border-white/80 dark:border-white/15 flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Folder Tabs */}
        <div className="px-3 pt-2 bg-white/35 dark:bg-white/[0.03] backdrop-blur-xl shrink-0">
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

        {/* Ultra-Clean 2-Line Pure Text-Only Notification Rows (ZERO left-side icons) */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-white/25 dark:bg-[#121316]/35">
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
              const categoryLabel = getConciseNotifCategory(notif, lang);
              const summaryLine =
                stripLeadingSymbol(notif.title) ||
                stripLeadingSymbol(notif.message.split('\n')[0] || '');

              return (
                <div
                  key={notif.id}
                  className={`rounded-2xl border transition-all overflow-hidden backdrop-blur-xl ${
                    !notif.read
                      ? 'bg-white/78 dark:bg-white/[0.11] border-slate-900/20 dark:border-white/25 shadow-sm'
                      : 'bg-white/52 dark:bg-white/[0.05] border-white/75 dark:border-white/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setExpandedId((prev) => (prev === notif.id ? null : notif.id));
                      if (!notif.read) {
                        void onMarkAsRead(notif.id);
                      }
                    }}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-white/55 dark:hover:bg-white/[0.06] transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div
                        className={`text-[11px] leading-tight truncate ${
                          !notif.read
                            ? 'font-bold text-slate-900 dark:text-neutral-100'
                            : 'font-semibold text-slate-500 dark:text-neutral-400'
                        }`}
                      >
                        {categoryLabel}
                      </div>
                      <div
                        className={`text-xs leading-snug truncate ${
                          !notif.read
                            ? 'font-bold text-slate-900 dark:text-neutral-50'
                            : 'font-medium text-slate-600 dark:text-neutral-300'
                        }`}
                      >
                        {summaryLine}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-mono text-slate-400 dark:text-neutral-400 tabular-nums">
                        {formatCompactTime(notif.createdAtMs, lang)}
                      </span>
                      {!notif.read && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[#18191D] dark:bg-white shrink-0"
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

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="px-4 pb-3.5 pt-2 border-t border-white/60 dark:border-white/10 space-y-2.5"
                      >
                        <p className="text-[11px] text-slate-600 dark:text-neutral-300 leading-relaxed whitespace-pre-line">
                          {notif.message}
                        </p>

                        {notif.orderId && onOpenOrder ? (
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenOrder(notif.orderId!);
                              }}
                              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>{lang === 'zh' ? '前往任務聊天室' : 'View Order'}</span>
                            </button>
                          </div>
                        ) : notif.type === 'admin_report' && onOpenAdmin ? (
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenAdmin();
                              }}
                              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
                            >
                              <ShieldAlert className="w-3.5 h-3.5" />
                              <span>{lang === 'zh' ? '前往管理員後台' : 'Open Admin Console'}</span>
                            </button>
                          </div>
                        ) : notif.taskId && onOpenTask ? (
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenTask(notif.taskId!);
                              }}
                              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>{lang === 'zh' ? '查看任務詳情' : 'View Task'}</span>
                            </button>
                          </div>
                        ) : null}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-white/45 dark:bg-white/[0.04] backdrop-blur-xl border-t border-white/65 dark:border-white/10 shrink-0">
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
