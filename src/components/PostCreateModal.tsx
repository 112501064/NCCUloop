import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  BRIGHT_MODAL_CARD,
  CHARCOAL_MODAL_HEADER,
  GLASS_MODAL_BACKDROP,
  GLASS_SEGMENTED_BAR,
  GLASS_SEGMENTED_PILL_ACTIVE,
  HIGH_CONTRAST_BUTTON,
  IRIDESCENT_MODAL_FRAME,
  MISTY_ICE_BLUE_GLOW,
  SHIMMER_CAPSULE_BUTTON,
  SPRING_PHYSICS,
} from '../utils/glass';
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
  Compass,
  Check,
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
  onShowToast?: (msg: string) => void;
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

function computePresetDeadline(preset: TimeOption): Date {
  const now = new Date();
  if (preset === '15m') return new Date(now.getTime() + 15 * 60000);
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
  onShowToast,
  lang,
}) => {
  const isEditing = Boolean(editingPost);
  const lockCoreFields = isEditing && hasActiveOrders;

  const [currentStep, setCurrentStep] = useState<number>(1);
  const [slideDir, setSlideDir] = useState<number>(1);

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
  const [meetingCoordinates, setMeetingCoordinates] = useState<{ lat: number; lng: number }>({
    lat: 24.9875,
    lng: 121.5760,
  });
  const [showPinModal, setShowPinModal] = useState<boolean>(false);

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
  const [isModerating, setIsModerating] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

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
    setCurrentStep(1);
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
      if (editingPost.meetingCoordinates) {
        setMeetingCoordinates(editingPost.meetingCoordinates);
      } else if (editingPost.locationCoordinates) {
        setMeetingCoordinates(editingPost.locationCoordinates);
      }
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
      setMeetingCoordinates({ lat: 24.9875, lng: 121.5760 });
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
        tutorThreshold?: string;
      };

      if (data.requiresManualPaste) {
        setRequiresManualPaste(true);
        setLinkParseStatus(
          lang === 'zh'
            ? '該平台有防爬蟲限制，請直接貼上貼文內文即可一鍵解析。'
            : 'Platform privacy limit; please paste post text directly.'
        );
        return;
      }

      if (data.category) handleSelectCategory(data.category);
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
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { title?: string; description?: string };
      if (!data.title && !data.description) throw new Error('empty');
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
    if (isSubmitting || isModerating) return;
    setIsSubmitting(true);
    setIsModerating(true);

    try {
      // Pre-publish AI content safety moderation
      try {
        const modRes = await fetch('/api/tasks/moderate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim() || editingPost?.title || '',
            category,
            tutorThreshold: category === 'tutor' ? tutorThreshold.trim() : '',
            description: description.trim(),
            location: currentLocName,
            sexRestriction,
            userBiologicalSex: currentUser.biologicalSex || '',
          }),
        });
        if (modRes.ok) {
          const modData = (await modRes.json().catch(() => ({}))) as {
            flagged?: boolean;
            reasonZh?: string;
            reasonEn?: string;
          };
          if (modData.flagged) {
            const reason =
              lang === 'zh'
                ? modData.reasonZh || '內容可能違反政大校園互助安全或平台規範，請修改後再試。'
                : modData.reasonEn || 'Content may violate campus safety or community guidelines.';
            onShowToast?.(
              lang === 'zh'
                ? `🛡️ 無法發布：${reason}`
                : `🛡️ Cannot publish: ${reason}`
            );
            return;
          }
        }
      } catch {
        // Fail-open on network/transient moderation error
      } finally {
        setIsModerating(false);
      }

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

      const locCoords = matchedPreset ? matchedPreset.coordinates : meetingCoordinates;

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

      const isLostFound = category === 'lost_found';
      const effectivePriceType = isLostFound ? 'free' : priceType;
      const effectiveDirection: PaymentDirection =
        effectivePriceType === 'free' ? 'free' : paymentDirection;
      const effectiveReward = effectivePriceType === 'free' ? 0 : rewardAmount;

      const payload: Partial<PostItem> = {
        category,
        mutualDirection,
        tutorThreshold: category === 'tutor' ? tutorThreshold.trim() : '',
        title: title.trim(),
        titleEn: titleEn.trim() || undefined,
        description: description.trim(),
        descriptionEn: descriptionEn.trim() || undefined,
        tags: [category, locName],
        rewardAmount: effectiveReward,
        paymentMethod: isLostFound ? 'free_aid' : paymentMethod,
        paymentDirection: effectiveDirection,
        paymentNote: paymentNote.trim() || undefined,
        payerRole: effectiveDirection === 'creator_pays' ? 'creator' : 'fulfiller',
        totalQuota: nextTotalQuota,
        remainingQuota: nextRemaining,
        status: isEditing && nextRemaining === 0 ? 'closed' : 'open',
        timeOption,
        remainingMinutes: mins,
        locationName: locName,
        locationCoordinates: locCoords,
        meetingCoordinates,
        locationZone: locZone,
        isCreatorAnonymous: effectiveAnonymous,
        sexRestriction,
        isFemaleDormOnly: sexRestriction === 'female',
        minTrustScoreRequired: 80,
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

  const categoryWheelOptions: WheelPickerOption<PostCategory>[] = [
    { id: 'leftovers', label: lang === 'zh' ? '即時剩食自取' : 'Leftovers', icon: <span className="text-base">🍱</span> },
    { id: 'emergency', label: lang === 'zh' ? 'SOS 緊急求救' : 'Emergency SOS', icon: <span className="text-base">🚨</span> },
    { id: 'lost_found', label: lang === 'zh' ? '失物招領協尋' : 'Lost & Found', icon: <span className="text-base">🔍</span> },
    { id: 'traffic', label: lang === 'zh' ? '校園交通共乘' : 'Campus Ride / Commute', icon: <span className="text-base">🛵</span> },
    { id: 'marketplace', label: lang === 'zh' ? '二手市集交換' : 'Marketplace / Goods', icon: <span className="text-base">🏷️</span> },
    { id: 'tutor', label: lang === 'zh' ? '家教伴讀約會' : 'Tutor & Study Buddy', icon: <span className="text-base">📚</span> },
    { id: 'group_buy', label: lang === 'zh' ? '校園揪團團購' : 'Group Buy', icon: <span className="text-base">🧋</span> },
    { id: 'other', label: lang === 'zh' ? '其他校園互助' : 'Other Aid', icon: <span className="text-base">🤝</span> },
  ];

  const locationWheelOptions: WheelPickerOption<string>[] = [
    ...visiblePresetLocations.map((l) => ({
      id: l.name,
      label: lang === 'zh' ? l.name : l.nameEn,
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
    {
      id: '__custom__',
      label: lang === 'zh' ? '✏️ 自訂條件' : '✏️ Custom Threshold',
      icon: <GraduationCap className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />,
    },
  ];

  const deadlineWheelOptions: WheelPickerOption<TimeOption>[] = [
    { id: '30m', label: lang === 'zh' ? '+30 分鐘' : '+30 mins', icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" /> },
    { id: '1h', label: lang === 'zh' ? '+1 小時' : '+1 hour', icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" /> },
    { id: '2h', label: lang === 'zh' ? '+2 小時' : '+2 hours', icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" /> },
    { id: 'tonight', label: lang === 'zh' ? '今天晚上 22:00' : 'Tonight 22:00', icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" /> },
    { id: 'tomorrow', label: lang === 'zh' ? '明天下午 18:00' : 'Tomorrow 18:00', icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" /> },
    { id: 'custom_time', label: lang === 'zh' ? '自訂精確時間' : 'Custom Time', icon: <Clock className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" /> },
  ];

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 ${GLASS_MODAL_BACKDROP}`}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative rounded-3xl max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden text-xs ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
      >
        {/* Header */}
        <div className={`px-6 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-4 flex items-center justify-between shrink-0 ${CHARCOAL_MODAL_HEADER}`}>
          <div>
            <div className="text-[10px] font-mono text-sky-500 dark:text-sky-400 font-bold uppercase tracking-wider">
              LOOP NCCU
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-neutral-50 mt-0.5">
              {isEditing ? t.editTitle : t.createTitle}
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label={lang === 'zh' ? '關閉' : 'Close'}
            className="p-1.5 rounded-full text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator Tabs */}
        <div className="px-5 pt-3 pb-2 flex items-center justify-between gap-1.5 border-b border-white/50 dark:border-white/10 shrink-0">
          {[
            { step: 1, labelZh: '1. 基本資料', labelEn: '1. Basics' },
            { step: 2, labelZh: '2. 時間地點', labelEn: '2. Location' },
            { step: 3, labelZh: '3. 報酬確認', labelEn: '3. Publish' },
          ].map((s) => {
            const active = currentStep === s.step;
            const passed = currentStep > s.step;
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => {
                  setSlideDir(s.step > currentStep ? 1 : -1);
                  setCurrentStep(s.step);
                }}
                className={`flex-1 min-h-[36px] px-2 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                  active
                    ? 'bg-sky-500 text-white shadow-md'
                    : passed
                      ? 'bg-sky-100/80 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300'
                      : 'bg-white/50 text-slate-500 dark:bg-white/[0.06] dark:text-neutral-400'
                }`}
              >
                <span className="truncate">{lang === 'zh' ? s.labelZh : s.labelEn}</span>
              </button>
            );
          })}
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

          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: slideDir * 35 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: slideDir * -35 }}
            transition={{ duration: 0.22, ease: 'easeInOut' }}
            className="space-y-4"
          >
            {currentStep === 1 && (
              <>
                {/* Link Import */}
                {!isEditing && (
                  <div className="rounded-2xl border border-white/75 dark:border-white/12 bg-white/50 dark:bg-white/[0.05] p-3 space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setShowLinkImport((v) => !v)}
                      className="w-full flex items-center justify-between gap-2 text-left font-bold text-slate-800 dark:text-neutral-100 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Link2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>
                          {lang === 'zh'
                            ? '貼上 FB 交流版 / Dcard 連結或內文'
                            : 'Auto-Fill from FB / Dcard Link or Text'}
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
                          className="w-full bg-white/70 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-xl p-2.5 text-xs text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-sky-400"
                        />

                        {!requiresManualPaste && (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={!linkImportInput.trim() || isParsingLink}
                              onClick={() => runParseLinkImport()}
                              className={`min-h-[36px] px-3.5 py-1.5 rounded-full font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${MISTY_ICE_BLUE_GLOW}`}
                            >
                              {isParsingLink && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                              <span>{lang === 'zh' ? 'AI 自動填入' : 'AI Auto-Fill'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Category */}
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

                {/* Tutor Threshold */}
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
                        className="w-full min-h-[40px] bg-white/70 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-400 disabled:opacity-60"
                      />
                    )}
                  </div>
                )}

                {/* Open Spots */}
                {category !== 'emergency' && category !== 'lost_found' && !isEditing && (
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
                      className="w-20 min-h-[38px] bg-white/70 dark:bg-white/[0.07] border border-amber-300/70 dark:border-amber-700/60 rounded-xl px-3 py-1.5 text-center font-mono font-bold text-sm text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-amber-500 tabular-nums"
                    />
                  </div>
                )}

                {/* Title */}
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
                          <div className="w-3 h-3 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
                          <span>{t.aiRefining}</span>
                        </>
                      ) : (
                        <>
                          <Wand2 className="w-3 h-3 text-sky-500" />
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
                    className="w-full bg-white/60 dark:bg-white/[0.07] disabled:opacity-60 border border-white/75 dark:border-white/15 rounded-xl p-2.5 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-400"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-slate-700 dark:text-neutral-200 font-bold mb-1">
                    {lang === 'zh' ? '詳細需求描述' : 'Detailed Description'}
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
                    className="w-full bg-white/60 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-xl p-2.5 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-400 leading-relaxed font-sans"
                  />
                </div>
              </>
            )}

            {currentStep === 2 && (
              <>
                {/* Meetup Location */}
                <fieldset disabled={lockCoreFields} className="space-y-2 disabled:opacity-60">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
                      <span>{lang === 'zh' ? '面交／集合地點' : 'Campus Location'}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowPinModal(true)}
                      className="px-2.5 py-1 rounded-xl bg-sky-50 dark:bg-sky-500/20 border border-sky-200 dark:border-sky-400/40 text-sky-700 dark:text-sky-300 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Compass className="w-3.5 h-3.5 text-sky-500" />
                      <span>{lang === 'zh' ? '地圖拖動圖釘' : 'Draggable Pin'}</span>
                    </button>
                  </div>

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
                        if (preset) {
                          setMeetingCoordinates(preset.coordinates);
                          if (preset.isFemaleDorm && !isMaleUser) {
                            setSexRestriction('female');
                            setIsAnonymous(false);
                          } else if (preset.isMaleDorm && !isFemaleUser) {
                            setSexRestriction('male');
                            setIsAnonymous(false);
                          }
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
                      onChange={(e) => setCustomLocationName(e.target.value)}
                      placeholder={
                        lang === 'zh'
                          ? '請輸入政大校園或指南路地點（例：季陶樓一樓）...'
                          : 'Enter custom campus spot...'
                      }
                      className="w-full bg-white/60 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-xl p-2.5 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-400"
                    />
                  )}
                </fieldset>

                {/* Deadline */}
                <fieldset disabled={lockCoreFields} className="space-y-2 disabled:opacity-60">
                  <label className="text-slate-700 dark:text-neutral-200 font-bold flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
                    <span>{lang === 'zh' ? '截止時間設定' : 'Deadline'}</span>
                  </label>

                  <WheelPicker
                    options={deadlineWheelOptions}
                    value={timeOption}
                    onChange={(opt) => {
                      setTimeOption(opt);
                      if (opt !== 'custom_time') {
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
                      className="w-full bg-white/60 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-neutral-50 font-mono focus:outline-none focus:ring-1 focus:ring-sky-400"
                    />
                  )}
                </fieldset>
              </>
            )}

            {currentStep === 3 && (
              <>
                {/* Pricing */}
                {category !== 'lost_found' && (
                  <fieldset
                    disabled={lockCoreFields}
                    className="p-3.5 bg-white/50 dark:bg-white/[0.05] border border-white/75 dark:border-white/12 rounded-2xl space-y-3 disabled:opacity-60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="font-bold text-slate-900 dark:text-neutral-100 flex items-center gap-1">
                        <Wallet className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
                        <span>{lang === 'zh' ? '價格與付款方向' : 'Price & Payment'}</span>
                      </label>
                      <div className={`grid grid-cols-2 gap-1 p-1 rounded-xl ${GLASS_SEGMENTED_BAR}`}>
                        <button
                          type="button"
                          onClick={() => setPriceType('free')}
                          className={`px-3 py-1.5 rounded-lg text-[11px] whitespace-nowrap cursor-pointer transition-all ${
                            priceType === 'free'
                              ? GLASS_SEGMENTED_PILL_ACTIVE
                              : 'font-semibold text-slate-600 dark:text-neutral-300'
                          }`}
                        >
                          {lang === 'zh' ? '0 元免費' : 'Free'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPriceType('fixed')}
                          className={`px-3 py-1.5 rounded-lg text-[11px] whitespace-nowrap cursor-pointer transition-all ${
                            priceType === 'fixed'
                              ? GLASS_SEGMENTED_PILL_ACTIVE
                              : 'font-semibold text-slate-600 dark:text-neutral-300'
                          }`}
                        >
                          {lang === 'zh' ? '自訂金額' : 'Paid'}
                        </button>
                      </div>
                    </div>

                    {priceType === 'fixed' && (
                      <div className="space-y-3 pt-1">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600 dark:text-neutral-300 text-xs">
                            {lang === 'zh' ? '金額（新台幣）' : 'Amount (NTD)'}
                          </span>
                          <div className="flex items-center gap-1">
                            <span className="font-bold font-mono text-slate-900 dark:text-neutral-100">NT$</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={rewardAmount}
                              onChange={(e) => {
                                const digits = e.target.value.replace(/[^0-9]/g, '');
                                setRewardAmount(Math.max(1, parseInt(digits, 10) || 50));
                              }}
                              className="w-24 bg-white/70 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 rounded-xl px-3 py-1.5 text-right font-mono font-bold text-sm text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-sky-400 tabular-nums"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </fieldset>
                )}
              </>
            )}
          </motion.div>

          {/* Step Navigation / Submit Bar */}
          <div className="pt-4 flex items-center gap-2">
            {currentStep > 1 && (
              <button
                type="button"
                onClick={() => {
                  setSlideDir(-1);
                  setCurrentStep((s) => s - 1);
                }}
                className="px-4 py-3 rounded-xl bg-white/60 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 font-bold text-slate-700 dark:text-neutral-200 hover:bg-white/80 dark:hover:bg-white/[0.12] transition-colors cursor-pointer"
              >
                {lang === 'zh' ? '上一步' : 'Back'}
              </button>
            )}

            {currentStep < 3 ? (
              <button
                type="button"
                onClick={() => {
                  setSlideDir(1);
                  setCurrentStep((s) => s + 1);
                }}
                className={`flex-1 py-3 text-sm font-bold rounded-xl cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
              >
                {lang === 'zh' ? '下一步' : 'Next'}
              </button>
            ) : (
              <button
                type="submit"
                disabled={isSubmitting || isModerating}
                className={`flex-1 py-3 text-sm ${SHIMMER_CAPSULE_BUTTON} disabled:opacity-50 flex items-center justify-center gap-2`}
              >
                {isModerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-slate-900 dark:text-sky-50" />
                    <span>{lang === 'zh' ? 'AI 安全審核中...' : 'AI Safety Check...'}</span>
                  </>
                ) : isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-slate-900 dark:text-sky-50" />
                    <span>{lang === 'zh' ? '發布中...' : 'Publishing...'}</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>
                      {isEditing
                        ? lang === 'zh'
                          ? '儲存任務變更'
                          : 'Save Changes'
                        : lang === 'zh'
                          ? '確認發布任務'
                          : 'Publish Task'}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        </form>

        {/* AI Safety Moderation Breathing Luminous Orb Overlay */}
        {isModerating && (
          <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center p-6 bg-white/78 dark:bg-[#0B0C0E]/78 backdrop-blur-xl">
            <div className="relative flex flex-col items-center text-center space-y-4 max-w-xs animate-in fade-in duration-200">
              <div className="relative w-28 h-28 flex items-center justify-center">
                {/* Breathing glowing orb */}
                <div className="absolute inset-0 rounded-full breathing-orb bg-gradient-to-tr from-sky-400/40 via-purple-400/30 to-teal-300/40 blur-xl pointer-events-none" />
                <div className="relative w-20 h-20 rounded-full bg-gradient-to-tr from-sky-400 via-sky-200 to-purple-300 shadow-[0_0_35px_rgba(56,189,248,0.7),inset_0_2px_4px_rgba(255,255,255,0.9)] flex items-center justify-center">
                  <Wand2 className="w-8 h-8 text-slate-900 animate-pulse" />
                </div>
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                  {lang === 'zh' ? 'LOOP AI 智慧安全審核中' : 'LOOP AI Safety Verification'}
                </h4>
                <p className="text-xs text-sky-700 dark:text-sky-200/80 leading-relaxed">
                  {lang === 'zh'
                    ? '正在即時驗證違禁詞彙、個資合規性與互助友善守則...'
                    : 'Verifying community guidelines, safety rules, and privacy compliance...'}
                </p>
              </div>
            </div>
          </div>
        )}
      </motion.div>

      {/* Google Map Draggable Pin Modal (#5) */}
      {showPinModal && (
        <div className={`fixed inset-0 z-[60] flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}>
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={SPRING_PHYSICS}
            className={`relative rounded-3xl max-w-lg w-full overflow-hidden text-xs flex flex-col ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
          >
            <div className={`px-5 py-4 flex items-center justify-between ${CHARCOAL_MODAL_HEADER}`}>
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50">
                  {lang === 'zh' ? 'Google Map 拖動圖釘精準定位' : 'Draggable Pin Meeting Location'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="p-1.5 rounded-full text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-relaxed">
                {lang === 'zh'
                  ? '請在地圖檢視國立政治大學座標，或點擊下方按鈕以微調面交精確經緯度。'
                  : 'View campus map and adjust precise meeting coordinates.'}
              </p>

              {/* Embedded Map View */}
              <div className="relative w-full h-64 rounded-2xl overflow-hidden border border-white/70 dark:border-white/12 bg-white/40 dark:bg-[#121316]">
                <iframe
                  title="NCCU Campus Meeting Pin"
                  src={`https://maps.google.com/maps?q=${meetingCoordinates.lat},${meetingCoordinates.lng}&z=17&output=embed`}
                  className="w-full h-full border-0"
                  loading="lazy"
                />
                <div className="absolute inset-x-4 bottom-4 p-2.5 rounded-xl bg-white/88 dark:bg-[#18191D]/88 backdrop-blur-xl border border-white/85 dark:border-white/15 text-slate-900 dark:text-white text-[11px] font-mono flex items-center justify-between shadow-sm">
                  <span>Lat: {meetingCoordinates.lat.toFixed(4)}, Lng: {meetingCoordinates.lng.toFixed(4)}</span>
                  <span className="text-sky-600 dark:text-sky-400 font-bold">{lang === 'zh' ? '已鎖定圖釘座標' : 'Pin Locked'}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowPinModal(false);
                }}
                className={`w-full py-3 font-bold rounded-full cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
              >
                {lang === 'zh' ? '確認圖釘位置並返回' : 'Confirm Pin Location'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
