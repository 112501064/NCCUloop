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
} from '../utils/lbs';
import {
  X,
  MapPin,
  Clock,
  UserX,
  Wand2,
  Users,
  Minus,
  Plus,
  Wallet,
  Lock,
  AlertCircle,
} from 'lucide-react';
import { formatRemainingMinutes } from '../utils/formatters';
import { getCategoryMeta, normalizeToPrimaryCategory } from '../utils/categories';
import { CategoryWheelPicker } from './CategoryWheelPicker';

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

const PRESET_LOCATIONS = [
  { name: '總圖書館', zone: 'downhill' as CampusZone, lat: 24.9866, lng: 121.5766, isFemaleDorm: false, isMaleDorm: false },
  { name: '商學院', zone: 'downhill' as CampusZone, lat: 24.9866, lng: 121.5754, isFemaleDorm: false, isMaleDorm: false },
  { name: '達賢圖書館', zone: 'downhill' as CampusZone, lat: 24.9849, lng: 121.5727, isFemaleDorm: false, isMaleDorm: false },
  { name: '莊敬外舍', zone: 'dorms' as CampusZone, lat: 24.9888, lng: 121.5722, isFemaleDorm: true, isMaleDorm: false },
  { name: '莊敬一～三舍(女宿)', zone: 'dorms' as CampusZone, lat: 24.9872, lng: 121.5761, isFemaleDorm: true, isMaleDorm: false },
  { name: '自強十舍(女宿區)', zone: 'dorms' as CampusZone, lat: 24.9815, lng: 121.5812, isFemaleDorm: true, isMaleDorm: false },
  { name: '自強一～九舍(男宿)', zone: 'dorms' as CampusZone, lat: 24.9818, lng: 121.5810, isFemaleDorm: false, isMaleDorm: true },
  { name: '山下校門口', zone: 'downhill' as CampusZone, lat: 24.9877, lng: 121.5759, isFemaleDorm: false, isMaleDorm: false },
  { name: '麥側', zone: 'off_campus' as CampusZone, lat: 24.9881, lng: 121.5772, isFemaleDorm: false, isMaleDorm: false },
  { name: '綜院', zone: 'downhill' as CampusZone, lat: 24.9862, lng: 121.5755, isFemaleDorm: false, isMaleDorm: false },
  { name: '山上綜合大樓', zone: 'uphill' as CampusZone, lat: 24.9825, lng: 121.5795, isFemaleDorm: false, isMaleDorm: false },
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
  const [quotaCount, setQuotaCount] = useState<number>(1);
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

  // Sync form state when opening in Create or Edit mode
  useEffect(() => {
    if (!isOpen) return;
    if (editingPost) {
      setCategory(editingPost.category);
      setTitle(editingPost.title);
      setDescription(editingPost.description);
      setTitleEn(editingPost.titleEn || '');
      setDescriptionEn(editingPost.descriptionEn || '');
      setQuotaCount(editingPost.totalQuota ?? 1);
      const isPreset = PRESET_LOCATIONS.some((l) => l.name === editingPost.locationName);
      if (isPreset) {
        setIsCustomLoc(false);
        setSelectedLocName(editingPost.locationName);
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
      setIsAnonymous(initialRestriction !== 'none' ? false : Boolean(editingPost.isCreatorAnonymous));
    } else {
      setCategory('leftovers');
      setTitle('');
      setDescription('');
      setTitleEn('');
      setDescriptionEn('');
      setQuotaCount(1);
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

  const currentLocName = isCustomLoc
    ? customLocationName.trim() || '政大校園'
    : selectedLocName;

  // Enforce mandatory real-name ONLY when sexRestriction is female or male (and allow freely resetting to 'none')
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

  const handleSelectTimePreset = (preset: '30m' | '1h' | '2h' | 'tonight' | 'tomorrow') => {
    if (lockCoreFields) return;
    setTimeOption(preset);
    setDeadlineValue(toDatetimeLocalValue(computePresetDeadline(preset)));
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

  const handleAiRefine = () => {
    setIsRefining(true);
    setTimeout(() => {
      setIsRefining(false);
      const targetLoc = currentLocName;
      const currentTitle = title.trim();
      const currentDesc = description.trim();

      if (category === 'emergency') {
        if (!lockCoreFields) {
          setTitle(
            currentTitle
              ? `【校園急救】${currentTitle.replace(/【.*?】/g, '')}`
              : `【校園急救】${targetLoc} 急需物資支援`
          );
        }
        setDescription(
          currentDesc
            ? `【求助地點】${targetLoc}\n【急難說明】${currentDesc}`
            : `【求助地點】${targetLoc}\n【急難說明】現場急需備用物資支援，求好心政大同學協助送達！`
        );
      } else if (category === 'leftovers') {
        if (!lockCoreFields) {
          setTitle(
            currentTitle
              ? `【即時剩食】${currentTitle.replace(/【.*?】/g, '')}`
              : `【即時剩食】${targetLoc} 多出 ${quotaCount} 份餐點免費自取`
          );
        }
        setDescription(
          currentDesc
            ? `【取餐地點】${targetLoc}\n【餐點份數】共 ${quotaCount} 份\n【餐點資訊】${currentDesc}`
            : `【取餐地點】${targetLoc}\n【餐點份數】共 ${quotaCount} 份\n【惜食說明】活動剛結束多出乾淨餐點，歡迎政大同學免費自取！`
        );
      } else if (category === 'lost_found') {
        if (!lockCoreFields) {
          setTitle(
            currentTitle
              ? `【失物招領】${currentTitle.replace(/【.*?】/g, '')}`
              : `【失物招領】${targetLoc} 協尋／拾獲物品`
          );
        }
        setDescription(
          currentDesc
            ? `【發現／遺失地點】${targetLoc}\n【物品特徵】${currentDesc}\n【聯絡方式】請於聊天室確認細節歸還`
            : `【發現／遺失地點】${targetLoc}\n【物品特徵】請補充顏色、品牌或明顯外觀特徵，方便同學核對領回。`
        );
      } else {
        if (!lockCoreFields) {
          setTitle(
            currentTitle
              ? `【校園互助】${currentTitle.replace(/【.*?】/g, '')}`
              : `【校園互助】${targetLoc} 需求交流與面交`
          );
        }
        setDescription(
          currentDesc
            ? `【交涉地點】${targetLoc}\n【詳細內容】${currentDesc}`
            : `【交涉地點】${targetLoc}\n【詳細內容】校園物品或互助需求交流，歡迎私訊確認。`
        );
      }
    }, 300);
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
        ? PRESET_LOCATIONS.find((l) => l.name === selectedLocName)
        : undefined;
      const locName = currentLocName;
      const locZone: CampusZone = matchedPreset
        ? matchedPreset.zone
        : locName.includes('山上') || locName.includes('綜合大樓')
          ? 'uphill'
          : locName.includes('舍')
            ? 'dorms'
            : locName.includes('指南') || locName.includes('麥側')
              ? 'off_campus'
              : 'downhill';

      const locCoords = matchedPreset
        ? { lat: matchedPreset.lat, lng: matchedPreset.lng }
        : currentUser.currentCoordinates;

      const parsedDeadlineMs = new Date(deadlineValue).getTime();
      const expireAtMs =
        !Number.isNaN(parsedDeadlineMs) && parsedDeadlineMs > Date.now()
          ? parsedDeadlineMs
          : Date.now() + 120 * 60000;
      const mins = Math.max(5, Math.min(10080, Math.round((expireAtMs - Date.now()) / 60000)));
      const isQuotaCategory = category === 'leftovers' || category === 'group_buy';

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
        title:
          title.trim() ||
          (category === 'leftovers'
            ? `${locName} 多出 ${quotaCount} 份餐點歡迎自取`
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
          category === 'emergency'
            ? '#緊急求救'
            : category === 'leftovers'
              ? '#即時剩食'
              : category === 'lost_found'
                ? '#失物招領'
                : category === 'group_buy'
                  ? '#揪團'
                  : '#校園互助',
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
        totalQuota: isQuotaCategory ? quotaCount : 1,
        remainingQuota: isQuotaCategory ? quotaCount : 1,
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

  const showQuotaSelector = category === 'leftovers' || category === 'group_buy';
  const visiblePresetLocations = PRESET_LOCATIONS.filter((l) => {
    if (isMaleUser && l.isFemaleDorm) return false;
    if (isFemaleUser && l.isMaleDorm) return false;
    return true;
  });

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
              NCCU LOOP
            </div>
            <h3 className="text-base font-bold text-white mt-0.5">
              {isEditing ? t.editTitle : t.createTitle}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {lockCoreFields && (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-xl flex items-center gap-2 text-amber-950 dark:text-amber-200 font-semibold">
              <AlertCircle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
              <span>
                {lang === 'zh'
                  ? '已有同學接單，僅可修改補充說明（標題、地點、金額與截止時間已鎖定）。'
                  : 'An order is already active — only additional description details can be edited.'}
              </span>
            </div>
          )}

          {/* Category Picker Wheel (7 Core Categories) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-slate-700 dark:text-slate-200 font-bold">
                {lang === 'zh' ? '選擇任務分類' : 'Category'}
              </label>
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                {lang === 'zh' ? '滑動或點擊輪盤切換' : 'Scroll or tap to select'}
              </span>
            </div>
            <CategoryWheelPicker
              value={normalizeToPrimaryCategory(category)}
              onChange={(cat) => handleSelectCategory(cat)}
              disabled={lockCoreFields || isEditing}
              lang={lang}
            />
          </div>

          {/* Dynamic Multi-Quota Selector for Leftovers & Group Buy */}
          {showQuotaSelector && !isEditing && (
            <div className="p-3.5 bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                <div>
                  <span className="font-bold text-amber-950 dark:text-amber-200 block text-xs">
                    {lang === 'zh' ? '開放名額 / 份數' : 'Available Spots / Portions'}
                  </span>
                  <span className="text-[11px] text-amber-800 dark:text-amber-300">
                    {lang === 'zh'
                      ? '每有一位同學接單即減 1，名額歸零才下架'
                      : 'Each claim reserves 1 spot independently until 0 left'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setQuotaCount((q) => Math.max(1, q - 1))}
                  className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-200 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={quotaCount}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(20, Number(e.target.value) || 1));
                    setQuotaCount(val);
                  }}
                  className="w-10 text-center font-mono font-bold text-sm text-slate-900 dark:text-slate-50 bg-transparent focus:outline-none tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setQuotaCount((q) => Math.min(20, q + 1))}
                  className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-200 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Title Input */}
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

          {/* Content Description (Always editable for supplementary notes) */}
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

          {/* Location Picker */}
          <fieldset disabled={lockCoreFields} className="space-y-2 disabled:opacity-60">
            <div className="flex items-center justify-between">
              <label className="text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>{lang === 'zh' ? '面交／集合地點' : 'Campus Location'}</span>
              </label>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                {localizeLocationName(currentLocName, lang)}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {visiblePresetLocations.map((loc) => (
                <button
                  key={loc.name}
                  type="button"
                  onClick={() => {
                    setIsCustomLoc(false);
                    setSelectedLocName(loc.name);
                    if (loc.isFemaleDorm && !isMaleUser) {
                      setSexRestriction('female');
                      setIsAnonymous(false);
                    } else if (loc.isMaleDorm && !isFemaleUser) {
                      setSexRestriction('male');
                      setIsAnonymous(false);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl border text-xs cursor-pointer transition-all ${
                    !isCustomLoc && selectedLocName === loc.name
                      ? 'bg-slate-900 dark:bg-emerald-700 text-white border-slate-900 dark:border-emerald-700 font-bold shadow-2xs'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {localizeLocationName(loc.name, lang)}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setIsCustomLoc(true)}
                className={`px-3 py-1.5 rounded-xl border text-xs cursor-pointer transition-all ${
                  isCustomLoc
                    ? 'bg-emerald-700 text-white border-emerald-700 font-bold shadow-2xs'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                + {lang === 'zh' ? '自訂地點' : 'Custom'}
              </button>
            </div>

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

          {/* Deadline Picker */}
          <fieldset disabled={lockCoreFields} className="space-y-2 disabled:opacity-60">
            <label className="text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>{lang === 'zh' ? '截止時間設定' : 'Deadline'}</span>
            </label>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: '30m', zh: '+30分鐘', en: '+30m' },
                { id: '1h', zh: '+1小時', en: '+1h' },
                { id: '2h', zh: '+2小時', en: '+2h' },
                { id: 'tonight', zh: '今天晚上', en: 'Tonight' },
                { id: 'tomorrow', zh: '明天', en: 'Tomorrow' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    handleSelectTimePreset(
                      opt.id as '30m' | '1h' | '2h' | 'tonight' | 'tomorrow'
                    )
                  }
                  className={`px-3 py-1.5 rounded-full border text-xs cursor-pointer transition-all ${
                    timeOption === opt.id
                      ? 'bg-slate-900 dark:bg-emerald-700 text-white border-slate-900 dark:border-emerald-700 font-bold shadow-2xs'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {lang === 'zh' ? opt.zh : opt.en}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                {lang === 'zh' ? '精確截止時間：' : 'Exact Deadline:'}
              </span>
              <input
                type="datetime-local"
                value={deadlineValue}
                min={toDatetimeLocalValue(new Date())}
                onChange={(e) => {
                  setTimeOption('custom_time');
                  setDeadlineValue(e.target.value);
                }}
                className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 font-mono focus:outline-none focus:ring-1 focus:ring-emerald-700 dark:focus:ring-emerald-500"
              />
            </div>
          </fieldset>

          {/* Pricing & Payment Direction (Hidden & auto-free for Lost & Found) */}
          {category === 'lost_found' ? (
            <div className="p-3.5 bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-2xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                <Wallet className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" />
                <div>
                  <div className="font-bold text-xs text-slate-900 dark:text-slate-50">
                    {lang === 'zh'
                      ? '失物招領專屬設定：0 元免費互助'
                      : 'Lost & Found: Free Mutual Aid (NT$ 0)'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {lang === 'zh'
                      ? '已自動略過付款設定，請確實填寫物品特徵與政大地標即可發布。'
                      : 'Payment options hidden automatically — just describe the item & campus spot.'}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <fieldset
              disabled={lockCoreFields}
              className="p-3.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200/90 dark:border-slate-700 rounded-2xl space-y-3 disabled:opacity-60"
            >
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1">
                  <Wallet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>{lang === 'zh' ? '價格與交易付款方向' : 'Price & Payment Direction'}</span>
                </label>
                <div className="flex gap-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setPriceType('free')}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all ${
                      priceType === 'free'
                        ? 'bg-emerald-700 text-white font-bold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {lang === 'zh' ? '0 元免費互助' : 'Free Aid'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPriceType('fixed')}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all ${
                      priceType === 'fixed'
                        ? 'bg-slate-900 dark:bg-slate-600 text-white font-bold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {lang === 'zh' ? '自訂金額' : 'Paid'}
                  </button>
                </div>
              </div>

              {priceType === 'fixed' ? (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300 text-xs">
                    {lang === 'zh' ? '金額（新台幣）：' : 'Amount (NTD):'}
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="font-bold font-mono text-slate-900 dark:text-slate-100">NT$</span>
                    <input
                      type="number"
                      min="1"
                      max="10000"
                      value={rewardAmount}
                      onChange={(e) => setRewardAmount(Number(e.target.value))}
                      className="w-24 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg p-1.5 font-mono font-bold text-right text-slate-900 dark:text-slate-50"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                    {lang === 'zh' ? '誰付款、誰收款（交易方向）：' : 'Who Pays Whom:'}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPaymentDirection('creator_pays')}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer text-xs transition-all ${
                        paymentDirection === 'creator_pays'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-600 dark:border-emerald-500 text-emerald-950 dark:text-emerald-200 font-bold shadow-2xs'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      <div>🙋 {lang === 'zh' ? '發布者付錢請人幫忙' : 'Creator Pays Accepter'}</div>
                      <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                        {lang === 'zh' ? '例：徵代買、徵家教、徵求物資' : 'e.g. Errands, Tutoring'}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentDirection('accepter_pays')}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer text-xs transition-all ${
                        paymentDirection === 'accepter_pays'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-600 dark:border-emerald-500 text-emerald-950 dark:text-emerald-200 font-bold shadow-2xs'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      <div>🛍️ {lang === 'zh' ? '接單者付錢購買/領取' : 'Accepter Pays Creator'}</div>
                      <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                        {lang === 'zh' ? '例：二手出清、團購分售、有償剩食' : 'e.g. Resale, Group Buy'}
                      </div>
                    </button>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">
                    {lang === 'zh' ? '交易付款方式：' : 'Payment Method:'}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cash_meetup')}
                      className={`p-2 rounded-xl border text-left cursor-pointer text-xs transition-all ${
                        paymentMethod === 'cash_meetup'
                          ? 'bg-slate-900 dark:bg-emerald-700 text-white border-slate-900 dark:border-emerald-700 font-bold shadow-2xs'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      💵 {lang === 'zh' ? '面交現金' : 'Cash at Meetup'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('pre_transfer')}
                      className={`p-2 rounded-xl border text-left cursor-pointer text-xs transition-all ${
                        paymentMethod === 'pre_transfer'
                          ? 'bg-slate-900 dark:bg-emerald-700 text-white border-slate-900 dark:border-emerald-700 font-bold shadow-2xs'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      📲 {lang === 'zh' ? '轉帳（街口 / 台灣 Pay / Line Pay）' : 'Transfer (JKOPAY / Line Pay)'}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-slate-600 dark:text-slate-300 font-medium block mb-1">
                    {lang === 'zh' ? '收款帳號或面交備註 (選填)' : 'Payment Note (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder={
                      lang === 'zh'
                        ? '例：街口帳號 901234567 / 現場掃 Line Pay...'
                        : 'e.g. JKOPAY ID / Line Pay QR at meetup...'
                    }
                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-emerald-500"
                  />
                </div>
              </div>
              ) : (
                <div className="text-xs text-emerald-900 dark:text-emerald-200 bg-emerald-50/80 dark:bg-emerald-950/50 p-2.5 rounded-xl border border-emerald-200/80 dark:border-emerald-800">
                  ❤️{' '}
                  {lang === 'zh'
                    ? '本任務為 0 元免費互助/贈送，面交後雙方確認完成即可！'
                    : 'Free mutual aid — no payment needed!'}
                </div>
              )}
            </fieldset>
          )}

          {/* Bidirectional Sex Restriction (Neutral Styling) + Anonymous Toggle */}
          <div className="space-y-2.5 pt-1 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              {lang === 'zh' ? '安全規範與接單對象設定' : 'Safety & Eligibility Settings'}
            </span>

            <div className="p-3 bg-stone-50 dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 rounded-xl space-y-2">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-700 dark:text-slate-300 shrink-0" />
                <div>
                  <span className="font-bold text-slate-900 dark:text-slate-50 block text-xs">
                    {t.femaleReminder}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'zh'
                      ? '選擇對象限制可即時過濾大廳顯示，編輯時亦可隨時改回「不限」'
                      : 'Controls campus visibility; can be switched back to Open to All when editing'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                {(
                  [
                    {
                      id: 'none' as SexRestriction,
                      zh: '不限（全校開放）',
                      en: 'Open to All',
                      disabled: false,
                    },
                    {
                      id: 'female' as SexRestriction,
                      zh: '限生理女接單（女宿安全規範）',
                      en: 'Female Only (Dorm Safety)',
                      disabled: isMaleUser,
                    },
                    {
                      id: 'male' as SexRestriction,
                      zh: '限生理男接單（男宿安全規範）',
                      en: 'Male Only (Dorm Safety)',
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
                      className={`p-2 rounded-xl border text-[11px] text-left transition-all flex items-center gap-1.5 ${
                        disabled
                          ? 'opacity-45 cursor-not-allowed bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500'
                          : selected
                            ? 'bg-slate-900 dark:bg-emerald-700 text-white border-slate-900 dark:border-emerald-700 font-bold shadow-2xs cursor-pointer'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer'
                      }`}
                    >
                      {opt.id !== 'none' && (
                        <Lock
                          className={`w-3 h-3 shrink-0 ${
                            selected ? 'text-emerald-400 dark:text-emerald-200' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        />
                      )}
                      <span className="leading-snug">{lang === 'zh' ? opt.zh : opt.en}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {hasSexRestriction && (
              <div className="p-2.5 bg-stone-100 dark:bg-slate-800 border border-stone-300 dark:border-slate-700 rounded-xl text-[11px] text-slate-800 dark:text-slate-200 font-semibold flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300 shrink-0" />
                <span>{t.femaleLockNotice}</span>
              </div>
            )}

            <div
              className={`flex items-center justify-between p-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl ${
                hasSexRestriction ? 'opacity-50' : ''
              }`}
            >
              <div className="flex items-center gap-2">
                <UserX className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                <div>
                  <span className="font-bold text-slate-900 dark:text-slate-50 block text-xs">
                    {t.anonymousToggle}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {hasSexRestriction
                      ? lang === 'zh'
                        ? '宿區實名限制任務已強制關閉匿名（改回「不限」即可恢復）'
                        : 'Disabled for sex-restricted tasks (switch back to Open to All to enable)'
                      : lang === 'zh'
                        ? '卡片將隱藏您的暱稱並顯示「🛡️ 匿名防護中」'
                        : 'Masks your nickname on the lobby card'}
                  </span>
                </div>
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
