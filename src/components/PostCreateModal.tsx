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
  MutualDirection,
} from '../types';
import { I18N } from '../data/i18n';
import { getEffectiveMutualDirection } from '../config/appConfig';
import {
  isFemaleDormLocationName,
  isMaleDormLocationName,
  localizeLocationName,
  NCCU_LANDMARKS,
  resolveLandmarkCoordinates,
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
  Minus,
  Plus,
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

const TUTOR_THRESHOLD_PRESETS: { id: string; zh: string; en: string }[] = [
  { id: '', zh: '不限門檻', en: 'No Threshold' },
  { id: '多益 TOEIC 750+', zh: '多益 TOEIC 750+', en: 'TOEIC 750+' },
  { id: '多益 TOEIC 850+', zh: '多益 TOEIC 850+', en: 'TOEIC 850+' },
  { id: '多益 TOEIC 900+', zh: '多益 TOEIC 900+', en: 'TOEIC 900+' },
  { id: '雅思 IELTS 6.5+', zh: '雅思 IELTS 6.5+', en: 'IELTS 6.5+' },
  { id: '雅思 IELTS 7.0+', zh: '雅思 IELTS 7.0+', en: 'IELTS 7.0+' },
  { id: '學測前標／頂標', zh: '學測前標／頂標', en: 'GSAT High / Top Benchmark' },
  { id: '修過該科且成績 85+', zh: '修過該科且成績 85+', en: 'Course Passed (85+)' },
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
  const [mutualDirection, setMutualDirection] = useState<MutualDirection>('offering_help');
  const [mutualDirectionTouched, setMutualDirectionTouched] = useState<boolean>(false);
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [titleEn, setTitleEn] = useState<string>('');
  const [descriptionEn, setDescriptionEn] = useState<string>('');
  const [tutorThreshold, setTutorThreshold] = useState<string>('');
  const [isCustomTutorThreshold, setIsCustomTutorThreshold] = useState<boolean>(false);
  const [quotaInput, setQuotaInput] = useState<string>('1');
  const [remainingQuotaInput, setRemainingQuotaInput] = useState<string>('1');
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
  const [aiPolishNotice, setAiPolishNotice] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // #38 & Part 2: Dual-Track Link / Post Auto-Fill
  const [showLinkImport, setShowLinkImport] = useState<boolean>(false);
  const [linkImportInput, setLinkImportInput] = useState<string>('');
  const [requiresManualPaste, setRequiresManualPaste] = useState<boolean>(false);
  const [manualPostText, setManualPostText] = useState<string>('');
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
    setRequiresManualPaste(false);
    setManualPostText('');
    setLinkParseStatus('');
    setAiPolishNotice('');
    if (editingPost) {
      setCategory(editingPost.category);
      setMutualDirection(getEffectiveMutualDirection(editingPost));
      setMutualDirectionTouched(true);
      setTitle(editingPost.title);
      setDescription(editingPost.description);
      setTitleEn(editingPost.titleEn || '');
      setDescriptionEn(editingPost.descriptionEn || '');
      const initialThreshold = editingPost.tutorThreshold || '';
      setTutorThreshold(initialThreshold);
      setIsCustomTutorThreshold(
        Boolean(initialThreshold && !TUTOR_THRESHOLD_PRESETS.some((p) => p.id === initialThreshold))
      );
      setQuotaInput(String(editingPost.totalQuota ?? 1));
      setRemainingQuotaInput(
        String(editingPost.remainingQuota ?? editingPost.totalQuota ?? 1)
      );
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
      setMutualDirection(getEffectiveMutualDirection({ category: 'leftovers' }));
      setMutualDirectionTouched(false);
      setTitle('');
      setDescription('');
      setTitleEn('');
      setDescriptionEn('');
      setTutorThreshold('');
      setIsCustomTutorThreshold(false);
      setQuotaInput('1');
      setRemainingQuotaInput('1');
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
  const parsedRemainingQuota = Math.max(
    0,
    Math.min(999, parseInt(remainingQuotaInput || '0', 10) || 0)
  );

  const currentLocName = isCustomLoc
    ? customLocationName.trim() || '政大校園'
    : selectedLocName;

  const hasSexRestriction = sexRestriction !== 'none';
  const effectiveAnonymous = hasSexRestriction ? false : isAnonymous;

  const handleSelectCategory = (newCat: PostCategory) => {
    if (lockCoreFields) return;
    setCategory(newCat);
    if (!mutualDirectionTouched) {
      setMutualDirection(getEffectiveMutualDirection({ category: newCat }));
    }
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

  // Dual-Track FB / Dcard Link & Text Import with Gemini Structured Outputs
  const runParseLinkImport = async (overridePastedText?: string) => {
    const primaryInput = linkImportInput.trim();
    const pasted = (overridePastedText ?? manualPostText).trim();
    if ((!primaryInput && !pasted) || isParsingLink) return;

    setIsParsingLink(true);
    setLinkParseStatus('');
    try {
      const res = await fetch('/api/tasks/parse-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: primaryInput,
          pastedText: pasted || undefined,
          lang,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        requiresManualPaste?: boolean;
        blockedPlatform?: 'facebook' | 'dcard' | 'generic';
        category?: PrimaryTaskCategory;
        title?: string;
        location?: string;
        deadline?: string;
        price?: number;
        description?: string;
        quotaCount?: number;
        mutualDirection?: MutualDirection;
        tutorThreshold?: string;
        error?: string;
      };

      if (res.ok && data.requiresManualPaste) {
        setRequiresManualPaste(true);
        setLinkParseStatus('');
        return;
      }

      if (!res.ok || data.error) {
        setRequiresManualPaste(true);
        setLinkParseStatus(
          lang === 'zh'
            ? '暫時無法自動連線解析，請直接貼上貼文內文或手動確認表單欄位。'
            : 'Unable to parse automatically right now; please paste post text directly.'
        );
        return;
      }

      if (data.category) handleSelectCategory(data.category);
      if (data.mutualDirection === 'seeking_help' || data.mutualDirection === 'offering_help') {
        setMutualDirection(data.mutualDirection);
        setMutualDirectionTouched(true);
      }
      if (data.title) setTitle(data.title);
      if (data.description) setDescription(data.description);
      if (data.tutorThreshold) {
        setTutorThreshold(data.tutorThreshold);
        setIsCustomTutorThreshold(
          !TUTOR_THRESHOLD_PRESETS.some((p) => p.id === data.tutorThreshold)
        );
      }
      if (typeof data.quotaCount === 'number' && data.quotaCount >= 1) {
        setQuotaInput(String(data.quotaCount));
      }

      if (data.category !== 'lost_found') {
        if (typeof data.price === 'number' && data.price > 0) {
          setPriceType('fixed');
          setRewardAmount(data.price);
        } else {
          setPriceType('free');
        }
      }

      if (data.location) {
        const cleanTarget = data.location.trim();
        const matched = visiblePresetLocations.find(
          (l) =>
            l.name === cleanTarget ||
            cleanTarget.includes(l.name) ||
            l.name.includes(cleanTarget)
        );
        if (matched) {
          setIsCustomLoc(false);
          setSelectedLocName(matched.name);
          setCustomLocationName('');
          if (matched.isFemaleDorm && !isMaleUser) {
            setSexRestriction('female');
            setIsAnonymous(false);
          } else if (matched.isMaleDorm && !isFemaleUser) {
            setSexRestriction('male');
            setIsAnonymous(false);
          }
        } else if (
          !(isMaleUser && isFemaleDormLocationName(cleanTarget)) &&
          !(isFemaleUser && isMaleDormLocationName(cleanTarget))
        ) {
          setIsCustomLoc(true);
          setCustomLocationName(cleanTarget);
        }
      }

      if (data.deadline && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(data.deadline)) {
        setTimeOption('custom_time');
        setDeadlineValue(data.deadline);
      }

      setRequiresManualPaste(false);
      setManualPostText('');
      setShowLinkImport(false);
      setLinkParseStatus(
        lang === 'zh'
          ? '✨ AI 已自動填入表單欄位，送出前請確認地點與截止時間！'
          : '✨ Form auto-filled by AI! Please review location and deadline before publishing.'
      );
    } catch {
      setRequiresManualPaste(true);
      setLinkParseStatus(
        lang === 'zh'
          ? '解析連線逾時或中斷，請貼上貼文全文再試一次。'
          : 'Connection timed out; please paste the post body and try again.'
      );
    } finally {
      setIsParsingLink(false);
    }
  };

  // In-place AI Polish with Immutable Fact Anchors
  const handleAiRefine = async () => {
    if (isRefining) return;
    setIsRefining(true);
    setAiPolishNotice('');
    try {
      const effectivePriceType = category === 'lost_found' ? 'free' : priceType;
      const effectiveReward = effectivePriceType === 'free' ? 0 : Number(rewardAmount);
      const res = await fetch('/api/tasks/polish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          category,
          categoryLabel: getCategoryMeta(category).labelZh,
          mutualDirection,
          locationName: currentLocName,
          deadline: deadlineValue,
          priceType: effectivePriceType,
          rewardAmount: effectiveReward,
          quotaCount: category === 'emergency' || category === 'lost_found' ? 1 : parsedQuota,
          tutorThreshold: category === 'tutor' ? tutorThreshold : '',
          lang,
        }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { title?: string; description?: string };
      if (!data.title && !data.description) {
        throw new Error('empty');
      }
      if (data.title && !lockCoreFields) setTitle(data.title);
      if (data.description) setDescription(data.description);
    } catch {
      setAiPolishNotice(
        lang === 'zh'
          ? 'AI 潤飾暫時忙碌，已完整保留您原本輸入的內容。'
          : 'AI polish is temporarily busy; your original draft has been preserved.'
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
          const canEditQuota = editingPost.category !== 'emergency' && editingPost.category !== 'lost_found';
          const editLockUpdates: Partial<PostItem> = {
            description: description.trim() || editingPost.description,
          };
          if (canEditQuota) {
            editLockUpdates.remainingQuota = parsedRemainingQuota;
            editLockUpdates.totalQuota = Math.max(
              editingPost.totalQuota ?? 1,
              parsedRemainingQuota
            );
            if (parsedRemainingQuota === 0) {
              editLockUpdates.status = 'closed';
            } else if (editingPost.status === 'closed') {
              editLockUpdates.status = 'open';
            }
          }
          await onUpdatePost(editingPost.id, editLockUpdates);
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

      const locCoords = resolveLandmarkCoordinates(
        locName,
        isEditing ? editingPost?.locationCoordinates : undefined
      );

      const parsedDeadlineMs = new Date(deadlineValue).getTime();
      const expireAtMs =
        !Number.isNaN(parsedDeadlineMs) && parsedDeadlineMs > Date.now()
          ? parsedDeadlineMs
          : Date.now() + 120 * 60000;
      const mins = Math.max(5, Math.min(10080, Math.round((expireAtMs - Date.now()) / 60000)));
      const finalQuota = category === 'emergency' || category === 'lost_found' ? 1 : parsedQuota;
      const nextRemaining = isEditing
        ? category === 'emergency' || category === 'lost_found'
          ? editingPost?.remainingQuota ?? 1
          : parsedRemainingQuota
        : finalQuota;
      const nextTotalQuota = isEditing
        ? Math.max(editingPost?.totalQuota ?? finalQuota, nextRemaining)
        : finalQuota;
      const nextStatus: PostItem['status'] =
        isEditing && nextRemaining === 0
          ? 'closed'
          : isEditing && editingPost?.status === 'closed' && nextRemaining > 0
            ? 'open'
            : 'open';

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
        mutualDirection,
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
        totalQuota: nextTotalQuota,
        remainingQuota: nextRemaining,
        claimedByUserIds: isEditing ? editingPost?.claimedByUserIds || [] : [],
        timeOption,
        remainingMinutes: mins,
        timeRemainingText: formatRemainingMinutes(mins, lang),
        status: nextStatus,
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

  // Wheel Picker Options (#14 & #8)
  const locationWheelOptions: WheelPickerOption<string>[] = [
    ...visiblePresetLocations.map((loc) => ({
      id: loc.name,
      label: localizeLocationName(loc.name, lang),
      icon: <MapPin className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />,
    })),
    {
      id: '__custom__',
      label: lang === 'zh' ? '自填校園／指南路地點' : 'Custom Campus Location',
      icon: <MapPin className="w-4 h-4 text-slate-400 shrink-0" />,
    },
  ];

  const tutorThresholdWheelOptions: WheelPickerOption<string>[] = [
    ...TUTOR_THRESHOLD_PRESETS.map((preset) => ({
      id: preset.id,
      label: lang === 'zh' ? preset.zh : preset.en,
      icon: (
        <GraduationCap
          className={`w-4 h-4 shrink-0 ${
            preset.id === ''
              ? 'text-slate-400 dark:text-slate-500'
              : 'text-sky-500 dark:text-sky-400'
          }`}
        />
      ),
    })),
    ...(tutorThreshold && !TUTOR_THRESHOLD_PRESETS.some((p) => p.id === tutorThreshold)
      ? [
          {
            id: '__custom__',
            label: lang === 'zh' ? '✏️ 自訂條件' : '✏️ Custom Threshold',
            icon: <GraduationCap className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />,
          },
        ]
      : [
          {
            id: '__custom__',
            label: lang === 'zh' ? '✏️ 自訂條件' : '✏️ Custom Threshold',
            icon: <GraduationCap className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />,
          },
        ]),
  ];

  const deadlineWheelOptions: WheelPickerOption<TimeOption>[] = [
    { id: '30m', label: lang === 'zh' ? '+30 分鐘' : '+30 mins', icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" /> },
    { id: '1h', label: lang === 'zh' ? '+1 小時' : '+1 hour', icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" /> },
    { id: '2h', label: lang === 'zh' ? '+2 小時' : '+2 hours', icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" /> },
    { id: 'tonight', label: lang === 'zh' ? '今天晚上 22:00' : 'Tonight 22:00', icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" /> },
    { id: 'tomorrow', label: lang === 'zh' ? '明天下午 18:00' : 'Tomorrow 18:00', icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" /> },
    { id: 'custom_time', label: lang === 'zh' ? '自訂精確時間' : 'Custom Time', icon: <Clock className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" /> },
  ];

  const visibleSexOptions: { id: SexRestriction; zh: string; en: string }[] = [
    { id: 'none', zh: '不限性別', en: 'Open to All' },
    ...(isFemaleUser
      ? [{ id: 'female' as SexRestriction, zh: '限生理女（宿舍／廁所任務）', en: 'Female Only (Dorm/Restroom)' }]
      : isMaleUser
        ? [{ id: 'male' as SexRestriction, zh: '限生理男（宿舍／廁所任務）', en: 'Male Only (Dorm/Restroom)' }]
        : []),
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
        <div className="px-6 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-4 border-b border-white/10 flex items-center justify-between shrink-0 bg-slate-900/90 dark:bg-slate-950/90 backdrop-blur-md text-white">
          <div>
            <div className="text-[10px] font-mono text-sky-400 font-bold uppercase tracking-wider">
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
                  ? '已有同學接單，僅可修改補充說明與剩餘數量。'
                  : 'Order active — only description & remaining quota can be edited.'}
              </span>
            </div>
          )}

          {/* #38 & Part 2: Dual-Track FB 交流版 / Dcard Link & Text Auto-Fill */}
          {!isEditing && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-900/70 p-3 space-y-2.5">
              <button
                type="button"
                onClick={() => setShowLinkImport((v) => !v)}
                className="w-full flex items-center justify-between gap-2 text-left font-bold text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>
                    {lang === 'zh'
                      ? '🔗 貼上 FB 交流版 / Dcard 連結或內文'
                      : '🔗 Auto-Fill from FB / Dcard Link or Text'}
                  </span>
                </span>
                <span className="text-[11px] text-sky-600 dark:text-sky-400">
                  {showLinkImport ? '▲' : '▼'}
                </span>
              </button>

              {showLinkImport && (
                <div className="space-y-2.5 pt-1">
                  <textarea
                    rows={2}
                    value={linkImportInput}
                    onChange={(e) => {
                      setLinkImportInput(e.target.value);
                      if (requiresManualPaste) setRequiresManualPaste(false);
                    }}
                    placeholder={
                      lang === 'zh'
                        ? '貼上 facebook.com / dcard.tw 網址，或直接貼上整篇貼文文字...'
                        : 'Paste facebook.com / dcard.tw URL or full post text...'
                    }
                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500"
                  />

                  {!requiresManualPaste && (
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={!linkImportInput.trim() || isParsingLink}
                        onClick={() => runParseLinkImport()}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 dark:bg-sky-500 dark:hover:bg-sky-400 disabled:opacity-40 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {isParsingLink && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>{lang === 'zh' ? 'AI 自動填入' : 'AI Auto-Fill'}</span>
                      </button>
                    </div>
                  )}

                  {requiresManualPaste && (
                    <div className="rounded-xl bg-sky-50/85 dark:bg-sky-500/15 border border-sky-200/80 dark:border-sky-400/30 p-3 space-y-2">
                      <p className="text-[11px] font-semibold text-sky-900 dark:text-sky-100 leading-relaxed">
                        {lang === 'zh'
                          ? '🔒 由於 FB 交流版／Dcard 隱私權限限制，請直接全選複製該篇貼文內文貼在下方，AI 將立即為您填入表單'
                          : '🔒 Due to FB Group / Dcard privacy limits, please copy & paste the full post text below and AI will auto-fill the form immediately.'}
                      </p>
                      <textarea
                        rows={5}
                        autoFocus
                        value={manualPostText}
                        onChange={(e) => setManualPostText(e.target.value)}
                        onPaste={(e) => {
                          const pasted = e.clipboardData?.getData('text')?.trim();
                          if (pasted && pasted.length >= 8) {
                            setManualPostText(pasted);
                            setTimeout(() => {
                              void runParseLinkImport(pasted);
                            }, 50);
                          }
                        }}
                        placeholder={
                          lang === 'zh'
                            ? '在此貼上完整貼文內文（貼上後將立即解析，或點擊下方按鈕）...'
                            : 'Paste full post body here...'
                        }
                        className="w-full bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-500/40 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500 leading-relaxed"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={!manualPostText.trim() || isParsingLink}
                          onClick={() => runParseLinkImport()}
                          className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 dark:bg-sky-500 dark:hover:bg-sky-400 disabled:opacity-40 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {isParsingLink && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>
                            {isParsingLink
                              ? lang === 'zh'
                                ? 'AI 解析填入中...'
                                : 'Parsing...'
                              : lang === 'zh'
                                ? 'AI 立即填入表單'
                                : 'Parse & Fill Form'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {linkParseStatus && (
                <p className="text-[11px] text-sky-600 dark:text-sky-400 font-medium">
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

          {/* #6: Mutual Aid Direction Selector */}
          <fieldset disabled={lockCoreFields} className="space-y-1.5 disabled:opacity-60">
            <label className="block text-slate-700 dark:text-slate-200 font-bold">
              {lang === 'zh' ? '互助方向' : 'Mutual Aid Direction'}
            </label>
            <div className="w-full grid grid-cols-2 gap-1.5">
              {(
                [
                  {
                    id: 'seeking_help' as const,
                    zh: '🙋 我要求助（徵求協助）',
                    en: '🙋 Seeking Help',
                  },
                  {
                    id: 'offering_help' as const,
                    zh: '🤝 我提供資源／服務',
                    en: '🤝 Offering Aid / Item',
                  },
                ] as const
              ).map((dirOpt) => {
                const selected = mutualDirection === dirOpt.id;
                return (
                  <button
                    key={dirOpt.id}
                    type="button"
                    onClick={() => {
                      if (lockCoreFields) return;
                      setMutualDirection(dirOpt.id);
                      setMutualDirectionTouched(true);
                    }}
                    className={`min-h-[40px] px-2.5 py-2 rounded-xl border text-[11px] whitespace-nowrap text-center transition-all cursor-pointer ${
                      selected
                        ? 'bg-sky-50/80 dark:bg-sky-500/20 border-sky-400 dark:border-sky-400/50 text-sky-700 dark:text-sky-300 font-bold shadow-2xs'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-300'
                    }`}
                  >
                    {lang === 'zh' ? dirOpt.zh : dirOpt.en}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* #8: Tutor Threshold Wheel Picker (No Pills / Chips) */}
          {category === 'tutor' && (
            <div className="p-3.5 bg-sky-50/80 dark:bg-sky-500/15 border border-sky-200/70 dark:border-sky-400/30 rounded-2xl space-y-2">
              <label className="text-xs font-bold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>{lang === 'zh' ? '家教／伴讀門檻條件 (選填)' : 'Tutor Threshold (Optional)'}</span>
              </label>
              <WheelPicker
                options={tutorThresholdWheelOptions}
                value={isCustomTutorThreshold ? '__custom__' : tutorThreshold}
                onChange={(val) => {
                  if (val === '__custom__') {
                    setIsCustomTutorThreshold(true);
                    if (TUTOR_THRESHOLD_PRESETS.some((p) => p.id === tutorThreshold)) {
                      setTutorThreshold('');
                    }
                  } else {
                    setIsCustomTutorThreshold(false);
                    setTutorThreshold(val);
                  }
                }}
                disabled={lockCoreFields}
                ariaLabel={lang === 'zh' ? '選擇家教或伴讀門檻' : 'Select Tutor Threshold'}
              />
              {isCustomTutorThreshold && (
                <input
                  type="text"
                  maxLength={80}
                  disabled={lockCoreFields}
                  value={tutorThreshold}
                  onChange={(e) => setTutorThreshold(e.target.value)}
                  placeholder={
                    lang === 'zh'
                      ? '例如：修過微積分甲且 A+、日文 N2 檢定合格'
                      : 'e.g. Calculus A+ or JLPT N2'
                  }
                  className="w-full min-h-[40px] bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-slate-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:opacity-60"
                />
              )}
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

          {/* #12: Manual Remaining Quota Stepper in Edit Mode */}
          {showQuotaField && isEditing && (
            <div className="p-3.5 bg-sky-50/80 dark:bg-sky-500/15 border border-sky-200/70 dark:border-sky-400/30 rounded-2xl space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Users className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span className="font-bold text-slate-900 dark:text-slate-100 text-xs whitespace-nowrap">
                    {lang === 'zh' ? '✏️ 調整剩餘數量' : '✏️ Remaining Spots'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label={lang === 'zh' ? '減少剩餘數量' : 'Decrease remaining quota'}
                    onClick={() =>
                      setRemainingQuotaInput(String(Math.max(0, parsedRemainingQuota - 1)))
                    }
                    className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-500/40 text-slate-700 dark:text-slate-200 hover:bg-sky-100 dark:hover:bg-sky-500/20 flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={remainingQuotaInput}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/[^0-9]/g, '');
                      setRemainingQuotaInput(digitsOnly.slice(0, 3));
                    }}
                    onBlur={() => {
                      if (remainingQuotaInput === '') {
                        setRemainingQuotaInput('0');
                      }
                    }}
                    className="w-16 min-h-[36px] bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-500/40 rounded-xl px-2 py-1 text-center font-mono font-bold text-sm text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500 tabular-nums"
                  />
                  <button
                    type="button"
                    aria-label={lang === 'zh' ? '增加剩餘數量' : 'Increase remaining quota'}
                    onClick={() =>
                      setRemainingQuotaInput(String(Math.min(999, parsedRemainingQuota + 1)))
                    }
                    className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-500/40 text-slate-700 dark:text-slate-200 hover:bg-sky-100 dark:hover:bg-sky-500/20 flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {parsedRemainingQuota === 0
                  ? lang === 'zh'
                    ? '剩餘數量為 0 時，儲存後將自動從大廳下架。'
                    : 'Setting remaining spots to 0 automatically removes this task from the lobby.'
                  : editingPost?.status === 'closed'
                    ? lang === 'zh'
                      ? '將剩餘數量調大於 0 後，儲存將自動重新上架至大廳。'
                      : 'Increasing spots above 0 will automatically reopen this task in the lobby.'
                    : lang === 'zh'
                      ? '可直接增減或輸入目前仍可接單的剩餘名額。'
                      : 'Adjust remaining open spots directly.'}
              </p>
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
                className="flex items-center gap-1 text-[11px] font-bold text-sky-700 dark:text-sky-300 bg-sky-50/80 dark:bg-sky-500/20 hover:bg-sky-100 dark:hover:bg-sky-500/30 border border-sky-200/80 dark:border-sky-400/30 px-2.5 py-1 rounded-lg transition-all cursor-pointer"
              >
                {isRefining ? (
                  <>
                    <div className="w-3 h-3 border-2 border-sky-500 dark:border-sky-400 border-t-transparent rounded-full animate-spin" />
                    <span>{t.aiRefining}</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-3 h-3 text-sky-500 dark:text-sky-400" />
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
              className="w-full bg-slate-50 dark:bg-slate-800 disabled:opacity-60 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:focus:ring-sky-400"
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
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:focus:ring-sky-400 leading-relaxed font-sans"
            />
            {aiPolishNotice && (
              <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                {aiPolishNotice}
              </p>
            )}
          </div>

          {/* #14: Meetup Location Wheel Picker */}
          <fieldset disabled={lockCoreFields} className="space-y-2 disabled:opacity-60">
            <label className="text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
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
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:focus:ring-sky-400"
              />
            )}
          </fieldset>

          {/* #14: Deadline Wheel Picker */}
          <fieldset disabled={lockCoreFields} className="space-y-2 disabled:opacity-60">
            <label className="text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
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
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 font-mono focus:outline-none focus:ring-1 focus:ring-sky-500 dark:focus:ring-sky-400"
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
                  <Wallet className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
                  <span>{lang === 'zh' ? '價格與付款方向' : 'Price & Payment'}</span>
                </label>
                <div className="grid grid-cols-2 gap-1 bg-slate-200/70 dark:bg-slate-900 p-0.5 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setPriceType('free')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] whitespace-nowrap cursor-pointer transition-all ${
                      priceType === 'free'
                        ? 'bg-sky-500 text-white font-bold shadow-2xs'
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
                        ? 'bg-sky-500 text-white font-bold shadow-2xs'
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
                          ? 'bg-sky-50/80 dark:bg-sky-500/20 border-sky-400 dark:border-sky-400/50 text-sky-800 dark:text-sky-200 font-bold'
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
                          ? 'bg-sky-50/80 dark:bg-sky-500/20 border-sky-400 dark:border-sky-400/50 text-sky-800 dark:text-sky-200 font-bold'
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
                          ? 'bg-sky-500 text-white border-sky-500 font-bold'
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
                          ? 'bg-sky-500 text-white border-sky-500 font-bold'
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

          {/* #10: Hide Opposite-Sex Restriction Option + Anonymous Toggle */}
          <div className="space-y-2.5 pt-1 border-t border-slate-100 dark:border-slate-800">
            <div className="p-3 bg-stone-50 dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 rounded-xl space-y-2">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-700 dark:text-slate-300 shrink-0" />
                <span className="font-bold text-slate-900 dark:text-slate-50 text-xs">
                  {t.femaleReminder}
                </span>
              </div>

              <div
                className={`grid gap-1.5 ${
                  visibleSexOptions.length === 2 ? 'grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {visibleSexOptions.map((opt) => {
                  const selected = sexRestriction === opt.id;
                  const disabled = lockCoreFields;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleSelectSexRestriction(opt.id)}
                      className={`py-2 px-2 rounded-xl border text-[11px] whitespace-nowrap text-center transition-all ${
                        disabled
                          ? 'opacity-45 cursor-not-allowed bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
                          : selected
                            ? 'bg-sky-500 text-white border-sky-500 font-bold cursor-pointer shadow-2xs'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 cursor-pointer hover:border-sky-300'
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
                className="accent-sky-500 w-4 h-4 cursor-pointer disabled:cursor-not-allowed"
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
              className="px-5 py-2.5 bg-sky-500 hover:bg-sky-600 dark:bg-sky-500 dark:hover:bg-sky-400 text-white font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50 text-xs flex items-center gap-1.5"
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
