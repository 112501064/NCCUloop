import React, { useState } from 'react';
import {
  OrderItem,
  OrderMessage,
  UserProfile,
  Language,
} from '../types';
import { I18N } from '../data/i18n';
import { localizeChatMessageText } from '../utils/formatters';
import { useAutoTranslateText } from '../hooks/useAutoTranslate';
import { ChevronLeft, ChevronRight, MessageSquare, UserCheck } from 'lucide-react';

interface ChatsViewProps {
  orders: OrderItem[];
  currentUser: UserProfile;
  onOpenOrderChat: (order: OrderItem) => void;
  onOpenPeerProfile?: (order: OrderItem) => void;
  localOrderMessagesMap?: Record<string, OrderMessage[]>;
  lastReadAtMap?: Record<string, number>;
  lang: Language;
}

type ChatInboxTab = 'claimed' | 'posted' | 'completed';

function formatInboxTime(ms: number | undefined, lang: Language): string {
  if (!ms) return lang === 'zh' ? '剛剛' : 'Now';
  const diffMs = Math.max(0, Date.now() - ms);
  const diffMin = Math.floor(diffMs / 60000);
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
  if (diffHr < 48) return lang === 'zh' ? '昨天' : 'Yesterday';
  return new Date(ms).toLocaleDateString(lang === 'zh' ? 'zh-TW' : 'en-US', {
    month: 'numeric',
    day: 'numeric',
  });
}

function getOrderLatestTimestamp(
  order: OrderItem,
  localMessages?: OrderMessage[]
): number {
  const localLatest =
    localMessages && localMessages.length > 0
      ? localMessages[localMessages.length - 1]
      : undefined;
  return (
    order.lastMessageAtMs ??
    localLatest?.createdAtMs ??
    order.updatedAtMs ??
    order.createdAtMs ??
    0
  );
}

function getUnreadMessageCount(
  order: OrderItem,
  currentUserId: string,
  lastReadAtMs: number,
  localMessages?: OrderMessage[]
): number {
  if (order.status === 'cancelled') return 0;

  if (localMessages && localMessages.length > 0) {
    const count = localMessages.filter(
      (m) =>
        (m.createdAtMs ?? 0) > lastReadAtMs &&
        m.senderUid !== currentUserId &&
        Boolean(m.senderUid)
    ).length;
    if (count > 0) return count;
  }

  const latestAtMs = getOrderLatestTimestamp(order, localMessages);
  const latestSenderUid =
    order.lastMessageSenderUid ||
    (localMessages && localMessages.length > 0
      ? localMessages[localMessages.length - 1]?.senderUid
      : '') ||
    '';

  if (
    latestAtMs > lastReadAtMs &&
    latestSenderUid &&
    latestSenderUid !== currentUserId
  ) {
    return 1;
  }
  return 0;
}

const InboxMessageRow: React.FC<{
  order: OrderItem;
  currentUser: UserProfile;
  localMessages?: OrderMessage[];
  lastReadAtMs: number;
  onSelect: (order: OrderItem) => void;
  lang: Language;
}> = ({ order, currentUser, localMessages, lastReadAtMs, onSelect, lang }) => {
  const localLatest =
    localMessages && localMessages.length > 0
      ? localMessages[localMessages.length - 1]
      : undefined;

  const latestTextRaw = order.lastMessageText || localLatest?.text || '';
  const latestAtMs = getOrderLatestTimestamp(order, localMessages);

  const isUnderReview = order.status === 'under_review' || order.status === 'reported';
  const isReporter = currentUser.id === (order.reportedByUid || order.disputedByUid);
  const isEmergency = order.taskCategory === 'emergency';

  let fallbackPreview = '';
  if (isUnderReview) {
    fallbackPreview = isReporter
      ? lang === 'zh'
        ? '舉報憑證已送出，等待管理員審核'
        : 'Report submitted, awaiting admin review'
      : lang === 'zh'
        ? '匿名安全審查中 · 對話已鎖定'
        : 'Anonymous Safety Review · Chat locked';
  } else if (latestTextRaw) {
    fallbackPreview = localizeChatMessageText(latestTextRaw, lang);
  } else if (order.status === 'pending_approval' || order.status === 'pending_confirm') {
    fallbackPreview =
      order.creatorUid === currentUser.id
        ? lang === 'zh'
          ? '收到新的接單申請，待您審核確認'
          : 'New application awaiting your approval'
        : lang === 'zh'
          ? '已送出接單申請，等待對方確認'
          : 'Application sent, awaiting confirmation';
  } else if (order.status === 'completed') {
    fallbackPreview = lang === 'zh' ? '任務已完成並結案' : 'Order completed';
  } else if (order.status === 'cancelled') {
    fallbackPreview = lang === 'zh' ? '此訂單已取消' : 'Order cancelled';
  } else if (order.status === 'terminated_violation') {
    fallbackPreview = lang === 'zh' ? '訂單已終止' : 'Order terminated';
  } else {
    fallbackPreview = lang === 'zh' ? '點擊開啟對話' : 'Tap to open chat';
  }

  const displayTaskTitle = useAutoTranslateText(order.taskTitle, lang, order.taskTitleEn);
  const displayPreview = useAutoTranslateText(fallbackPreview, lang);

  const unreadCount = getUnreadMessageCount(
    order,
    currentUser.id,
    lastReadAtMs,
    localMessages
  );
  const isUnread = unreadCount > 0;

  return (
    <button
      type="button"
      onClick={() => onSelect(order)}
      className="w-full min-h-[68px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 active:bg-slate-100 dark:active:bg-slate-700/60 transition-colors cursor-pointer"
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-1.5 min-w-0">
          {isEmergency && (
            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" aria-hidden="true" />
          )}
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
            {displayTaskTitle}
          </span>
        </div>

        <p
          className={`text-xs truncate ${
            isUnread
              ? 'text-slate-900 dark:text-slate-100 font-medium'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {displayPreview}
        </p>
      </div>

      <div className="shrink-0 flex flex-col items-end justify-center gap-1.5 pl-1">
        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
          {formatInboxTime(latestAtMs, lang)}
        </span>
        {unreadCount > 0 ? (
          <span
            className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-mono font-bold flex items-center justify-center tabular-nums"
            aria-label={lang === 'zh' ? `${unreadCount} 則未讀訊息` : `${unreadCount} unread`}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        ) : (
          <span className="h-5" aria-hidden="true" />
        )}
      </div>
    </button>
  );
};

const PendingApplicationRow: React.FC<{
  order: OrderItem;
  onReview: (order: OrderItem) => void;
  lang: Language;
}> = ({ order, onReview, lang }) => {
  const displayTaskTitle = useAutoTranslateText(order.taskTitle, lang, order.taskTitleEn);
  const isEmergency = order.taskCategory === 'emergency';

  return (
    <button
      type="button"
      onClick={() => onReview(order)}
      className="w-full min-h-[64px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 active:bg-slate-100 dark:active:bg-slate-700/60 transition-colors cursor-pointer"
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-1.5 min-w-0">
          {isEmergency && (
            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" aria-hidden="true" />
          )}
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
            {displayTaskTitle}
          </span>
        </div>
        <p className="text-xs text-sky-600 dark:text-sky-400 font-medium truncate">
          {lang === 'zh'
            ? '點擊查看申請者檔案與評價並審核'
            : 'Tap to inspect applicant profile & reviews'}
        </p>
      </div>

      <div className="shrink-0 flex items-center gap-1.5 text-slate-400 dark:text-slate-500">
        <span className="text-[11px] font-mono tabular-nums">
          {formatInboxTime(order.createdAtMs, lang)}
        </span>
        <ChevronRight className="w-4 h-4" />
      </div>
    </button>
  );
};

export const ChatsView: React.FC<ChatsViewProps> = ({
  orders,
  currentUser,
  onOpenOrderChat,
  onOpenPeerProfile,
  localOrderMessagesMap,
  lastReadAtMap,
  lang,
}) => {
  const t = I18N[lang];
  const [activeTab, setActiveTab] = useState<ChatInboxTab>('claimed');
  const [showPendingList, setShowPendingList] = useState<boolean>(false);

  const userOrders = orders.filter(
    (o) => o.creatorUid === currentUser.id || o.accepterUid === currentUser.id
  );

  const isTerminalStatus = (status: OrderItem['status']) =>
    status === 'completed' ||
    status === 'cancelled' ||
    status === 'terminated_violation';

  const sortByRecent = (a: OrderItem, b: OrderItem) =>
    getOrderLatestTimestamp(b, localOrderMessagesMap?.[b.id]) -
    getOrderLatestTimestamp(a, localOrderMessagesMap?.[a.id]);

  // Incoming pending applications awaiting creator's review
  const creatorPendingOrders = userOrders
    .filter(
      (o) =>
        o.creatorUid === currentUser.id &&
        (o.status === 'pending_approval' || o.status === 'pending_confirm')
    )
    .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));

  const claimedActiveOrders = userOrders
    .filter((o) => o.accepterUid === currentUser.id && !isTerminalStatus(o.status))
    .sort(sortByRecent);

  const postedActiveOrders = userOrders
    .filter((o) => o.creatorUid === currentUser.id && !isTerminalStatus(o.status))
    .sort(sortByRecent);

  const completedOrders = userOrders
    .filter((o) => isTerminalStatus(o.status))
    .sort(sortByRecent);

  // Unread indicator dots for tabs
  const hasUnreadInList = (list: OrderItem[]) =>
    list.some(
      (o) =>
        getUnreadMessageCount(
          o,
          currentUser.id,
          lastReadAtMap?.[o.id] ?? 0,
          localOrderMessagesMap?.[o.id]
        ) > 0
    );

  const claimedHasUnread = hasUnreadInList(claimedActiveOrders);
  const postedHasUnread =
    creatorPendingOrders.length > 0 || hasUnreadInList(postedActiveOrders);
  const completedHasUnread = hasUnreadInList(completedOrders);

  // Sub-View: Dedicated Pending Applications List
  if (showPendingList && creatorPendingOrders.length > 0) {
    return (
      <div className="space-y-3 pb-24">
        <div className="flex items-center gap-2 pt-[max(env(safe-area-inset-top),4px)]">
          <button
            type="button"
            onClick={() => setShowPendingList(false)}
            aria-label={lang === 'zh' ? '返回' : 'Back'}
            className="min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-50 truncate">
            {lang === 'zh' ? '待確認的接單申請' : 'Pending Applications'}
          </h2>
        </div>

        <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl divide-y divide-slate-100 dark:divide-slate-700/70 overflow-hidden shadow-2xs">
          {creatorPendingOrders.map((order) => (
            <PendingApplicationRow
              key={order.id}
              order={order}
              onReview={(ord) => {
                if (onOpenPeerProfile) {
                  onOpenPeerProfile(ord);
                } else {
                  onOpenOrderChat(ord);
                }
              }}
              lang={lang}
            />
          ))}
        </div>
      </div>
    );
  }

  const displayedOrders =
    activeTab === 'claimed'
      ? claimedActiveOrders
      : activeTab === 'posted'
        ? postedActiveOrders
        : completedOrders;

  return (
    <div className="space-y-3.5 pb-24">
      {/* 100%-Width 3-Tab Segmented Bar: 我接單 / 我發佈 / 已完成 */}
      <div className="w-full grid grid-cols-3 gap-1 p-1 bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 rounded-2xl">
        {(
          [
            {
              id: 'claimed' as const,
              label: lang === 'zh' ? '我接單' : 'Claimed',
              dot: claimedHasUnread,
            },
            {
              id: 'posted' as const,
              label: lang === 'zh' ? '我發佈' : 'Posted',
              dot: postedHasUnread,
            },
            {
              id: 'completed' as const,
              label: lang === 'zh' ? '已完成' : 'Completed',
              dot: completedHasUnread,
            },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[38px] px-2 rounded-xl text-xs font-semibold whitespace-nowrap flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              {tab.dot && (
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* Minimalist Pending Applications Banner */}
      {activeTab === 'posted' && creatorPendingOrders.length > 0 && (
        <button
          type="button"
          onClick={() => setShowPendingList(true)}
          className="w-full min-h-[52px] px-4 py-3 bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-500 active:scale-[0.99] rounded-2xl flex items-center justify-between gap-3 transition-all cursor-pointer shadow-2xs"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-full bg-sky-50/80 dark:bg-sky-500/20 border border-sky-200/70 dark:border-sky-400/30 flex items-center justify-center shrink-0">
              <UserCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            </div>
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-50 truncate">
              {lang === 'zh'
                ? '待確認的接單申請'
                : 'Pending Applications'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-mono font-bold flex items-center justify-center tabular-nums">
              {creatorPendingOrders.length}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500" />
          </div>
        </button>
      )}

      {/* Clean Minimalist Inbox List (Task Title + Preview + Unread Red Count) */}
      {displayedOrders.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-12 text-center space-y-3">
          <div className="w-11 h-11 bg-stone-100 dark:bg-slate-700 text-slate-400 dark:text-slate-400 rounded-full flex items-center justify-center mx-auto">
            <MessageSquare className="w-5 h-5" strokeWidth={1.7} />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
            {activeTab === 'claimed'
              ? lang === 'zh'
                ? '目前沒有接單中的對話。'
                : 'No active claimed chats.'
              : activeTab === 'posted'
                ? lang === 'zh'
                  ? '目前沒有發佈任務的進行中對話。'
                  : 'No active posted task chats.'
                : lang === 'zh'
                  ? '尚無已完成的歷史對話。'
                  : t.noActiveChats}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl divide-y divide-slate-100 dark:divide-slate-700/70 overflow-hidden shadow-2xs">
          {displayedOrders.map((order) => (
            <InboxMessageRow
              key={order.id}
              order={order}
              currentUser={currentUser}
              localMessages={localOrderMessagesMap?.[order.id]}
              lastReadAtMs={lastReadAtMap?.[order.id] ?? 0}
              onSelect={onOpenOrderChat}
              lang={lang}
            />
          ))}
        </div>
      )}
    </div>
  );
};
