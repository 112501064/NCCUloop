import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  CHARCOAL_MODAL_HEADER,
  GLASS_MODAL_BACKDROP,
  GLASS_SEGMENTED_BAR,
  GLASS_SEGMENTED_PILL_ACTIVE,
  IRIDESCENT_MODAL_FRAME,
  LIQUID_GLASS_CARD,
  MISTY_ICE_BLUE_GLOW,
  SPRING_PHYSICS,
} from '../utils/glass';
import { OrderItem, PostItem, UserProfile, Language } from '../types';
import { useAutoTranslateLocation, useAutoTranslateText } from '../hooks/useAutoTranslate';
import {
  X,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  ChevronLeft,
  ChevronRight,
  List,
} from 'lucide-react';

interface PersonalCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  myPosts: PostItem[];
  orders: OrderItem[];
  onSelectPost: (post: PostItem) => void;
  onOpenOrder: (order: OrderItem) => void;
  lang: Language;
}

interface CalendarEventItem {
  id: string;
  kind: 'order' | 'post';
  title: string;
  titleEn?: string;
  location: string;
  locationEn?: string;
  timestampMs: number;
  roleLabel: string;
  statusLabel: string;
  isDone: boolean;
  price: number;
  order?: OrderItem;
  post?: PostItem;
}

function toDayKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const CalendarEventRow: React.FC<{
  ev: CalendarEventItem;
  onClick: () => void;
  lang: Language;
}> = ({ ev, onClick, lang }) => {
  const displayTitle = useAutoTranslateText(ev.title, lang, ev.titleEn);
  const displayLoc = useAutoTranslateLocation(ev.location, lang, ev.locationEn);
  const timeText = new Date(ev.timestampMs).toLocaleTimeString(
    lang === 'zh' ? 'zh-TW' : 'en-US',
    {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }
  );

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full p-3.5 rounded-2xl bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 hover:border-sky-300/60 dark:hover:border-sky-300/35 text-left flex items-center justify-between gap-3 transition-all cursor-pointer shadow-2xs backdrop-blur-md"
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-1.5 text-[10px]">
          <span
            className={`px-1.5 py-0.5 rounded font-bold ${
              ev.isDone
                ? 'bg-sky-400/18 dark:bg-sky-400/20 text-sky-700 dark:text-sky-200 border border-sky-300/40 dark:border-sky-300/25'
                : 'bg-white/65 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 border border-white/70 dark:border-white/12'
            }`}
          >
            {ev.statusLabel}
          </span>
          <span className="text-slate-400 dark:text-slate-500 font-semibold">{ev.roleLabel}</span>
        </div>

        <h4 className="text-xs font-bold text-slate-900 dark:text-slate-50 truncate">
          {displayTitle}
        </h4>

        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="w-3 h-3 shrink-0" />
            <span className="truncate">{displayLoc}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0">
            <Clock className="w-3 h-3 shrink-0" />
            <span>{timeText}</span>
          </span>
        </div>
      </div>

      <span className="text-xs font-mono font-bold text-sky-600 dark:text-sky-300 shrink-0 tabular-nums">
        {ev.price === 0 ? (lang === 'zh' ? '免費' : 'Free') : `NT$ ${ev.price}`}
      </span>
    </button>
  );
};

export const PersonalCalendarModal: React.FC<PersonalCalendarModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  myPosts,
  orders,
  onSelectPost,
  onOpenOrder,
  lang,
}) => {
  const [viewMode, setViewMode] = useState<'agenda' | 'month'>('agenda');
  const [monthCursor, setMonthCursor] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayKey, setSelectedDayKey] = useState<string>(() => toDayKey(Date.now()));

  const events = useMemo<CalendarEventItem[]>(() => {
    const list: CalendarEventItem[] = [];
    const orderTaskIds = new Set<string>();

    for (const o of orders) {
      if (o.creatorUid !== currentUser.id && o.accepterUid !== currentUser.id) continue;
      if (o.status === 'cancelled') continue;
      orderTaskIds.add(o.taskId);

      const isCreator = o.creatorUid === currentUser.id;
      const ts = o.completedAtMs ?? o.taskExpireAt ?? o.updatedAtMs ?? o.createdAtMs ?? Date.now();
      const statusLabel =
        o.status === 'completed'
          ? lang === 'zh'
            ? '已完成'
            : 'Done'
          : o.status === 'under_review' || o.status === 'reported'
            ? lang === 'zh'
              ? '審查中'
              : 'Review'
            : o.status === 'pending_approval' || o.status === 'pending_confirm'
              ? lang === 'zh'
                ? '待確認'
                : 'Pending'
              : lang === 'zh'
                ? '進行中'
                : 'Active';

      list.push({
        id: `order-${o.id}`,
        kind: 'order',
        title: o.taskTitle,
        titleEn: o.taskTitleEn,
        location: o.taskLocation,
        locationEn: o.taskLocationEn,
        timestampMs: ts,
        roleLabel: isCreator
          ? lang === 'zh'
            ? '我發佈'
            : 'Posted'
          : lang === 'zh'
            ? '我接單'
            : 'Claimed',
        statusLabel,
        isDone: o.status === 'completed',
        price: o.taskPrice,
        order: o,
      });
    }

    for (const p of myPosts) {
      if (orderTaskIds.has(p.id) || p.status === 'cancelled') continue;
      const ts = p.expireAtMs ?? p.createdAtMs ?? Date.now();
      const statusLabel =
        p.status === 'completed' || p.status === 'closed'
          ? lang === 'zh'
            ? '已結案'
            : 'Closed'
          : lang === 'zh'
            ? '大廳中'
            : 'Open';

      list.push({
        id: `post-${p.id}`,
        kind: 'post',
        title: p.title,
        titleEn: p.titleEn,
        location: p.locationName,
        locationEn: p.locationNameEn,
        timestampMs: ts,
        roleLabel: lang === 'zh' ? '我發佈' : 'Posted',
        statusLabel,
        isDone: p.status === 'completed' || p.status === 'closed',
        price: p.rewardAmount,
        post: p,
      });
    }

    return list.sort((a, b) => b.timestampMs - a.timestampMs);
  }, [orders, myPosts, currentUser.id, lang]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const ev of events) {
      const k = toDayKey(ev.timestampMs);
      const bucket = map.get(k);
      if (bucket) {
        bucket.push(ev);
      } else {
        map.set(k, [ev]);
      }
    }
    return map;
  }, [events]);

  if (!isOpen) return null;

  const year = monthCursor.getFullYear();
  const month = monthCursor.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = toDayKey(Date.now());
  const weekdays =
    lang === 'zh'
      ? ['日', '一', '二', '三', '四', '五', '六']
      : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  const calendarCells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const handleOpenEvent = (ev: CalendarEventItem) => {
    onClose();
    if (ev.order) {
      onOpenOrder(ev.order);
    } else if (ev.post) {
      onSelectPost(ev.post);
    }
  };

  const selectedDayEvents = eventsByDay.get(selectedDayKey) || [];
  const groupedDayKeys = Array.from(eventsByDay.keys()).sort((a, b) => (a < b ? 1 : -1));

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 ${GLASS_MODAL_BACKDROP}`}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative rounded-3xl max-w-md w-full overflow-hidden text-xs flex flex-col max-h-[88vh] ${LIQUID_GLASS_CARD} ${IRIDESCENT_MODAL_FRAME}`}
      >
        {/* Header */}
        <div className={`px-5 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-4 flex items-center justify-between shrink-0 ${CHARCOAL_MODAL_HEADER}`}>
          <div className="flex items-center gap-2 min-w-0">
            <CalendarIcon className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />
            <h3 className="text-sm font-bold truncate text-slate-900 dark:text-neutral-50">
              {lang === 'zh' ? '我的任務行事曆' : 'My Task Calendar'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'zh' ? '關閉' : 'Close'}
            className="p-1.5 rounded-full text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 100%-Width 2-Tab Switcher: Agenda / Month Grid */}
        <div className="p-2.5 bg-white/35 dark:bg-white/[0.04] backdrop-blur-xl border-b border-white/60 dark:border-white/10 shrink-0">
          <div className={`w-full grid grid-cols-2 gap-1 p-1 rounded-xl ${GLASS_SEGMENTED_BAR}`}>
            <button
              type="button"
              onClick={() => setViewMode('agenda')}
              className={`min-h-[34px] px-2 rounded-lg text-[11px] font-bold whitespace-nowrap flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'agenda'
                  ? GLASS_SEGMENTED_PILL_ACTIVE
                  : 'text-slate-500 dark:text-neutral-400'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>{lang === 'zh' ? '時間軸清單' : 'Agenda'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`min-h-[34px] px-2 rounded-lg text-[11px] font-bold whitespace-nowrap flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'month'
                  ? GLASS_SEGMENTED_PILL_ACTIVE
                  : 'text-slate-500 dark:text-neutral-400'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>{lang === 'zh' ? '月曆檢視' : 'Month Grid'}</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white/15 dark:bg-[#121316]/35">
          {viewMode === 'agenda' ? (
            groupedDayKeys.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-slate-400 dark:text-neutral-500">
                <CalendarIcon className="w-7 h-7 mx-auto text-slate-300 dark:text-neutral-600" />
                <p className="text-xs">
                  {lang === 'zh'
                    ? '目前尚未有已安排或進行中的任務行程。'
                    : 'No scheduled or active tasks yet.'}
                </p>
              </div>
            ) : (
              groupedDayKeys.map((dayKey) => {
                const dayEvents = eventsByDay.get(dayKey) || [];
                const isToday = dayKey === todayKey;
                const d = new Date(dayKey);
                const dayNum = String(d.getDate()).padStart(2, '0');
                const monthNum = String(d.getMonth() + 1).padStart(2, '0');
                const weekdayNamesZh = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
                const weekdayNamesEn = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
                const weekdayStr = lang === 'zh' ? weekdayNamesZh[d.getDay()] : weekdayNamesEn[d.getDay()];

                return (
                  <div key={dayKey} className="flex gap-3 sm:gap-4 items-start relative">
                    {/* Sticky Date Rail */}
                    <div className="w-14 sm:w-16 sticky top-2 shrink-0 flex flex-col items-center justify-center p-2 rounded-2xl bg-white/55 dark:bg-[#18191D]/80 border border-white/75 dark:border-white/12 backdrop-blur-xl shadow-2xs">
                      <span className="text-xl sm:text-2xl font-extrabold font-mono text-slate-900 dark:text-neutral-50 tabular-nums leading-none">
                        {dayNum}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 dark:text-neutral-400 mt-1 uppercase">
                        {weekdayStr}
                      </span>
                      <span className="text-[9px] font-mono text-slate-400/80 dark:text-neutral-500 tabular-nums">
                        {monthNum}月
                      </span>
                      {isToday && (
                        <span className="mt-1 px-1.5 py-0.2 rounded-full bg-sky-400/25 text-sky-900 dark:text-sky-100 border border-sky-300/60 dark:border-sky-300/35 text-[9px] font-bold shadow-[0_0_8px_rgba(56,189,248,0.45)]">
                          {lang === 'zh' ? '今天' : 'NOW'}
                        </span>
                      )}
                    </div>

                    {/* Right Events Column */}
                    <div className="flex-1 min-w-0 space-y-2">
                      {dayEvents.map((ev) => (
                        <CalendarEventRow
                          key={ev.id}
                          ev={ev}
                          onClick={() => handleOpenEvent(ev)}
                          lang={lang}
                        />
                      ))}
                    </div>
                  </div>
                );
              })
            )
          ) : (
            <div className="space-y-4">
              {/* Month Controls */}
              <div className="flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={() => setMonthCursor(new Date(year, month - 1, 1))}
                  aria-label={lang === 'zh' ? '上個月' : 'Previous month'}
                  className="p-2 rounded-xl bg-white/60 dark:bg-white/[0.07] border border-white/75 dark:border-white/12 text-slate-700 dark:text-neutral-200 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm font-bold text-slate-900 dark:text-neutral-50 font-mono tabular-nums">
                  {year} / {String(month + 1).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => setMonthCursor(new Date(year, month + 1, 1))}
                  aria-label={lang === 'zh' ? '下個月' : 'Next month'}
                  className="p-2 rounded-xl bg-white/60 dark:bg-white/[0.07] border border-white/75 dark:border-white/12 text-slate-700 dark:text-neutral-200 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Weekday Headers & Grid */}
              <div className="bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 backdrop-blur-xl rounded-2xl p-3">
                <div className="grid grid-cols-7 text-center text-[10px] font-bold text-slate-400 dark:text-neutral-500 pb-2">
                  {weekdays.map((wd) => (
                    <span key={wd}>{wd}</span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {calendarCells.map((dayNum, idx) => {
                    if (dayNum === null) {
                      return <div key={`empty-${idx}`} className="h-10" />;
                    }
                    const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(
                      dayNum
                    ).padStart(2, '0')}`;
                    const dayEvs = eventsByDay.get(key) || [];
                    const isSelected = selectedDayKey === key;
                    const isToday = todayKey === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedDayKey(key)}
                        className={`h-10 rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                          isSelected
                            ? `${MISTY_ICE_BLUE_GLOW} font-bold`
                            : isToday
                              ? 'bg-sky-400/15 dark:bg-sky-400/15 text-sky-700 dark:text-sky-300 font-bold border border-sky-300/45 dark:border-sky-300/30'
                              : 'text-slate-700 dark:text-neutral-200 hover:bg-white/60 dark:hover:bg-white/10'
                        }`}
                      >
                        <span>{dayNum}</span>
                        {dayEvs.length > 0 && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isSelected ? 'bg-sky-500 dark:bg-sky-200' : 'bg-rose-500'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Day Events */}
              <div className="space-y-2">
                <h4 className="text-[11px] font-mono font-bold text-slate-600 dark:text-neutral-300 px-1">
                  {selectedDayKey}
                </h4>
                {selectedDayEvents.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-white/50 dark:bg-white/[0.05] border border-white/75 dark:border-white/12 text-center text-slate-400 dark:text-neutral-500 text-[11px]">
                    {lang === 'zh' ? '此日期沒有任務行程' : 'No events on this date'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {selectedDayEvents.map((ev) => (
                      <CalendarEventRow
                        key={ev.id}
                        ev={ev}
                        onClick={() => handleOpenEvent(ev)}
                        lang={lang}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
