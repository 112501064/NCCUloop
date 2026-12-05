import React, { useState } from 'react';
import {
  OrderItem,
  OrderMessage,
  UserProfile,
  Language,
  SexRestriction,
} from '../types';
import { I18N } from '../data/i18n';
import { localizeChatMessageText } from '../utils/formatters';
import { isFemaleDormLocationName, isMaleDormLocationName } from '../utils/lbs';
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

function resolvePeerIdentity(
  order: OrderItem,
  currentUserId: string,
  lang: Language
): { displayName: string; avatarInitial: string; isEmergency: boolean } {
  const isCreator = order.creatorUid === currentUserId;
  const effSex: SexRestriction =
    order.sexRestriction ??
    (order.isFemaleDormOnly || isFemaleDormLocationName(order.taskLocation)
      ? 'female'
      : isMaleDormLocationName(order.taskLocation)
        ? 'male'
        : 'none');
  const isDormRestricted = effSex === 'female' || effSex === 'male';
  const isNonAnonymousTask = !order.creatorAnonymous;
  const bothRevealed = Boolean(
    isDormRestricted ||
      isNonAnonymousTask ||
      (order.revealCreator === true && order.revealAccepter === true)
  );
  const peerNick = isCreator ? order.accepterName : order.creatorName;
  const peerReal = isCreator ? order.accepterRealName : order.creatorRealName;

  const displayName = bothRevealed
    ? peerReal
      ? `${peerNick}（${peerReal}）`
      : peerNick
    : lang === 'zh'
      ? '匿名同學'
      : 'Anonymous Peer';

  const avatarInitial = bothRevealed
    ? peerNick.slice(0, 1)
    : lang === 'zh'
      ? '匿'
      : '?';

  return {
    displayName,
    avatarInitial,
    isEmergency: order.taskCategory === 'emergency',
  };
}

const InboxMessageRow: React.FC<{
  order: OrderItem;
  currentUser: UserProfile;
  localMessages?: OrderMessage[];
  lastReadAtMs: number;
  onSelect: (order: OrderItem) => void;
  lang: Language;
}> = ({ order, currentUser, localMessages, lastReadAtMs, onSelect, lang }) => {
  const { displayName, avatarInitial, isEmergency } = resolvePeerIdentity(
    order,
    currentUser.id,
    lang
  );

  const localLatest =
    localMessages && localMessages.length > 0
      ? localMessages[localMessages.length - 1]
      : undefined;

  const latestTextRaw = order.lastMessageText || localLatest?.text || '';
  const latestSenderUid = order.lastMessageSenderUid || localLatest?.senderUid || '';
  const latestAtMs =
    order.lastMessageAtMs ??
    localLatest?.createdAtMs ??
    order.updatedAtMs ??
    order.createdAtMs;

  const isUnderReview = order.status === 'under_review';
  const isReporter = currentUser.id === (order.reportedByUid || order.disputedByUid);

  let fallbackPreview = '';
  if (isUnderReview) {
    fallbackPreview = isReporter
      ? lang === 'zh'
        ? '🛡️ 舉報憑證已送出，等待管理員審核'
        : '🛡️ Report submitted, awaiting admin review'
      : lang === 'zh'
        ? '⏳ 系統正在進行交易安全確認...'
        : '⏳ Transaction safety check in progress...';
  } else if (latestTextRaw) {
    fallbackPreview = localizeChatMessageText(latestTextRaw, lang);
  } else if (order.status === 'pending_approval' || order.status === 'pending_confirm') {
    fallbackPreview =
      lang === 'zh'
        ? '已送出接單申請，等待對方確認'
        : 'Application sent, awaiting confirmation';
  } else if (order.status === 'completed') {
    fallbackPreview = lang === 'zh' ? '任務已完成並結案' : 'Order completed';
  } else if (order.status === 'cancelled') {
    fallbackPreview = lang === 'zh' ? '此申請已取消' : 'Application cancelled';
  } else if (order.status === 'terminated_violation') {
    fallbackPreview = lang === 'zh' ? '訂單已結束' : 'Order closed';
  } else {
    fallbackPreview = lang === 'zh' ? '點擊開啟對話' : 'Tap to open chat';
  }

  const displayTaskTitle = useAutoTranslateText(order.taskTitle, lang, order.taskTitleEn);
  const displayPreview = useAutoTranslateText(fallbackPreview, lang);

  const isUnread = Boolean(
    latestAtMs &&
      latestAtMs > lastReadAtMs &&
      latestSenderUid &&
      latestSenderUid !== currentUser.id &&
      order.status !== 'cancelled'
  );

  return (
    <button
      type="button"
      onClick={() => onSelect(order)}
      className="w-full min-h-[68px] px-4 py-3.5 flex items-center gap-3.5 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 active:bg-slate-100 dark:active:bg-slate-700/60 transition-colors cursor-pointer"
    >
      <div
        className={`w-11 h-11 rounded-full flex items-center justify-center font-semibold text-sm shrink-0 border ${
          isEmergency
            ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/50 dark:border-rose-800 dark:text-rose-300'
            : 'bg-stone-100 border-slate-200/80 text-slate-700 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100'
        }`}
      >
        {avatarInitial}
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
            {displayName}
          </span>
          <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
            · {displayTaskTitle}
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
        {isUnread ? (
          <span
            className="w-2.5 h-2.5 rounded-full bg-rose-500"
            aria-label={lang === 'zh' ? '未讀訊息' : 'Unread'}
          />
        ) : (
          <span className="w-2.5 h-2.5" aria-hidden="true" />
        )}
      </div>
    </button>
  );
};

const PendingApplicationRow: React.FC<{
  order: OrderItem;
  currentUser: UserProfile;
  onReview: (order: OrderItem) => void;
  lang: Language;
}> = ({ order, currentUser, onReview, lang }) => {
  const { displayName, avatarInitial, isEmergency } = resolvePeerIdentity(
    order,
    currentUser.id,
    lang
  );
  const displayTaskTitle = useAutoTranslateText(order.taskTitle, lang, order.taskTitleEn);

  return (
    <button
      type="button"
      onClick={() => onReview(order)}
      className="w-full min-h-[68px] px-4 py-3.5 flex items-center gap-3.5 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 active:bg-slate-100 dark:active:bg-slate-700/60 transition-colors cursor-pointer"
    >
      <div
        className={`w-11 h-11 rounded-full flex items-center justify-center font-semibold text-sm shrink-0 border ${
          isEmergency
            ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/50 dark:border-rose-800 dark:text-rose-300'
            : 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-300'
        }`}
      >
        {avatarInitial}
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
            {displayName}
          </span>
          <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
            · {displayTaskTitle}
          </span>
        </div>
        <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium truncate">
          {lang === 'zh'
            ? '點擊查看對方檔案與評價並審核接單'
            : 'Tap to inspect profile & reviews'}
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
  const [showPendingList, setShowPendingList] = useState<boolean>(false);

  const userOrders = orders.filter(
    (o) => o.creatorUid === currentUser.id || o.accepterUid === currentUser.id
  );

  // Incoming pending applications awaiting creator's review
  const creatorPendingOrders = userOrders
    .filter(
      (o) =>
        o.creatorUid === currentUser.id &&
        (o.status === 'pending_approval' || o.status === 'pending_confirm')
    )
    .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));

  const pendingIds = new Set(creatorPendingOrders.map((o) => o.id));

  // Pure inbox threads (sorted strictly by most recent activity / message)
  const inboxOrders = userOrders
    .filter((o) => !pendingIds.has(o.id))
    .sort((a, b) => {
      const aLocal = localOrderMessagesMap?.[a.id];
      const bLocal = localOrderMessagesMap?.[b.id];
      const aTime =
        a.lastMessageAtMs ??
        aLocal?.[aLocal.length - 1]?.createdAtMs ??
        a.updatedAtMs ??
        a.createdAtMs ??
        0;
      const bTime =
        b.lastMessageAtMs ??
        bLocal?.[bLocal.length - 1]?.createdAtMs ??
        b.updatedAtMs ??
        b.createdAtMs ??
        0;
      return bTime - aTime;
    });

  // Sub-View: Dedicated Pending Applications List
  if (showPendingList && creatorPendingOrders.length > 0) {
    return (
      <div className="space-y-4 pb-24">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowPendingList(false)}
            className="min-h-[44px] px-2 -ml-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{lang === 'zh' ? '返回聊天列表' : 'Back to Messages'}</span>
          </button>
          <span className="text-xs font-mono text-slate-400 dark:text-slate-500 tabular-nums">
            {creatorPendingOrders.length}{' '}
            {lang === 'zh' ? '件待審核' : 'pending'}
          </span>
        </div>

        <h2 className="text-base font-bold text-slate-900 dark:text-slate-50 px-0.5">
          {lang === 'zh' ? '待確認的接單申請' : 'Pending Applications'}
        </h2>

        <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl divide-y divide-slate-100 dark:divide-slate-700/70 overflow-hidden shadow-2xs">
          {creatorPendingOrders.map((order) => (
            <PendingApplicationRow
              key={order.id}
              order={order}
              currentUser={currentUser}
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

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-baseline justify-between gap-2 px-0.5">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-50 tracking-tight">
          {lang === 'zh' ? '聊天' : 'Messages'}
        </h2>
        {inboxOrders.length > 0 && (
          <span className="text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums">
            {inboxOrders.length}
          </span>
        )}
      </div>

      {/* Minimalist Pending Applications Banner */}
      {creatorPendingOrders.length > 0 && (
        <button
          type="button"
          onClick={() => setShowPendingList(true)}
          className="w-full min-h-[52px] px-4 py-3 bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-500 active:scale-[0.99] rounded-2xl flex items-center justify-between gap-3 transition-all cursor-pointer shadow-2xs"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800 flex items-center justify-center shrink-0">
              <UserCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            </div>
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-50 truncate">
              {lang === 'zh'
                ? `待確認的接單申請 (${creatorPendingOrders.length})`
                : `Pending Applications (${creatorPendingOrders.length})`}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500" />
          </div>
        </button>
      )}

      {/* Clean iMessage-style Inbox List */}
      {inboxOrders.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-12 text-center space-y-3">
          <div className="w-11 h-11 bg-stone-100 dark:bg-slate-700 text-slate-400 dark:text-slate-400 rounded-full flex items-center justify-center mx-auto">
            <MessageSquare className="w-5 h-5" strokeWidth={1.7} />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
            {creatorPendingOrders.length > 0
              ? lang === 'zh'
                ? '點擊上方提示即可審核接單申請並開啟對話。'
                : 'Tap the banner above to review pending applications.'
              : t.noActiveChats}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl divide-y divide-slate-100 dark:divide-slate-700/70 overflow-hidden shadow-2xs">
          {inboxOrders.map((order) => (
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
