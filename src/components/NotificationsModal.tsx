import React from 'react';
import { motion } from 'motion/react';
import { GLASS_MODAL_BACKDROP, LIQUID_GLASS_CARD, SPRING_PHYSICS } from '../utils/glass';
import { NotificationItem, Language } from '../types';
import { X, Bell, ShieldAlert, CheckCircle2, Info, CheckCheck, MessageSquare } from 'lucide-react';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAsRead: (notificationId: string) => Promise<void> | void;
  onMarkAllAsRead: () => Promise<void> | void;
  onOpenOrder?: (orderId: string) => void;
  lang: Language;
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
  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 ${GLASS_MODAL_BACKDROP}`}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative rounded-3xl max-w-md w-full overflow-hidden text-xs flex flex-col max-h-[85vh] ${LIQUID_GLASS_CARD}`}
      >
        {/* Header */}
        <div className="bg-slate-900/90 dark:bg-slate-950/90 backdrop-blur-md text-white px-5 py-4 flex items-center justify-between shrink-0 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <span>{lang === 'zh' ? '系統通知中心' : 'System Notifications'}</span>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold">
                    {unreadCount}
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-slate-300">
                {lang === 'zh'
                  ? '案件裁決結果與平台重要安全通知'
                  : 'Case resolution & safety notices'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-bar */}
        {unreadCount > 0 && (
          <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 flex items-center justify-end shrink-0">
            <button
              type="button"
              onClick={() => void onMarkAllAsRead()}
              className="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 dark:text-emerald-400 dark:hover:text-emerald-300 flex items-center gap-1 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>{lang === 'zh' ? '全部標為已讀' : 'Mark all as read'}</span>
            </button>
          </div>
        )}

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-50/50 dark:bg-slate-900/50">
          {notifications.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-slate-400 dark:text-slate-500">
              <Bell className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" />
              <p className="text-xs">
                {lang === 'zh' ? '目前沒有系統通知。' : 'No notifications yet.'}
              </p>
            </div>
          ) : (
            notifications.map((notif) => {
              const isViolation = notif.type === 'violation_confirmed';
              const isMaliciousWarning = notif.type === 'malicious_report_warning';
              const isAlert = isViolation || isMaliciousWarning;
              const isResolved = notif.type === 'report_resolved';
              return (
                <div
                  key={notif.id}
                  onClick={() => {
                    if (!notif.read) {
                      void onMarkAsRead(notif.id);
                    }
                  }}
                  className={`p-3.5 rounded-xl border transition-all space-y-1.5 cursor-pointer ${
                    !notif.read
                      ? isViolation
                        ? 'bg-rose-50/90 dark:bg-rose-950/50 border-rose-300 dark:border-rose-800 shadow-2xs'
                        : isMaliciousWarning
                          ? 'bg-amber-50/95 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 shadow-2xs'
                          : 'bg-white dark:bg-slate-800 border-emerald-300 dark:border-emerald-700 shadow-2xs'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 opacity-85'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isAlert ? (
                        <ShieldAlert
                          className={`w-4 h-4 shrink-0 ${
                            isViolation ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'
                          }`}
                        />
                      ) : isResolved ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <Info className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                      )}
                      <span
                        className={`font-bold text-xs truncate ${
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
                      {!notif.read && (
                        <span className="w-2 h-2 rounded-full bg-rose-600 inline-block" />
                      )}
                      <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                        {notif.createdAtMs
                          ? new Date(notif.createdAtMs).toLocaleDateString('zh-TW', {
                              month: 'numeric',
                              day: 'numeric',
                            })
                          : ''}
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {notif.message}
                  </p>

                  {notif.orderId && onOpenOrder && (
                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!notif.read) {
                            void onMarkAsRead(notif.id);
                          }
                          onClose();
                          onOpenOrder(notif.orderId!);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <MessageSquare className="w-3 h-3 text-emerald-400" />
                        <span>{lang === 'zh' ? '檢視訂單對話' : 'View Order'}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="p-3.5 bg-white/60 dark:bg-slate-900/60 border-t border-white/50 dark:border-white/10 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-xl font-bold cursor-pointer"
          >
            {lang === 'zh' ? '關閉' : 'Close'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
