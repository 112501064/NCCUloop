import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { GLASS_MODAL_BACKDROP, LIQUID_GLASS_CARD, SPRING_PHYSICS } from '../utils/glass';
import {
  PostCategory,
  CampusZone,
  PostItem,
  UserProfile,
  PaymentMethod,
  PaymentDirection,
  TimeOption,
  Language,
  SexRestriction,
} from '../types';
import { I18N } from '../data/i18n';
import {
  isFemaleDormLocationName,
  isMaleDormLocationName,
  localizeLocationName,
  NCCU_LANDMARKS,
} from '../utils/lbs';
import {
  X,
  MapPin,
  Clock,
  UserX,
  Wand2,
  Users,
  Wallet,
  Lock,
  AlertCircle,
  Link2,
  GraduationCap,
  Loader2,
} from 'lucide-react';
import { formatRemainingMinutes } from '../utils/formatters';
import { getCategoryMeta, normalizeToPrimaryCategory, PrimaryTaskCategory } from '../utils/categories';
import { CategoryWheelPicker } from './CategoryWheelPicker';
import { WheelPicker, WheelPickerOption } from './WheelPicker';

interface PostCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  editingPost?: PostItem | null;
  hasActiveOrders?: boolean;
  onCreatePost: (newPost: Partial<PostItem>) => void;
  onUpdatePost?: (postId: string, updates: Partial<PostItem>) => Promise<void> | void;
  lang: Language;
}

function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

function computePresetDeadline(preset: '30m' | '1h' | '2h' | 'tonight' | 'tomorrow'): Date {
  const now = new Date();
  if (preset === '30m') return new Date(now.getTime() + 30 * 60000);
  if (preset === '1h') return new Date(now.getTime() + 60 * 60000);
  if (preset === '2h') return new Date(now.getTime() + 120 * 60000);
  if (preset === 'tonight') {
    const tonight = new Date(now);
    tonight.setHours(22, 0, 0, 0);
    if (tonight.getTime() <= now.getTime()) {
      tonight.setTime(now.getTime() + 120 * 60000);
    }
    return tonight;
  }
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(18, 0, 0, 0);
  return tomorrow;
}

const TUTOR_THRESHOLD_CHIPS = [
  'TOEIC 850+',
  'IELTS 7.0+',
  '學測頂標 / 14+級分',
  '該科 A+ / 90分以上',
];

export const PostCreateModal: React.FC<PostCreateModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  editingPost,
  hasActiveOrders = false,
  onCreatePost,
  onUpdatePost,
  lang,
}) => {
  const isEditing = Boolean(editingPost);
  const lockCoreFields = isEditing && hasActiveOrders;

  const [category, setCategory] = useState<PostCategory>('leftovers');
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [titleEn, setTitleEn] = useState<string>('');
  const [descriptionEn, setDescriptionEn] = useState<string>('');
  const [tutorThreshold, setTutorThreshold] = useState<string>('');
  const [quotaInput, setQuotaInput] = useState<string>('1');
  const [selectedLocName, setSelectedLocName] = useState<string>('總圖書館');
  const [isCustomLoc, setIsCustomLoc] = useState<boolean>(false);
  const [customLocationName, setCustomLocationName] = useState<string>('');
  const [priceType, setPriceType] = useState<'fixed' | 'free'>('free');
  const [rewardAmount, setRewardAmount] = useState<number>(50);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash_meetup');
  const [paymentNote, setPaymentNote] = useState<string>('');
  const [paymentDirection, setPaymentDirection] = useState<PaymentDirection>('accepter_pays');
  const [timeOption, setTimeOption] = useState<TimeOption>('2h');
  const [deadlineValue, setDeadlineValue] = useState<string>(() =>
    toDatetimeLocalValue(computePresetDeadline('2h'))
  );
  const [isAnonymous, setIsAnonymous] = useState<boolean>(false);
  const [sexRestriction, setSexRestriction] = useState<SexRestriction>('none');
  const [isRefining, setIsRefining] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // #38: Link / Post Auto-Fill
  const [showLinkImport, setShowLinkImport] = useState<boolean>(false);
  const [linkImportInput, setLinkImportInput] = useState<string>('');
  const [isParsingLink, setIsParsingLink] = useState<boolean>(false);
  const [linkParseStatus, setLinkParseStatus] = useState<string>('');

  const visiblePresetLocations = NCCU_LANDMARKS.filter((l) => {
    if (currentUser.biologicalSex === 'male' && l.isFemaleDorm) return false;
    if (currentUser.biologicalSex === 'female' && l.isMaleDorm) return false;
    return true;
  });

  useEffect(() => {
    if (!isOpen) return;
    setShowLinkImport(false);
    setLinkImportInput('');
    setLinkParseStatus('');
    if (editingPost) {
      setCategory(editingPost.category);
      setTitle(editingPost.title);
      setDescription(editingPost.description);
      setTitleEn(editingPost.titleEn || '');
      setDescriptionEn(editingPost.descriptionEn || '');
      setTutorThreshold(editingPost.tutorThreshold || '');
      setQuotaInput(String(editingPost.totalQuota ?? 1));
      const cleanLoc = editingPost.locationName
        .replace(/\(女宿區?\)|\(男宿\)|（女宿區?）|（男宿）/g, '')
        .trim();
      const matched = NCCU_LANDMARKS.find(
        (l) => l.name === cleanLoc || cleanLoc.includes(l.name)
      );
      if (matched) {
        setIsCustomLoc(false);
        setSelectedLocName(matched.name);
        setCustomLocationName('');
      } else {
        setIsCustomLoc(true);
        setCustomLocationName(editingPost.locationName);
      }
      if (editingPost.rewardAmount === 0) {
        setPriceType('free');
        setRewardAmount(50);
        setPaymentDirection('free');
      } else {
        setPriceType('fixed');
        setRewardAmount(editingPost.rewardAmount);
        setPaymentMethod(editingPost.paymentMethod);
        setPaymentDirection(editingPost.paymentDirection || 'accepter_pays');
      }
      setPaymentNote(editingPost.paymentNote || '');
      setTimeOption(editingPost.timeOption || '2h');
      const expMs =
        editingPost.expireAtMs && editingPost.expireAtMs > Date.now()
          ? editingPost.expireAtMs
          : Date.now() +
            (editingPost.remainingMinutes && editingPost.remainingMinutes > 0
              ? editingPost.remainingMinutes
              : 120) *
              60000;
      setDeadlineValue(toDatetimeLocalValue(new Date(expMs)));
      const initialRestriction: SexRestriction =
        editingPost.sexRestriction ??
        (editingPost.isFemaleDormOnly || isFemaleDormLocationName(editingPost.locationName)
          ? 'female'
          : isMaleDormLocationName(editingPost.locationName)
            ? 'male'
            : 'none');
      setSexRestriction(initialRestriction);
      setIsAnonymous(
        initialRestriction !== 'none' ? false : Boolean(editingPost.isCreatorAnonymous)
      );
    } else {
      setCategory('leftovers');
      setTitle('');
      setDescription('');
      setTitleEn('');
      setDescriptionEn('');
      setTutorThreshold('');
      setQuotaInput('1');
      setSelectedLocName('總圖書館');
      setIsCustomLoc(false);
      setCustomLocationName('');
      setPriceType('free');
      setRewardAmount(50);
      setPaymentMethod('cash_meetup');
      setPaymentNote('');
      setPaymentDirection('accepter_pays');
      setTimeOption('2h');
      setDeadlineValue(toDatetimeLocalValue(computePresetDeadline('2h')));
      setSexRestriction('none');
      setIsAnonymous(false);
    }
  }, [isOpen, editingPost]);

  if (!isOpen) return null;
  const t = I18N[lang];
  const isMaleUser = currentUser.biologicalSex === 'male';
  const isFemaleUser = currentUser.biologicalSex === 'female';

  const parsedQuota = Math.max(1, Math.min(999, parseInt(quotaInput, 10) || 1));

  const currentLocName = isCustomLoc
    ? customLocationName.trim() || '政大校園'
    : selectedLocName;

  const hasSexRestriction = sexRestriction !== 'none';
  const effectiveAnonymous = hasSexRestriction ? false : isAnonymous;

  const handleSelectCategory = (newCat: PostCategory) => {
    if (lockCoreFields) return;
    setCategory(newCat);
    if (newCat === 'lost_found') {
      setPriceType('free');
      setRewardAmount(0);
      setPaymentMethod('free_aid');
      setPaymentDirection('free');
      setPaymentNote('');
      return;
    }
    if (newCat === 'emergency' || newCat === 'tutor' || newCat === 'skill') {
      setPaymentDirection('creator_pays');
    } else {
      setPaymentDirection('accepter_pays');
    }
    if (newCat === 'leftovers') {
      setPriceType('free');
    }
  };

  const handleSelectSexRestriction = (nextVal: SexRestriction) => {
    if (lockCoreFields) return;
    if (nextVal === 'female' && isMaleUser) return;
    if (nextVal === 'male' && isFemaleUser) return;
    setSexRestriction(nextVal);
    if (nextVal !== 'none') {
      setIsAnonymous(false);
    }
  };

  // #38: AI Link / Social Post Import
  const handleParseLinkImport = async () => {
    const trimmed = linkImportInput.trim();
    if (!trimmed || isParsingLink) return;
    setIsParsingLink(true);
    setLinkParseStatus('');
    try {
      const res = await fetch('/api/tasks/parse-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: trimmed, lang }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        title?: string;
        description?: string;
        category?: PrimaryTaskCategory;
        locationName?: string;
        priceType?: 'free' | 'fixed';
        rewardAmount?: number;
        quotaCount?: number;
        remainingMinutes?: number;
        tutorThreshold?: string;
        needsManualCheck?: boolean;
        error?: string;
      };
      if (!res.ok || data.error) {
        setLinkParseStatus(
          lang === 'zh'
            ? '無法自動讀取該連結公開內容，請改直接貼上貼文內文或手動填寫。'
            : 'Unable to fetch link metadata; please paste post text directly.'
        );
        return;
      }

      if (data.category) handleSelectCategory(data.category);
      if (data.title) setTitle(data.title);
      if (data.description) setDescription(data.description);
      if (data.tutorThreshold) setTutorThreshold(data.tutorThreshold);
      if (typeof data.quotaCount === 'number' && data.quotaCount >= 1) {
        setQuotaInput(String(data.quotaCount));
      }
      if (data.priceType === 'fixed' && typeof data.rewardAmount === 'number' && data.rewardAmount > 0) {
        setPriceType('fixed');
        setRewardAmount(data.rewardAmount);
      } else if (data.priceType === 'free') {
        setPriceType('free');
      }
      if (data.locationName) {
        const matched = visiblePresetLocations.find(
          (l) => l.name === data.locationName || data.locationName?.includes(l.name)
        );
        if (matched) {
          setIsCustomLoc(false);
          setSelectedLocName(matched.name);
          setCustomLocationName('');
        } else {
          setIsCustomLoc(true);
          setCustomLocationName(data.locationName);
        }
      }
      if (typeof data.remainingMinutes === 'number' && data.remainingMinutes > 0) {
        setTimeOption('custom_time');
        setDeadlineValue(
          toDatetimeLocalValue(new Date(Date.now() + data.remainingMinutes * 60000))
        );
      }
      setLinkParseStatus(
        data.needsManualCheck
          ? lang === 'zh'
            ? '已依據文字／網址結構自動填入，送出前請核對價格與時間。'
            : 'Auto-filled from input. Please double-check price and time.'
          : lang === 'zh'
            ? '已完成自動解析填入！'
            : 'Auto-filled successfully!'
      );
      setShowLinkImport(false);
    } catch {
      setLinkParseStatus(
        lang === 'zh'
          ? '解析連線失敗，請稍後再試或貼上貼文文字。'
          : 'Parse request failed. Please paste post text directly.'
      );
    } finally {
      setIsParsingLink(false);
    }
  };

  // #15: In-place AI Polish (overwrites Title & Description directly)
  const handleAiRefine = async () => {
    if (isRefining) return;
    setIsRefining(true);
    try {
      const res = await fetch('/api/tasks/polish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          category,
          locationName: currentLocName,
          lang,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { title?: string; description?: string };
        if (data.title && !lockCoreFields) setTitle(data.title);
        if (data.description) setDescription(data.description);
        return;
      }
      throw new Error('fallback');
    } catch {
      const targetLoc = currentLocName;
      const currentTitle = title.trim();
      const currentDesc = description.trim();
      if (!lockCoreFields) {
        setTitle(
          currentTitle
            ? currentTitle
            : lang === 'zh'
              ? `${targetLoc} 校園互助任務`
              : `Campus Aid at ${localizeLocationName(targetLoc, 'en')}`
        );
      }
      setDescription(
        currentDesc
          ? `${targetLoc}｜${currentDesc}`
          : lang === 'zh'
            ? `地點：${targetLoc}，歡迎政大同學申請接單並於聊天室確認交付細節。`
            : `Location: ${localizeLocationName(targetLoc, 'en')}. Apply to coordinate details in chat.`
      );
    } finally {
      setIsRefining(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      if (isEditing && editingPost && onUpdatePost) {
        if (lockCoreFields) {
          await onUpdatePost(editingPost.id, {
            description: description.trim() || editingPost.description,
          });
          onClose();
          return;
        }
      }

      const matchedPreset = !isCustomLoc
        ? NCCU_LANDMARKS.find((l) => l.name === selectedLocName)
        : undefined;
      const locName = currentLocName;
      const locZone: CampusZone = matchedPreset
        ? matchedPreset.zone
        : locName.includes('山上') || locName.includes('社科') || locName.includes('藝文')
          ? 'uphill'
          : locName.includes('舍')
            ? 'dorms'
            : locName.includes('指南') || locName.includes('麥側')
              ? 'off_campus'
              : 'downhill';

      const locCoords = matchedPreset
        ? matchedPreset.coordinates
        : currentUser.currentCoordinates;

      const parsedDeadlineMs = new Date(deadlineValue).getTime();
      const expireAtMs =
        !Number.isNaN(parsedDeadlineMs) && parsedDeadlineMs > Date.now()
          ? parsedDeadlineMs
          : Date.now() + 120 * 60000;
      const mins = Math.max(5, Math.min(10080, Math.round((expireAtMs - Date.now()) / 60000)));
      const finalQuota = category === 'emergency' || category === 'lost_found' ? 1 : parsedQuota;

      const isLostFound = category === 'lost_found';
      const effectivePriceType = isLostFound ? 'free' : priceType;
      const effectiveDirection: PaymentDirection =
        effectivePriceType === 'free' ? 'free' : paymentDirection;

      const payload: Partial<PostItem> = {
        creatorId: currentUser.id,
        creatorName: currentUser.nickname || currentUser.name,
        creatorRealName: hasSexRestriction
          ? currentUser.realName || currentUser.nickname || currentUser.name
          : undefined,
        creatorGender: currentUser.gender,
        creatorTrustScore: currentUser.trustScore,
        isCreatorAnonymous: effectiveAnonymous,
        isFemaleDormOnly: sexRestriction === 'female',
        sexRestriction,
        femaleOnlyRecommended: sexRestriction === 'female',
        category,
        tutorThreshold: category === 'tutor' && tutorThreshold.trim() ? tutorThreshold.trim() : undefined,
        title:
          title.trim() ||
          (category === 'leftovers'
            ? `${locName} 資源共享（${finalQuota} 份）`
            : category === 'emergency'
              ? `${locName} 急需校園支援`
              : category === 'lost_found'
                ? `${locName} 失物招領協尋`
                : `${locName} 校園互助任務`),
        titleEn: titleEn || undefined,
        description:
          description.trim() || '詳細交涉細節請點選申請接單後於 1-on-1 聊天室溝通。',
        descriptionEn: descriptionEn || undefined,
        tags: [
          `#${getCategoryMeta(category).labelZh}`,
          `#${locName.split('（')[0]}`,
          effectivePriceType === 'free' ? '#免費互助' : `#NT$${rewardAmount}`,
        ],
        rewardAmount: effectivePriceType === 'free' ? 0 : Number(rewardAmount),
        isNegotiable: false,
        escrowDeposit: effectivePriceType === 'free' ? 0 : Number(rewardAmount),
        paymentMethod: effectivePriceType === 'free' ? 'free_aid' : paymentMethod,
        paymentDirection: effectiveDirection,
        paymentNote: effectivePriceType === 'free' ? undefined : paymentNote.trim() || undefined,
        payerRole:
          effectiveDirection === 'creator_pays'
            ? 'creator'
            : effectiveDirection === 'accepter_pays'
              ? 'fulfiller'
              : undefined,
        totalQuota: finalQuota,
        remainingQuota: finalQuota,
        claimedByUserIds: [],
        timeOption,
        remainingMinutes: mins,
        timeRemainingText: formatRemainingMinutes(mins, lang),
        status: 'open',
        locationName: locName,
        locationNameEn: localizeLocationName(locName, 'en'),
        locationCoordinates: locCoords,
        locationZone: locZone,
        minTrustScoreRequired: 60,
        createdAt: editingPost?.createdAt || '剛剛',
        expiresAt: formatRemainingMinutes(mins, lang),
        expireAtMs,
      };

      if (isEditing && editingPost && onUpdatePost) {
        await onUpdatePost(editingPost.id, payload);
      } else {
        onCreatePost(payload);
      }
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const showQuotaField = category !== 'emergency' && category !== 'lost_found';

  // Wheel Picker Options (#14)
  const locationWheelOptions: WheelPickerOption<string>[] = [
    ...visiblePresetLocations.map((loc) => ({
      id: loc.name,
      label: localizeLocationName(loc.name, lang),
      icon: <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />,
    })),
    {
      id: '__custom__',
      label: lang === 'zh' ? '自填校園／指南路地點' : 'Custom Campus Location',
      icon: <MapPin className="w-4 h-4 text-slate-400 shrink-0" />,
    },
  ];

  const deadlineWheelOptions: WheelPickerOption<TimeOption>[] = [
    { id: '30m', label: lang === 'zh' ? '+30 分鐘' : '+30 mins', icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" /> },
    { id: '1h', label: lang === 'zh' ? '+1 小時' : '+1 hour', icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" /> },
    { id: '2h', label: lang === 'zh' ? '+2 小時' : '+2 hours', icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" /> },
    { id: 'tonight', label: lang === 'zh' ? '今天晚上 22:00' : 'Tonight 22:00', icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" /> },
    { id: 'tomorrow', label: lang === 'zh' ? '明天下午 18:00' : 'Tomorrow 18:00', icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" /> },
    { id: 'custom_time', label: lang === 'zh' ? '自訂精確時間' : 'Custom Time', icon: <Clock className="w-4 h-4 text-emerald-600 shrink-0" /> },
  ];

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 ${GLASS_MODAL_BACKDROP}`}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative rounded-3xl max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden text-xs ${LIQUID_GLASS_CARD}`}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between shrink-0 bg-slate-900/90 dark:bg-slate-950/90 backdrop-blur-md text-white">
          <div>
            <div className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider">
              LOOP NCCU
            </div>
            <h3 className="text-base font-bold text-white mt-0.5">
              {isEditing ? t.editTitle : t.createTitle}
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label={lang === 'zh' ? '關閉' : 'Close'}
            className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {lockCoreFields && (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-xl flex items-center gap-2 text-amber-950 dark:text-amber-200 font-semibold">
              <AlertCircle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
              <span>
                {lang === 'zh'
                  ? '已有同學接單，僅可修改補充說明。'
                  : 'Order active — only additional description can be edited.'}
              </span>
            </div>
          )}

          {/* #38: Paste 交流版 / Dcard Link Auto-Fill */}
          {!isEditing && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-900/70 p-3 space-y-2">
              <button
                type="button"
                onClick={() => setShowLinkImport((v) => !v)}
                className="w-full flex items-center justify-between gap-2 text-left font-bold text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span>
                    {lang === 'zh'
                      ? '🔗 貼上交流版 / Dcard 連結自動填入'
                      : '🔗 Auto-Fill from FB / Dcard Link'}
                  </span>
                </span>
                <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                  {showLinkImport ? '▲' : '▼'}
                </span>
              </button>

              {showLinkImport && (
                <div className="space-y-2 pt-1">
                  <textarea
                    rows={2}
                    value={linkImportInput}
                    onChange={(e) => setLinkImportInput(e.target.value)}
                    placeholder={
                      lang === 'zh'
                        ? '貼上政大交流版 / Dcard 貼文連結或貼文內文...'
                        : 'Paste NCCU FB / Dcard URL or post text...'
                    }
                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={!linkImportInput.trim() || isParsingLink}
                      onClick={handleParseLinkImport}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:opacity-40 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {isParsingLink && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{lang === 'zh' ? '智慧解析填入' : 'Parse & Fill'}</span>
                    </button>
                  </div>
                </div>
              )}

              {linkParseStatus && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                  {linkParseStatus}
                </p>
              )}
            </div>
          )}

          {/* Category Wheel Picker (8 Core Categories) */}
          <div>
            <label className="block text-slate-700 dark:text-slate-200 font-bold mb-1.5">
              {lang === 'zh' ? '任務分類' : 'Category'}
            </label>
            <CategoryWheelPicker
              value={normalizeToPrimaryCategory(category)}
              onChange={(cat) => handleSelectCategory(cat)}
              disabled={lockCoreFields || isEditing}
              lang={lang}
            />
          </div>

          {/* #16: Optional Tutor Threshold Input */}
          {category === 'tutor' && (
            <div className="p-3.5 bg-emerald-50/60 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/80 rounded-2xl space-y-2">
              <label className="text-xs font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>{lang === 'zh' ? '家教／伴讀門檻條件 (選填)' : 'Tutor Threshold (Optional)'}</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {TUTOR_THRESHOLD_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={lockCoreFields}
                    onClick={() =>
                      setTutorThreshold((prev) =>
                        prev.includes(chip) ? prev : prev ? `${prev} · ${chip}` : chip
                      )
                    }
                    className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-700 text-[11px] font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
              <input
                type="text"
                disabled={lockCoreFields}
                value={tutorThreshold}
                onChange={(e) => setTutorThreshold(e.target.value)}
                placeholder={
                  lang === 'zh'
                    ? '例：TOEIC 850+ / IELTS 7.0+ / 微積分甲 90 分以上'
                    : 'e.g. TOEIC 850+ / IELTS 7.0+ / Calculus A+'
                }
                className="w-full bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              />
            </div>
          )}

          {/* #37: Direct Numeric Keyboard Input for Open Spots */}
          {showQuotaField && !isEditing && (
            <div className="p-3.5 bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                <span className="font-bold text-amber-950 dark:text-amber-200 text-xs">
                  {lang === 'zh' ? '開放名額' : 'Open Spots'}
                </span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={quotaInput}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/[^0-9]/g, '');
                  setQuotaInput(digitsOnly.slice(0, 3));
                }}
                onBlur={() => {
                  if (!quotaInput || parseInt(quotaInput, 10) < 1) {
                    setQuotaInput('1');
                  }
                }}
                className="w-20 min-h-[38px] bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 rounded-xl px-3 py-1.5 text-center font-mono font-bold text-sm text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-amber-600 tabular-nums"
              />
            </div>
          )}

          {/* Title Input + In-Place AI Polish (#15) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="block text-slate-700 dark:text-slate-200 font-bold">
                {lang === 'zh' ? '任務標題' : 'Task Title'}
              </label>
              <button
                type="button"
                onClick={handleAiRefine}
                disabled={isRefining}
                className="flex items-center gap-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-700 px-2.5 py-1 rounded-lg transition-all cursor-pointer"
              >
                {isRefining ? (
                  <>
                    <div className="w-3 h-3 border-2 border-emerald-700 dark:border-emerald-400 border-t-transparent rounded-full animate-spin" />
                    <span>{t.aiRefining}</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    <span>{t.aiRefine}</span>
                  </>
                )}
              </button>
            </div>

            <input
              type="text"
              required
              disabled={lockCoreFields}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                lang === 'zh'
                  ? getCategoryMeta(category).defaultTitlePlaceholderZh
                  : getCategoryMeta(category).defaultTitlePlaceholderEn
              }
              className="w-full bg-slate-50 dark:bg-slate-800 disabled:opacity-60 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-700 dark:focus:ring-emerald-500"
            />
          </div>

          {/* Content Description */}
          <div>
            <label className="block text-slate-700 dark:text-slate-200 font-bold mb-1">
              {lockCoreFields
                ? lang === 'zh'
                  ? '補充說明（可修改）'
                  : 'Additional Description (Editable)'
                : lang === 'zh'
                  ? '詳細需求描述'
                  : 'Detailed Description'}
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                lang === 'zh'
                  ? '請說明交付位置、物資細節或聯絡注意事項...'
                  : 'Meeting point, item details, or notes...'
              }
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-700 dark:focus:ring-emerald-500 leading-relaxed font-sans"
            />
          </div>

          {/* #14: Meetup Location Wheel Picker */}
          <fieldset disabled={lockCoreFields} className="space-y-2 disabled:opacity-60">
            <label className="text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>{lang === 'zh' ? '面交／集合地點' : 'Campus Location'}</span>
            </label>

            <WheelPicker
              options={locationWheelOptions}
              value={isCustomLoc ? '__custom__' : selectedLocName}
              onChange={(val) => {
                if (val === '__custom__') {
                  setIsCustomLoc(true);
                } else {
                  setIsCustomLoc(false);
                  setSelectedLocName(val);
                  const preset = visiblePresetLocations.find((l) => l.name === val);
                  if (preset?.isFemaleDorm && !isMaleUser) {
                    setSexRestriction('female');
                    setIsAnonymous(false);
                  } else if (preset?.isMaleDorm && !isFemaleUser) {
                    setSexRestriction('male');
                    setIsAnonymous(false);
                  }
                }
              }}
              disabled={lockCoreFields}
              ariaLabel={lang === 'zh' ? '選擇面交地點' : 'Select Campus Location'}
            />

            {isCustomLoc && (
              <input
                type="text"
                value={customLocationName}
                onChange={(e) => {
                  const val = e.target.value;
                  if (isMaleUser && isFemaleDormLocationName(val)) return;
                  if (isFemaleUser && isMaleDormLocationName(val)) return;
                  setCustomLocationName(val);
                  if (isFemaleDormLocationName(val) && !isMaleUser) {
                    setSexRestriction('female');
                    setIsAnonymous(false);
                  } else if (isMaleDormLocationName(val) && !isFemaleUser) {
                    setSexRestriction('male');
                    setIsAnonymous(false);
                  }
                }}
                placeholder={
                  lang === 'zh'
                    ? '請輸入政大校園或指南路地點（例：季陶樓一樓）...'
                    : 'Enter custom campus spot...'
                }
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-700 dark:focus:ring-emerald-500"
              />
            )}
          </fieldset>

          {/* #14: Deadline Wheel Picker */}
          <fieldset disabled={lockCoreFields} className="space-y-2 disabled:opacity-60">
            <label className="text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>{lang === 'zh' ? '截止時間設定' : 'Deadline'}</span>
            </label>

            <WheelPicker
              options={deadlineWheelOptions}
              value={timeOption}
              onChange={(opt) => {
                setTimeOption(opt);
                if (
                  opt === '30m' ||
                  opt === '1h' ||
                  opt === '2h' ||
                  opt === 'tonight' ||
                  opt === 'tomorrow'
                ) {
                  setDeadlineValue(toDatetimeLocalValue(computePresetDeadline(opt)));
                }
              }}
              disabled={lockCoreFields}
              ariaLabel={lang === 'zh' ? '選擇截止時間' : 'Select Deadline'}
            />

            {timeOption === 'custom_time' && (
              <input
                type="datetime-local"
                value={deadlineValue}
                min={toDatetimeLocalValue(new Date())}
                onChange={(e) => setDeadlineValue(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 font-mono focus:outline-none focus:ring-1 focus:ring-emerald-700 dark:focus:ring-emerald-500"
              />
            )}
          </fieldset>

          {/* Pricing & Payment Direction */}
          {category === 'lost_found' ? (
            <div className="p-3 bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-2xl flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <Wallet className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" />
              <span className="font-bold text-xs">
                {lang === 'zh' ? '失物招領：0 元免費互助' : 'Lost & Found: Free Mutual Aid (NT$ 0)'}
              </span>
            </div>
          ) : (
            <fieldset
              disabled={lockCoreFields}
              className="p-3.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200/90 dark:border-slate-700 rounded-2xl space-y-3 disabled:opacity-60"
            >
              <div className="flex items-center justify-between gap-2">
                <label className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1">
                  <Wallet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>{lang === 'zh' ? '價格與付款方向' : 'Price & Payment'}</span>
                </label>
                <div className="grid grid-cols-2 gap-1 bg-slate-200/70 dark:bg-slate-900 p-0.5 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setPriceType('free')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] whitespace-nowrap cursor-pointer transition-all ${
                      priceType === 'free'
                        ? 'bg-emerald-700 text-white font-bold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {lang === 'zh' ? '0 元免費' : 'Free'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPriceType('fixed')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] whitespace-nowrap cursor-pointer transition-all ${
                      priceType === 'fixed'
                        ? 'bg-slate-900 dark:bg-slate-600 text-white font-bold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {lang === 'zh' ? '自訂金額' : 'Paid'}
                  </button>
                </div>
              </div>

              {priceType === 'fixed' && (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-300 text-xs">
                      {lang === 'zh' ? '金額（新台幣）' : 'Amount (NTD)'}
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="font-bold font-mono text-slate-900 dark:text-slate-100">NT$</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max="50000"
                        value={rewardAmount}
                        onChange={(e) => setRewardAmount(Number(e.target.value))}
                        className="w-24 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg p-1.5 font-mono font-bold text-right text-slate-900 dark:text-slate-50"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPaymentDirection('creator_pays')}
                      className={`p-2 rounded-xl border text-center cursor-pointer text-[11px] whitespace-nowrap transition-all ${
                        paymentDirection === 'creator_pays'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-600 dark:border-emerald-500 text-emerald-950 dark:text-emerald-200 font-bold'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {lang === 'zh' ? '發布者付錢' : 'Creator Pays'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentDirection('accepter_pays')}
                      className={`p-2 rounded-xl border text-center cursor-pointer text-[11px] whitespace-nowrap transition-all ${
                        paymentDirection === 'accepter_pays'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-600 dark:border-emerald-500 text-emerald-950 dark:text-emerald-200 font-bold'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {lang === 'zh' ? '接單者付錢' : 'Accepter Pays'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cash_meetup')}
                      className={`p-2 rounded-xl border text-center cursor-pointer text-[11px] whitespace-nowrap transition-all ${
                        paymentMethod === 'cash_meetup'
                          ? 'bg-slate-900 dark:bg-emerald-700 text-white border-slate-900 font-bold'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {lang === 'zh' ? '💵 面交現金' : '💵 Cash'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('pre_transfer')}
                      className={`p-2 rounded-xl border text-center cursor-pointer text-[11px] whitespace-nowrap transition-all ${
                        paymentMethod === 'pre_transfer'
                          ? 'bg-slate-900 dark:bg-emerald-700 text-white border-slate-900 font-bold'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {lang === 'zh' ? '📲 轉帳付款' : '📲 Transfer'}
                    </button>
                  </div>

                  <input
                    type="text"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder={
                      lang === 'zh'
                        ? '收款帳號或面交備註 (選填)...'
                        : 'Payment note (Optional)...'
                    }
                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 focus:outline-none"
                  />
                </div>
              )}
            </fieldset>
          )}

          {/* #9 & #34: Concise Eligibility (限定宿舍／廁所) + Anonymous Toggle */}
          <div className="space-y-2.5 pt-1 border-t border-slate-100 dark:border-slate-800">
            <div className="p-3 bg-stone-50 dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 rounded-xl space-y-2">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-700 dark:text-slate-300 shrink-0" />
                <span className="font-bold text-slate-900 dark:text-slate-50 text-xs">
                  {t.femaleReminder}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    {
                      id: 'none' as SexRestriction,
                      zh: '全校開放',
                      en: 'Open',
                      disabled: false,
                    },
                    {
                      id: 'female' as SexRestriction,
                      zh: '限定女宿／女廁',
                      en: 'Female Dorm',
                      disabled: isMaleUser,
                    },
                    {
                      id: 'male' as SexRestriction,
                      zh: '限定男宿／男廁',
                      en: 'Male Dorm',
                      disabled: isFemaleUser,
                    },
                  ] as const
                ).map((opt) => {
                  const selected = sexRestriction === opt.id;
                  const disabled = lockCoreFields || opt.disabled;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleSelectSexRestriction(opt.id)}
                      className={`py-2 px-1.5 rounded-xl border text-[11px] whitespace-nowrap text-center transition-all ${
                        disabled
                          ? 'opacity-45 cursor-not-allowed bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
                          : selected
                            ? 'bg-slate-900 dark:bg-emerald-700 text-white border-slate-900 font-bold cursor-pointer'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 cursor-pointer'
                      }`}
                    >
                      {lang === 'zh' ? opt.zh : opt.en}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className={`flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl ${
                hasSexRestriction ? 'opacity-50' : ''
              }`}
            >
              <div className="flex items-center gap-2">
                <UserX className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                <span className="font-bold text-slate-900 dark:text-slate-50 text-xs">
                  {t.anonymousToggle}
                </span>
              </div>
              <input
                type="checkbox"
                disabled={lockCoreFields || hasSexRestriction}
                checked={effectiveAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="accent-slate-900 dark:accent-emerald-500 w-4 h-4 cursor-pointer disabled:cursor-not-allowed"
              />
            </div>
          </div>

          {/* Action Footer */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer text-xs"
            >
              {lang === 'zh' ? '取消' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50 text-xs flex items-center gap-1.5"
            >
              {isSubmitting ? (
                <span>{lang === 'zh' ? '儲存中...' : 'Saving...'}</span>
              ) : isEditing ? (
                <span>{lang === 'zh' ? '儲存變更' : 'Save Changes'}</span>
              ) : priceType === 'free' ? (
                <span>{t.publishFreeBtn}</span>
              ) : (
                <span>
                  {lang === 'zh'
                    ? `發布任務（NT$ ${rewardAmount}）`
                    : `Publish Task (NT$ ${rewardAmount})`}
                </span>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
