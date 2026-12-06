import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  GLASS_MODAL_BACKDROP,
  GLASS_SEGMENTED_BAR,
  GLASS_SEGMENTED_PILL_ACTIVE,
  HIGH_CONTRAST_BUTTON,
  ICE_BLUE_GLASS_BADGE,
  LIQUID_GLASS_CARD,
  SPRING_PHYSICS,
} from '../utils/glass';
import {
  NotificationItem,
  NotificationCategoryTab,
  NotificationSubCategory,
  Language,
} from '../types';
import {
  X,
  Bell,
  ShieldAlert,
  CheckCircle2,
  Info,
  CheckCheck,
  MessageSquare,
  ChevronDown,
  Send,
  Flag,
  UserPlus,
  Award,
  Star,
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

type SubFilter = 'all' | NotificationSubCategory;

function inferNotificationTab(notif: NotificationItem): NotificationCategoryTab {
  if (notif.categoryTab) return notif.categoryTab;
  return 'system';
}

function inferNotificationSubCategory(notif: NotificationItem): NotificationSubCategory {
  if (notif.subCategory) return notif.subCategory;
  const tab = inferNotificationTab(notif);
  if (tab === 'sent') {
    if (
      notif.reportId ||
      notif.title.includes('舉報') ||
      notif.title.includes('回饋') ||
      notif.title.includes('異動') ||
      notif.title.toLowerCase().includes('report') ||
      notif.title.toLowerCase().includes('feedback')
    ) {
      return 'reports_feedback';
    }
    return 'applications';
  }
  if (tab === 'received') {
    if (
      notif.title.includes('新申請') ||
      notif.title.includes('待確認') ||
      notif.title.includes('申請接單') ||
      notif.title.toLowerCase().includes('new application')
    ) {
      return 'new_applications';
    }
    return 'application_results';
  }
  if (
    notif.type === 'violation_confirmed' ||
    notif.type === 'malicious_report_warning' ||
    notif.title.includes('信任') ||
    notif.title.includes('加分') ||
    notif.title.includes('扣分') ||
    notif.title.toLowerCase().includes('trust')
  ) {
    return 'credit_score';
  }
  return 'reviews_tasks';
}

function formatNotifTime(ms: number | undefined, lang: Language): string {
  if (!ms) return '';
  const diffMin = Math.floor(Math.max(0, Date.now() - ms) / 60000);
  if (diffMin < 1) return lang === 'zh' ? '剛剛' : 'Now';
  if (diffMin < 60) return lang === 'zh' ? `${diffMin}分前` : `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return new Date(ms).toLocaleTimeString(lang === 'zh' ? 'zh-TW' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }
  return new Date(ms).toLocaleDateString(lang === 'zh' ? 'zh-TW' : 'en-US', {
    month: 'numeric',
    day: 'numeric',
  });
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
  const [activeTab, setActiveTab] = useState<NotificationCategoryTab>('received');
  const [subFilter, setSubFilter] = useState<SubFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  const sentNotifs = notifications.filter((n) => inferNotificationTab(n) === 'sent');
  const receivedNotifs = notifications.filter((n) => inferNotificationTab(n) === 'received');
  const systemNotifs = notifications.filter((n) => inferNotificationTab(n) === 'system');

  const tabBaseList =
    activeTab === 'sent'
      ? sentNotifs
      : activeTab === 'received'
        ? receivedNotifs
        : systemNotifs;

  const activeList =
    subFilter === 'all'
      ? tabBaseList
      : tabBaseList.filter((n) => inferNotificationSubCategory(n) === subFilter);

  const tabs: {
    id: NotificationCategoryTab;
    label: string;
    hasUnread: boolean;
  }[] = [
    {
      id: 'sent',
      label: lang === 'zh' ? '你送出的' : 'Sent',
      hasUnread: sentNotifs.some((n) => !n.read),
    },
    {
      id: 'received',
      label: lang === 'zh' ? '你收到的' : 'Received',
      hasUnread: receivedNotifs.some((n) => !n.read),
    },
    {
      id: 'system',
      label: lang === 'zh' ? '系統提示' : 'System',
      hasUnread: systemNotifs.some((n) => !n.read),
    },
  ];

  const subTabsMap: Record<
    NotificationCategoryTab,
    { id: SubFilter; zh: string; en: string }[]
  > = {
    sent: [
      { id: 'all', zh: '全部', en: 'All' },
      { id: 'applications', zh: '接單申請', en: 'Applications' },
      { id: 'reports_feedback', zh: '舉報與回饋', en: 'Reports' },
    ],
    received: [
      { id: 'all', zh: '全部', en: 'All' },
      { id: 'new_applications', zh: '新申請', en: 'New Requests' },
      { id: 'application_results', zh: '申請結果', en: 'Results' },
    ],
    system: [
      { id: 'all', zh: '全部', en: 'All' },
      { id: 'credit_score', zh: '信用加減分', en: 'Trust Score' },
      { id: 'reviews_tasks', zh: '評價與任務動態', en: 'Reviews & Tasks' },
    ],
  };

  const currentSubTabs = subTabsMap[activeTab];

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 ${GLASS_MODAL_BACKDROP}`}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative rounded-3xl max-w-md w-full overflow-hidden text-xs flex flex-col max-h-[85vh] ${LIQUID_GLASS_CARD}`}
      >
        {/* Header */}
        <div className="bg-slate-900/90 dark:bg-slate-950/90 backdrop-blur-md text-white px-5 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-4 flex items-center justify-between shrink-0 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-4 h-4 text-sky-400 shrink-0" />
            <h3 className="text-sm font-bold flex items-center gap-2 truncate">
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
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-sky-300 flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>{lang === 'zh' ? '全已讀' : 'Read All'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'zh' ? '關閉' : 'Close'}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 100%-Width 3-Tab Primary Bar + Secondary Sub-Category Bar */}
        <div className="p-2.5 space-y-2 bg-white/35 dark:bg-white/[0.04] backdrop-blur-xl border-b border-white/50 dark:border-white/10 shrink-0">
          <div className={`w-full grid grid-cols-3 gap-1 p-1 rounded-xl ${GLASS_SEGMENTED_BAR}`}>
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSubFilter('all');
                    setExpandedId(null);
                  }}
                  className={`min-h-[34px] px-2 rounded-lg text-[11px] whitespace-nowrap flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    active
                      ? GLASS_SEGMENTED_PILL_ACTIVE
                      : 'font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.hasUnread && (
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-500 shadow-[0_0_8px_rgba(14,165,233,0.65)] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="w-full grid grid-cols-3 gap-1">
            {currentSubTabs.map((sub) => {
              const active = subFilter === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => {
                    setSubFilter(sub.id);
                    setExpandedId(null);
                  }}
                  className={`min-h-[30px] px-1.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all cursor-pointer border ${
                    active
                      ? 'bg-sky-50/85 dark:bg-sky-500/20 border-sky-200/80 dark:border-sky-400/35 text-sky-700 dark:text-sky-300 shadow-2xs'
                      : 'bg-white/45 dark:bg-white/[0.05] border-white/60 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {lang === 'zh' ? sub.zh : sub.en}
                </button>
              );
            })}
          </div>
        </div>

        {/* Compact Progressive-Disclosure List */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2 bg-white/15 dark:bg-slate-950/25">
          {activeList.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-slate-400 dark:text-slate-500">
              <Bell className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" />
              <p className="text-xs">
                {lang === 'zh' ? '此分類目前沒有通知。' : 'No notifications in this filter.'}
              </p>
            </div>
          ) : (
            activeList.map((notif) => {
              const isViolation = notif.type === 'violation_confirmed';
              const isMaliciousWarning = notif.type === 'malicious_report_warning';
              const isAlert = isViolation || isMaliciousWarning;
              const isResolved = notif.type === 'report_resolved';
              const subCat = inferNotificationSubCategory(notif);
              const isExpanded = expandedId === notif.id;

              const renderCategoryIcon = () => {
                if (isAlert) {
                  return (
                    <ShieldAlert
                      className={`w-4 h-4 shrink-0 ${
                        isViolation
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    />
                  );
                }
                if (isResolved || subCat === 'application_results') {
                  return <CheckCircle2 className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />;
                }
                if (subCat === 'applications') {
                  return <Send className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />;
                }
                if (subCat === 'reports_feedback') {
                  return <Flag className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />;
                }
                if (subCat === 'new_applications') {
                  return <UserPlus className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />;
                }
                if (subCat === 'credit_score') {
                  return <Award className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />;
                }
                if (subCat === 'reviews_tasks') {
                  return <Star className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />;
                }
                return <Info className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />;
              };

              return (
                <div
                  key={notif.id}
                  className={`rounded-xl border transition-all overflow-hidden backdrop-blur-md ${
                    !notif.read
                      ? isViolation
                        ? 'bg-rose-50/85 dark:bg-rose-950/45 border-rose-300/80 dark:border-rose-800 shadow-2xs'
                        : isMaliciousWarning
                          ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-300/80 dark:border-amber-800 shadow-2xs'
                          : 'bg-white/80 dark:bg-white/[0.11] border-sky-300/80 dark:border-sky-400/40 shadow-2xs'
                      : 'bg-white/55 dark:bg-white/[0.06] border-white/65 dark:border-white/10'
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
                    className="w-full px-3.5 py-3 flex items-center justify-between gap-2.5 text-left cursor-pointer hover:bg-slate-50/60 dark:hover:bg-slate-700/30 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {!notif.read && (
                        <span className="w-2 h-2 rounded-full bg-sky-500 shrink-0" />
                      )}
                      {renderCategoryIcon()}
                      <span
                        className={`text-xs truncate ${
                          !notif.read ? 'font-bold' : 'font-semibold'
                        } ${
                          isViolation
                            ? 'text-rose-950 dark:text-rose-200'
                            : isMaliciousWarning
                              ? 'text-amber-950 dark:text-amber-200'
                              : 'text-slate-900 dark:text-slate-50'
                        }`}
                      >
                        {notif.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                        {formatNotifTime(notif.createdAtMs, lang)}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-3.5 pb-3.5 pt-1 border-t border-slate-100 dark:border-slate-700/70 space-y-2.5">
                      <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                        {notif.message}
                      </p>

                      {notif.orderId && onOpenOrder && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenOrder(notif.orderId!);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 dark:bg-sky-500 dark:hover:bg-sky-400 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-white" />
                            <span>{lang === 'zh' ? '檢視訂單對話' : 'View Order'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="p-3.5 bg-white/45 dark:bg-white/[0.04] backdrop-blur-xl border-t border-white/50 dark:border-white/10 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className={`w-full py-2.5 rounded-xl font-bold cursor-pointer transition-colors ${HIGH_CONTRAST_BUTTON}`}
          >
            {lang === 'zh' ? '關閉' : 'Close'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
