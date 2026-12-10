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
  Globe,
  ImagePlus,
  Trash2,
  FileText,
  ChevronDown,
  ShieldCheck,
} from 'lucide-react';
import { getCategoryMeta, normalizeToPrimaryCategory, PrimaryTaskCategory } from '../utils/categories';
import { CategoryWheelPicker } from './CategoryWheelPicker';
import { WheelPicker, WheelPickerOption } from './WheelPicker';
import { CampusPinPickerMap } from './CampusPinPickerMap';
import { compressImageFileToDataUrl, moderateTaskContent } from '../utils/aiModeration';

interface PostCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  editingPost?: PostItem | null;
  drafts?: PostItem[];
  hasActiveOrders?: boolean;
  onCreatePost: (newPost: Partial<PostItem>) => Promise<boolean | void> | boolean | void;
  onUpdatePost?: (
    postId: string,
    updates: Partial<PostItem>
  ) => Promise<boolean | void> | boolean | void;
  onSelectDraft?: (draft: PostItem) => void;
  onDeleteDraft?: (draftId: string) => Promise<void> | void;
  onNewBlankTask?: () => void;
  onModerationFlagged?: (reason: string, contextLabel: string) => void;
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
  drafts = [],
  hasActiveOrders = false,
  onCreatePost,
  onUpdatePost,
  onSelectDraft,
  onDeleteDraft,
  onNewBlankTask,
  onModerationFlagged,
  onShowToast,
  lang,
}) => {
  const isEditing = Boolean(editingPost);
  const isEditingDraft = editingPost?.status === 'draft';
  const lockCoreFields = isEditing && !isEditingDraft && hasActiveOrders;

  const [currentStep, setCurrentStep] = useState<number>(1);
  const [slideDir, setSlideDir] = useState<number>(1);
  const [showDraftBox, setShowDraftBox] = useState<boolean>(false);
  const [deletingDraftId, setDeletingDraftId] = useState<string | null>(null);

  const [category, setCategory] = useState<PostCategory>('leftovers');
  const [mutualDirection, setMutualDirection] = useState<MutualDirection>('offering_help');
  const [mutualDirectionTouched, setMutualDirectionTouched] = useState<boolean>(false);
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [titleEn, setTitleEn] = useState<string>('');
  const [descriptionEn, setDescriptionEn] = useState<string>('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [tutorThreshold, setTutorThreshold] = useState<string>('');
  const [isCustomTutorThreshold, setIsCustomTutorThreshold] = useState<boolean>(false);
  const [quotaInput, setQuotaInput] = useState<string>('1');
  const [remainingQuotaInput, setRemainingQuotaInput] = useState<string>('1');
  const [selectedLocName, setSelectedLocName] = useState<string>('總圖書館');
  const [isCustomLoc, setIsCustomLoc] = useState<boolean>(false);
  const [customLocationName, setCustomLocationName] = useState<string>('');
  const [meetingCoordinates, setMeetingCoordinates] = useState<{ lat: number; lng: number }>({
    lat: 24.9875,
    lng: 121.5761,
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
    setShowDraftBox(false);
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
      setImageUrl(editingPost.imageUrl || '');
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
      if (editingPost.category === 'online_survey' || cleanLoc === '線上進行') {
        setIsCustomLoc(false);
        setSelectedLocName('總圖書館');
        setCustomLocationName('');
      } else if (matched) {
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
      const expDate = new Date(expMs);
      setDeadlineValue(toDatetimeLocalValue(expDate));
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
      setImageUrl('');
      setTutorThreshold('');
      setIsCustomTutorThreshold(false);
      setQuotaInput('1');
      setRemainingQuotaInput('1');
      setSelectedLocName('總圖書館');
      setIsCustomLoc(false);
      setCustomLocationName('');
      setMeetingCoordinates({ lat: 24.9875, lng: 121.5761 });
      setPriceType('free');
      setRewardAmount(50);
      setPaymentMethod('cash_meetup');
      setPaymentNote('');
      setPaymentDirection('accepter_pays');
      setTimeOption('2h');
      const defDate = computePresetDeadline('2h');
      setDeadlineValue(toDatetimeLocalValue(defDate));
      setSexRestriction('none');
      setIsAnonymous(false);
    }
  }, [isOpen, editingPost]);

  const isOnlineCategory = category === 'online_survey';
  const currentLocName = isOnlineCategory
    ? '線上進行'
    : isCustomLoc
      ? customLocationName.trim() || '政大校園'
      : selectedLocName;

  const isDormOrRestroomLoc =
    !isOnlineCategory &&
    (isFemaleDormLocationName(currentLocName) ||
      isMaleDormLocationName(currentLocName) ||
      currentLocName.includes('宿舍') ||
      currentLocName.includes('廁所'));

  useEffect(() => {
    if (!isOpen || lockCoreFields) return;
    if (isDormOrRestroomLoc) {
      const requiredSex: SexRestriction = currentUser.biologicalSex === 'male' ? 'male' : 'female';
      setSexRestriction(requiredSex);
      setIsAnonymous(false);
    }
  }, [isOpen, isDormOrRestroomLoc, lockCoreFields, currentUser.biologicalSex]);

  if (!isOpen) return null;
  const t = I18N[lang];
  const isMaleUser = currentUser.biologicalSex === 'male';
  const isFemaleUser = currentUser.biologicalSex === 'female';
  const isCreateLocked = currentUser.trustScore < 60 && (!isEditing || isEditingDraft);

  const parsedQuota = Math.max(1, Math.min(999, parseInt(quotaInput, 10) || 1));
  const parsedRemainingQuota = Math.max(
    0,
    Math.min(999, parseInt(remainingQuotaInput || '0', 10) || 0)
  );

  const hasSexRestriction = !isOnlineCategory && (isDormOrRestroomLoc || sexRestriction !== 'none');
  const effectiveSexRestriction: SexRestriction = isOnlineCategory
    ? 'none'
    : isDormOrRestroomLoc
      ? isMaleUser
        ? 'male'
        : 'female'
      : sexRestriction;
  const effectiveAnonymous = hasSexRestriction ? false : isAnonymous;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 960, 0.8);
      setImageUrl(dataUrl);
    } catch {
      onShowToast?.(lang === 'zh' ? '無法讀取此圖片檔案' : 'Failed to load image file.');
    } finally {
      e.target.value = '';
    }
  };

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

  const parsePostTextLocally = (rawText: string): {
    category: PrimaryTaskCategory;
    title: string;
    location?: string;
    price: number;
    description: string;
  } => {
    const clean = rawText.trim().slice(0, 1500);
    const lower = clean.toLowerCase();
    let category: PrimaryTaskCategory = 'other';
    if (/(問卷|表單|forms\.gle|docs\.google\.com\/forms|survey|互填)/i.test(clean)) {
      category = 'online_survey';
    } else if (/(剩食|便當|多出|演講|免費自取|免費領取|惜食|飲料多)/i.test(clean)) {
      category = 'leftovers';
    } else if (/(衛生棉|急借|急徵|緊急|列印|救命|求救)/i.test(clean)) {
      category = 'emergency';
    } else if (/(遺失|撿到|失物|拾獲|學生證|雨傘|耳機|airpods)/i.test(clean)) {
      category = 'lost_found';
    } else if (/(共乘|計程車|順風車|載一程|機車|uber|車票|分攤車資)/i.test(clean)) {
      category = 'traffic';
    } else if (/(二手|課本|教科書|出清|轉賣|售|便宜賣)/i.test(clean)) {
      category = 'marketplace';
    } else if (/(揪團|湊免運|團購|外送|少一位|缺一|徵球友|一起去)/i.test(clean)) {
      category = 'group_buy';
    } else if (/(家教|伴讀|教英文|多益|微積分|統計|問功課|語言交換)/i.test(clean)) {
      category = 'tutor';
    }

    let price = 0;
    if (!/(免費|不用錢|0元|無償)/i.test(clean)) {
      const priceMatch = clean.match(/(?:nt\$?|新台幣|\$)\s*(\d{1,5})|(\d{1,5})\s*(?:元|塊)/i);
      const numStr = priceMatch?.[1] || priceMatch?.[2];
      if (numStr) {
        const parsedNum = Number(numStr);
        if (Number.isFinite(parsedNum) && parsedNum > 0 && parsedNum <= 50000) {
          price = parsedNum;
        }
      }
    }

    let matchedLoc: string | undefined;
    if (category === 'online_survey') {
      matchedLoc = '線上進行';
    } else {
      const found = visiblePresetLocations.find(
        (l) =>
          lower.includes(l.name.toLowerCase()) ||
          lower.includes(l.name.split('（')[0].toLowerCase())
      );
      if (found) matchedLoc = found.name;
    }

    const firstLine = clean
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find((s) => s.length >= 2) || clean;
    const title = firstLine.slice(0, 18);

    return {
      category,
      title,
      location: matchedLoc,
      price,
      description: clean,
    };
  };

  const runParseLinkImport = async (overridePastedText?: string) => {
    const primaryInput = linkImportInput.trim();
    const pasted = (overridePastedText ?? manualPostText).trim();
    if ((!primaryInput && !pasted) || isParsingLink) return;

    setIsParsingLink(true);
    setLinkParseStatus('');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch('/api/tasks/parse-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: primaryInput,
          pastedText: pasted || undefined,
          lang,
        }),
        signal: controller.signal,
      });

      let data: {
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
      } = {};

      if (res.ok) {
        data = (await res.json().catch(() => ({}))) as typeof data;
      } else {
        const nonUrlText = primaryInput.replace(/https?:\/\/[^\s]+/gi, '').trim();
        const localSource = pasted || nonUrlText;
        if (localSource.length >= 6) {
          data = parsePostTextLocally(localSource);
        } else {
          data = { requiresManualPaste: true };
        }
      }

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
          ? '已自動填入表單欄位，送出前請確認地點與截止時間！'
          : 'Form auto-filled! Please review location and deadline before publishing.'
      );
    } catch {
      const nonUrlText = primaryInput.replace(/https?:\/\/[^\s]+/gi, '').trim();
      const localSource = pasted || nonUrlText;
      if (localSource.length >= 6) {
        const localData = parsePostTextLocally(localSource);
        handleSelectCategory(localData.category);
        setTitle(localData.title);
        setDescription(localData.description);
        if (localData.price > 0 && localData.category !== 'lost_found') {
          setPriceType('fixed');
          setRewardAmount(localData.price);
        }
        if (localData.location) {
          const matched = visiblePresetLocations.find((l) => l.name === localData.location);
          if (matched) {
            setIsCustomLoc(false);
            setSelectedLocName(matched.name);
          }
        }
        setRequiresManualPaste(false);
        setManualPostText('');
        setShowLinkImport(false);
        setLinkParseStatus(
          lang === 'zh'
            ? '已使用離線智慧擷取填入表單欄位，請確認後發佈！'
            : 'Auto-filled via local text parser. Please review before publishing!'
        );
      } else {
        setRequiresManualPaste(true);
        setLinkParseStatus(
          lang === 'zh'
            ? '解析連線逾時或中斷，請貼上貼文全文再試一次。'
            : 'Connection timed out; please paste the post body and try again.'
        );
      }
    } finally {
      window.clearTimeout(timer);
      setIsParsingLink(false);
    }
  };

  const handleAiRefine = async () => {
    if (isRefining) return;
    setIsRefining(true);
    setAiPolishNotice('');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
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
        signal: controller.signal,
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
      window.clearTimeout(timer);
      setIsRefining(false);
    }
  };

  const submitTaskPayload = async (asDraft: boolean) => {
    if (!asDraft && currentStep < 3) {
      setSlideDir(1);
      setCurrentStep((s) => Math.min(3, s + 1));
      return;
    }
    if (!asDraft && isCreateLocked) {
      onShowToast?.(
        lang === 'zh'
          ? '信任指數低於 60 分，暫停發佈新任務功能。'
          : 'Trust score below 60: creating new tasks is restricted.'
      );
      return;
    }
    if (!asDraft && (!title.trim() || !description.trim())) {
      onShowToast?.(
        lang === 'zh' ? '請填寫任務標題與詳細描述' : 'Please fill in task title and description'
      );
      setCurrentStep(1);
      return;
    }
    if (!asDraft && !isOnlineCategory) {
      if (isMaleUser && (isFemaleDormLocationName(currentLocName) || currentLocName.includes('女廁'))) {
        onShowToast?.(
          lang === 'zh'
            ? '生理男性帳號不可發佈女宿或女廁任務。'
            : 'Biological male accounts cannot post female dorm/restroom tasks.'
        );
        setCurrentStep(2);
        return;
      }
      if (isFemaleUser && (isMaleDormLocationName(currentLocName) || currentLocName.includes('男廁'))) {
        onShowToast?.(
          lang === 'zh'
            ? '生理女性帳號不可發佈男宿或男廁任務。'
            : 'Biological female accounts cannot post male dorm/restroom tasks.'
        );
        setCurrentStep(2);
        return;
      }
    }
    if (isSubmitting || isModerating) return;
    setIsSubmitting(true);
    if (!asDraft) {
      setIsModerating(true);
    }

    try {
      if (!asDraft) {
        let modData = { flagged: false, reasonZh: '', reasonEn: '' };
        try {
          modData = await moderateTaskContent({
            title: title.trim() || editingPost?.title || '',
            category,
            tutorThreshold: category === 'tutor' ? tutorThreshold.trim() : '',
            description: description.trim(),
            paymentNote: paymentNote.trim(),
            imageUrl: imageUrl || undefined,
            location: currentLocName,
            sexRestriction: hasSexRestriction ? sexRestriction : 'none',
            userBiologicalSex: currentUser.biologicalSex || '',
          });
        } catch {
          modData = { flagged: false, reasonZh: '', reasonEn: '' };
        } finally {
          setIsModerating(false);
        }
        if (modData.flagged) {
          const reason =
            lang === 'zh'
              ? modData.reasonZh || '內容可能違反政大校園互助安全或平台規範。'
              : modData.reasonEn || 'Content violates campus safety or community guidelines.';
          if (onModerationFlagged) {
            onModerationFlagged(reason, lang === 'zh' ? '任務發佈安全審核' : 'Task Safety Check');
          } else {
            onShowToast?.(lang === 'zh' ? `無法發布：${reason}` : `Cannot publish: ${reason}`);
          }
          return;
        }
      }

      if (isEditing && editingPost && onUpdatePost && lockCoreFields) {
        const canEditQuota = editingPost.category !== 'emergency' && editingPost.category !== 'lost_found';
        const editLockUpdates: Partial<PostItem> = {
          description: description.trim() || editingPost.description,
          imageUrl: imageUrl || undefined,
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
        const lockResult = await onUpdatePost(editingPost.id, editLockUpdates);
        if (lockResult === false) return;
        onClose();
        return;
      }

      const matchedPreset =
        !isOnlineCategory && !isCustomLoc
          ? NCCU_LANDMARKS.find((l) => l.name === selectedLocName)
          : undefined;
      const locName = currentLocName;
      const locZone: CampusZone = isOnlineCategory
        ? 'downhill'
        : matchedPreset
          ? matchedPreset.zone
          : locName.includes('山上') || locName.includes('社科') || locName.includes('藝文')
            ? 'uphill'
            : locName.includes('舍')
              ? 'dorms'
              : locName.includes('指南') || locName.includes('麥側')
                ? 'off_campus'
                : 'downhill';

      const locCoords = isOnlineCategory
        ? { lat: 24.9875, lng: 121.5761 }
        : meetingCoordinates;

      const parseLocalDatetimeMs = (rawVal: string): number => {
        const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(
          rawVal.trim()
        );
        if (match) {
          const [, y, m, d, hh, mm, ss] = match;
          return new Date(
            Number(y),
            Number(m) - 1,
            Number(d),
            Number(hh),
            Number(mm),
            Number(ss || '0')
          ).getTime();
        }
        return new Date(rawVal).getTime();
      };
      const parsedDeadlineMs = parseLocalDatetimeMs(deadlineValue);
      const expireAtMs =
        Number.isFinite(parsedDeadlineMs) && parsedDeadlineMs > Date.now()
          ? parsedDeadlineMs
          : Date.now() + 120 * 60000;
      const mins = Math.max(5, Math.min(10080, Math.round((expireAtMs - Date.now()) / 60000)));
      const finalQuota = category === 'emergency' || category === 'lost_found' ? 1 : parsedQuota;
      const nextRemaining =
        isEditing && !isEditingDraft
          ? category === 'emergency' || category === 'lost_found'
            ? editingPost?.remainingQuota ?? 1
            : parsedRemainingQuota
          : finalQuota;
      const nextTotalQuota =
        isEditing && !isEditingDraft
          ? Math.max(editingPost?.totalQuota ?? finalQuota, nextRemaining)
          : finalQuota;

      const isLostFound = category === 'lost_found';
      const effectivePriceType = isLostFound ? 'free' : priceType;
      const effectiveDirection: PaymentDirection =
        effectivePriceType === 'free' ? 'free' : paymentDirection;
      const effectiveReward = effectivePriceType === 'free' ? 0 : Math.max(0, Math.min(100000, rewardAmount));

      const payload: Partial<PostItem> = {
        category,
        mutualDirection,
        tutorThreshold: category === 'tutor' ? tutorThreshold.trim() : '',
        title: title.trim() || (asDraft ? (lang === 'zh' ? '未命名草稿' : 'Untitled Draft') : ''),
        titleEn: titleEn.trim() || undefined,
        description: description.trim() || (asDraft ? (lang === 'zh' ? '草稿待補充說明' : 'Draft description') : ''),
        descriptionEn: descriptionEn.trim() || undefined,
        imageUrl: imageUrl || undefined,
        isOnline: isOnlineCategory,
        tags: isOnlineCategory ? [category, '線上進行'] : [category, locName],
        rewardAmount: effectiveReward,
        paymentMethod: isLostFound ? 'free_aid' : paymentMethod,
        paymentDirection: effectiveDirection,
        paymentNote: paymentNote.trim() || undefined,
        payerRole: effectiveDirection === 'creator_pays' ? 'creator' : 'fulfiller',
        totalQuota: nextTotalQuota,
        remainingQuota: nextRemaining,
        status: asDraft
          ? 'draft'
          : isEditing && !isEditingDraft && nextRemaining === 0
            ? 'closed'
            : 'open',
        timeOption,
        remainingMinutes: mins,
        expireAtMs,
        locationName: locName,
        locationCoordinates: locCoords,
        meetingCoordinates: locCoords,
        locationZone: locZone,
        isCreatorAnonymous: effectiveAnonymous,
        sexRestriction: effectiveSexRestriction,
        isFemaleDormOnly: effectiveSexRestriction === 'female',
        minTrustScoreRequired: 80,
      };

      let saveResult: boolean | void = true;
      try {
        if (isEditing && editingPost && onUpdatePost) {
          saveResult = await onUpdatePost(editingPost.id, payload);
        } else {
          saveResult = await onCreatePost(payload);
        }
      } catch {
        onShowToast?.(
          lang === 'zh'
            ? '發佈或儲存任務失敗，請檢查網路連線與權限狀態後再試。'
            : 'Failed to save task. Please check your connection and try again.'
        );
        return;
      }

      if (saveResult === false) {
        return;
      }
      onClose();
    } finally {
      setIsModerating(false);
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentStep < 3) {
      setSlideDir(1);
      setCurrentStep((s) => Math.min(3, s + 1));
      return;
    }
    await submitTaskPayload(false);
  };

  const locationWheelOptions: WheelPickerOption<string>[] = [
    ...visiblePresetLocations.map((l) => ({
      id: l.name,
      label: lang === 'zh' ? l.name : l.nameEn,
      icon: <MapPin className="w-4 h-4 text-slate-600 dark:text-neutral-300 shrink-0" />,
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
              : 'text-slate-700 dark:text-neutral-200'
          }`}
        />
      ),
    })),
    {
      id: '__custom__',
      label: lang === 'zh' ? '自訂條件' : 'Custom Threshold',
      icon: <GraduationCap className="w-4 h-4 text-slate-600 dark:text-neutral-300 shrink-0" />,
    },
  ];

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 ${GLASS_MODAL_BACKDROP}`}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative rounded-[28px] max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden text-xs ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
      >
        {/* Header */}
        <div className={`px-6 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-4 flex items-center justify-between shrink-0 ${CHARCOAL_MODAL_HEADER}`}>
          <h3 className="text-base font-bold text-slate-900 dark:text-neutral-50">
            {isEditingDraft
              ? lang === 'zh'
                ? '繼續編輯草稿'
                : 'Edit Draft'
              : isEditing
                ? t.editTitle
                : t.createTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'zh' ? '關閉' : 'Close'}
            className="w-8 h-8 rounded-full bg-white/60 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 flex items-center justify-center text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Multi-Drafts Box Bar (Top of Create Task Modal) */}
        {(!isEditing || isEditingDraft) && (
          <div className="px-5 pt-2.5 pb-1 shrink-0 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowDraftBox((v) => !v)}
                className={`px-3.5 py-2 rounded-2xl border text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
                  showDraftBox
                    ? `${HIGH_CONTRAST_BUTTON} border-transparent`
                    : 'bg-white/65 dark:bg-white/[0.08] border-white/80 dark:border-white/15 text-slate-800 dark:text-neutral-100 hover:bg-white dark:hover:bg-white/14'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {lang === 'zh'
                    ? `草稿箱（草稿 · ${drafts.length}）`
                    : `Drafts (${drafts.length})`}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${showDraftBox ? 'rotate-180' : ''}`}
                />
              </button>

              {isEditingDraft && onNewBlankTask && (
                <button
                  type="button"
                  onClick={() => {
                    onNewBlankTask();
                    setShowDraftBox(false);
                  }}
                  className="px-3 py-1.5 rounded-full bg-white/60 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 text-[11px] font-bold text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-white/14 cursor-pointer"
                >
                  {lang === 'zh' ? '新增空白任務' : 'New Blank'}
                </button>
              )}
            </div>

            {showDraftBox && (
              <div className="rounded-2xl bg-white/75 dark:bg-white/[0.07] border border-white/85 dark:border-white/15 backdrop-blur-xl p-2 max-h-48 overflow-y-auto space-y-1 shadow-sm">
                {drafts.length === 0 ? (
                  <div className="py-4 text-center text-xs text-slate-400 dark:text-neutral-400">
                    {lang === 'zh' ? '目前沒有已儲存的草稿' : 'No saved drafts'}
                  </div>
                ) : (
                  drafts.map((draft) => {
                    const isActiveDraft = editingPost?.id === draft.id;
                    const draftTitle =
                      draft.title?.trim() || (lang === 'zh' ? '未命名草稿' : 'Untitled Draft');
                    return (
                      <div
                        key={draft.id}
                        className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 transition-colors ${
                          isActiveDraft
                            ? 'bg-slate-900/10 dark:bg-white/15'
                            : 'hover:bg-white/80 dark:hover:bg-white/10'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectDraft?.(draft);
                            setShowDraftBox(false);
                          }}
                          className="flex-1 min-w-0 text-left text-xs font-semibold text-slate-900 dark:text-neutral-100 truncate cursor-pointer"
                        >
                          {draftTitle}
                        </button>
                        {onDeleteDraft && (
                          <button
                            type="button"
                            disabled={deletingDraftId === draft.id}
                            onClick={async (e) => {
                              e.stopPropagation();
                              setDeletingDraftId(draft.id);
                              try {
                                await onDeleteDraft(draft.id);
                              } finally {
                                setDeletingDraftId(null);
                              }
                            }}
                            aria-label={lang === 'zh' ? '刪除此草稿' : 'Delete draft'}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:text-neutral-400 dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/40 cursor-pointer shrink-0 disabled:opacity-40"
                          >
                            {deletingDraftId === draft.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}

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
                    ? HIGH_CONTRAST_BUTTON
                    : passed
                      ? 'bg-white/80 dark:bg-white/[0.14] text-slate-900 dark:text-neutral-100 border border-white/85 dark:border-white/15'
                      : 'bg-white/50 text-slate-500 dark:bg-white/[0.06] dark:text-neutral-400 border border-white/65 dark:border-white/10'
                }`}
              >
                <span className="truncate">{lang === 'zh' ? s.labelZh : s.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {isCreateLocked && (
            <div className="p-3 bg-rose-50/90 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-xl flex items-center gap-2 text-rose-800 dark:text-rose-200 font-semibold">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>
                {lang === 'zh'
                  ? '信任指數低於 60 分，已暫停發佈新任務功能。如有疑問可至「聯絡客服」申訴。'
                  : 'Trust score below 60: creating new tasks is paused. Contact Support to appeal.'}
              </span>
            </div>
          )}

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
                        <Link2 className="w-4 h-4 text-slate-700 dark:text-neutral-200 shrink-0" />
                        <span>
                          {lang === 'zh'
                            ? '貼上 FB 交流版 / Dcard 連結或內文'
                            : 'Auto-Fill from FB / Dcard Link or Text'}
                        </span>
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-neutral-300">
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
                          className="w-full bg-white/70 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-xl p-2.5 text-xs text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/30 dark:focus:ring-white/30"
                        />

                        {!requiresManualPaste && (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={!linkImportInput.trim() || isParsingLink}
                              onClick={() => runParseLinkImport()}
                              className={`min-h-[36px] px-3.5 py-1.5 rounded-full font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${HIGH_CONTRAST_BUTTON}`}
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
                    disabled={lockCoreFields || (isEditing && !isEditingDraft)}
                    lang={lang}
                  />
                </div>

                {/* Tutor Threshold */}
                {category === 'tutor' && (
                  <div className="p-3.5 bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 rounded-2xl space-y-2">
                    <label className="text-xs font-bold text-slate-900 dark:text-neutral-100 flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4 text-slate-600 dark:text-neutral-300" />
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
                        className="w-full min-h-[40px] bg-white/70 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900/30 dark:focus:ring-white/30 disabled:opacity-60"
                      />
                    )}
                  </div>
                )}

                {/* Open Spots (Create) OR Remaining Open Spots (Edit - always editable even when lockCoreFields is true) */}
                {category !== 'emergency' && category !== 'lost_found' && (
                  <div className="p-3.5 bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 rounded-2xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <Users className="w-4 h-4 text-slate-600 dark:text-neutral-300 shrink-0" />
                      <span className="font-bold text-slate-900 dark:text-neutral-100 text-xs truncate">
                        {isEditing
                          ? lang === 'zh'
                            ? '剩餘開放名額'
                            : 'Remaining Open Spots'
                          : lang === 'zh'
                            ? '開放名額'
                            : 'Open Spots'}
                      </span>
                    </div>
                    {isEditing ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setRemainingQuotaInput(String(Math.max(0, parsedRemainingQuota - 1)))
                          }
                          aria-label={lang === 'zh' ? '減少名額' : 'Decrease spots'}
                          className="w-9 h-9 rounded-xl bg-white/75 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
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
                          className="w-16 min-h-[36px] bg-white/75 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 rounded-xl px-2 py-1.5 text-center font-mono font-bold text-sm text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/30 dark:focus:ring-white/30 tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRemainingQuotaInput(String(Math.min(999, parsedRemainingQuota + 1)))
                          }
                          aria-label={lang === 'zh' ? '增加名額' : 'Increase spots'}
                          className="w-9 h-9 rounded-xl bg-white/75 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setQuotaInput(String(Math.max(1, parsedQuota - 1)))}
                          aria-label={lang === 'zh' ? '減少名額' : 'Decrease spots'}
                          className="w-9 h-9 rounded-xl bg-white/75 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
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
                          className="w-16 min-h-[36px] bg-white/75 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 rounded-xl px-2 py-1.5 text-center font-mono font-bold text-sm text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/30 dark:focus:ring-white/30 tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => setQuotaInput(String(Math.min(999, parsedQuota + 1)))}
                          aria-label={lang === 'zh' ? '增加名額' : 'Increase spots'}
                          className="w-9 h-9 rounded-xl bg-white/75 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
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
                      className="flex items-center gap-1 text-[11px] font-bold text-slate-800 dark:text-neutral-100 bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/18 border border-white/85 dark:border-white/15 px-2.5 py-1 rounded-lg transition-all cursor-pointer shadow-2xs"
                    >
                      {isRefining ? (
                        <>
                          <div className="w-3 h-3 border-2 border-slate-700 dark:border-neutral-200 border-t-transparent rounded-full animate-spin" />
                          <span>{t.aiRefining}</span>
                        </>
                      ) : (
                        <>
                          <Wand2 className="w-3 h-3 text-slate-700 dark:text-neutral-200" />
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
                    className="w-full bg-white/60 dark:bg-white/[0.07] disabled:opacity-60 border border-white/75 dark:border-white/15 rounded-xl p-2.5 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900/30 dark:focus:ring-white/30"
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
                    className="w-full bg-white/60 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-xl p-2.5 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900/30 dark:focus:ring-white/30 leading-relaxed font-sans"
                  />
                  {aiPolishNotice && (
                    <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">{aiPolishNotice}</p>
                  )}
                </div>

                {/* Optional Task Photo Upload */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-slate-700 dark:text-neutral-200 font-bold">
                      {lang === 'zh' ? '任務附圖（選填）' : 'Task Photo (Optional)'}
                    </label>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/65 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 text-[11px] font-bold text-slate-800 dark:text-neutral-100 hover:bg-white dark:hover:bg-white/15 cursor-pointer">
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>{imageUrl ? (lang === 'zh' ? '更換照片' : 'Replace') : (lang === 'zh' ? '上傳圖片' : 'Upload Photo')}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageUpload}
                      />
                    </label>
                  </div>
                  {imageUrl && (
                    <div className="relative rounded-2xl overflow-hidden border border-white/75 dark:border-white/15 bg-black/5">
                      <img src={imageUrl} alt="Task preview" className="w-full max-h-40 object-cover" />
                      <button
                        type="button"
                        onClick={() => setImageUrl('')}
                        aria-label={lang === 'zh' ? '移除圖片' : 'Remove photo'}
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}

            {currentStep === 2 && (
              <>
                {/* Meetup Location OR Online Mode Notice */}
                {isOnlineCategory ? (
                  <div className="p-4 rounded-2xl bg-white/60 dark:bg-white/[0.06] border border-white/80 dark:border-white/15 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-white/75 dark:bg-white/10 border border-white/85 dark:border-white/15 flex items-center justify-center shrink-0">
                      <Globe className="w-5 h-5 text-slate-800 dark:text-neutral-100" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-neutral-50 text-xs">
                        {lang === 'zh' ? '線上進行（免實體面交）' : 'Online Task (No Physical Meetup)'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                        {lang === 'zh'
                          ? '問卷連結與線上諮詢將於大廳標示為「線上進行」'
                          : 'Displayed as Online in the feed without campus pin.'}
                      </div>
                    </div>
                  </div>
                ) : (
                  <fieldset disabled={lockCoreFields} className="space-y-2 disabled:opacity-60">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-600 dark:text-neutral-300" />
                        <span>{lang === 'zh' ? '面交／集合地點' : 'Campus Location'}</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowPinModal(true)}
                        className="px-2.5 py-1 rounded-xl bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/18 border border-white/85 dark:border-white/15 text-slate-800 dark:text-neutral-100 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                      >
                        <Compass className="w-3.5 h-3.5 text-slate-700 dark:text-neutral-200" />
                        <span>{lang === 'zh' ? '地圖拖動圖釘' : 'Draggable Pin'}</span>
                      </button>
                    </div>

                    <WheelPicker
                      options={locationWheelOptions}
                      value={isCustomLoc ? '__custom__' : selectedLocName}
                      onChange={(val) => {
                        const wasDorm =
                          isFemaleDormLocationName(selectedLocName) ||
                          isMaleDormLocationName(selectedLocName) ||
                          selectedLocName.includes('宿舍') ||
                          selectedLocName.includes('廁所');
                        if (val === '__custom__') {
                          setIsCustomLoc(true);
                          if (wasDorm) {
                            setSexRestriction('none');
                          }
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
                            } else if (wasDorm) {
                              setSexRestriction('none');
                            }
                          } else if (wasDorm) {
                            setSexRestriction('none');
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
                        className="w-full bg-white/60 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-xl p-2.5 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900/30 dark:focus:ring-white/30"
                      />
                    )}

                    <div className="px-3 py-1.5 rounded-xl bg-white/50 dark:bg-white/[0.05] border border-white/70 dark:border-white/12 flex items-center justify-between text-[11px] text-slate-600 dark:text-neutral-300">
                      <span>{lang === 'zh' ? '目前圖釘座標' : 'Pinned Coordinates'}</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-800 dark:text-neutral-100">
                        {meetingCoordinates.lat.toFixed(4)}, {meetingCoordinates.lng.toFixed(4)}
                      </span>
                    </div>
                  </fieldset>
                )}

                {/* Native System OS Date & Time Picker */}
                <fieldset disabled={lockCoreFields} className="space-y-2.5 disabled:opacity-60">
                  <label
                    htmlFor="task-deadline-native"
                    className="text-slate-700 dark:text-neutral-200 font-bold flex items-center gap-1"
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-600 dark:text-neutral-300" />
                    <span>{lang === 'zh' ? '截止時間設定' : 'Deadline'}</span>
                  </label>

                  {/* Quick Preset Chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      {
                        id: '30m' as const,
                        zh: '30分鐘後',
                        en: 'In 30m',
                        onPick: () => {
                          setTimeOption('30m');
                          setDeadlineValue(toDatetimeLocalValue(computePresetDeadline('30m')));
                        },
                      },
                      {
                        id: '1h' as const,
                        zh: '1小時後',
                        en: 'In 1h',
                        onPick: () => {
                          setTimeOption('1h');
                          setDeadlineValue(toDatetimeLocalValue(computePresetDeadline('1h')));
                        },
                      },
                      {
                        id: '3h' as const,
                        zh: '3小時後',
                        en: 'In 3h',
                        onPick: () => {
                          setTimeOption('custom_time');
                          setDeadlineValue(toDatetimeLocalValue(new Date(Date.now() + 180 * 60000)));
                        },
                      },
                      {
                        id: 'tomorrow' as const,
                        zh: '明天',
                        en: 'Tomorrow',
                        onPick: () => {
                          setTimeOption('tomorrow');
                          setDeadlineValue(toDatetimeLocalValue(computePresetDeadline('tomorrow')));
                        },
                      },
                    ].map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={chip.onPick}
                        className="px-3 py-1.5 rounded-full bg-white/60 dark:bg-white/[0.08] hover:bg-white/90 dark:hover:bg-white/15 border border-white/80 dark:border-white/15 text-[11px] font-semibold text-slate-800 dark:text-neutral-100 cursor-pointer transition-colors"
                      >
                        {lang === 'zh' ? chip.zh : chip.en}
                      </button>
                    ))}
                  </div>

                  {/* Transparent Liquid Glass Capsule Wrapping Native datetime-local Input */}
                  <div className="min-h-[46px] px-3.5 py-2 rounded-2xl bg-white/65 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 backdrop-blur-xl flex items-center gap-2.5 focus-within:ring-1 focus-within:ring-slate-900/30 dark:focus-within:ring-white/30">
                    <Clock className="w-4 h-4 text-slate-600 dark:text-neutral-300 shrink-0" />
                    <input
                      id="task-deadline-native"
                      type="datetime-local"
                      value={deadlineValue}
                      onChange={(e) => {
                        setTimeOption('custom_time');
                        setDeadlineValue(e.target.value);
                      }}
                      className="w-full bg-transparent text-xs font-mono font-bold text-slate-900 dark:text-neutral-50 focus:outline-none cursor-pointer"
                    />
                  </div>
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
                        <Wallet className="w-3.5 h-3.5 text-slate-600 dark:text-neutral-300" />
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
                              className="w-24 bg-white/70 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 rounded-xl px-3 py-1.5 text-right font-mono font-bold text-sm text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/30 dark:focus:ring-white/30 tabular-nums"
                            />
                          </div>
                        </div>
                        <input
                          type="text"
                          maxLength={120}
                          value={paymentNote}
                          onChange={(e) => setPaymentNote(e.target.value)}
                          placeholder={
                            lang === 'zh'
                              ? '收款／費用備註（例：LINE Pay 帳號後四碼或當面現金）'
                              : 'Payment note (optional)'
                          }
                          className="w-full bg-white/60 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 focus:outline-none"
                        />
                      </div>
                    )}
                  </fieldset>
                )}

                {/* Same Biological Sex Restriction Toggle Switch */}
                {!isOnlineCategory && (
                  <div className="p-3.5 bg-white/50 dark:bg-white/[0.05] border border-white/75 dark:border-white/12 rounded-2xl flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <ShieldCheck className="w-4 h-4 text-slate-700 dark:text-neutral-200 shrink-0 mt-0.5" />
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-bold text-slate-900 dark:text-neutral-100 flex items-center gap-1.5 flex-wrap">
                          <span>
                            {lang === 'zh' ? '限定同生理性別接單' : 'Same Biological Sex Only'}
                          </span>
                          {isDormOrRestroomLoc && (
                            <span className="px-1.5 py-0.5 rounded-md bg-slate-900/10 dark:bg-white/12 text-[10px] font-bold text-slate-700 dark:text-neutral-200">
                              {lang === 'zh' ? '宿舍／廁所自動鎖定' : 'Dorm / Restroom Locked'}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-snug">
                          {isDormOrRestroomLoc
                            ? lang === 'zh'
                              ? `已偵測宿舍或廁所地點，強制僅限「${isMaleUser ? '生理男性' : '生理女性'}」接單並採實名保障。`
                              : `Dorm/restroom location locked to ${isMaleUser ? 'male' : 'female'} real-name peers.`
                            : hasSexRestriction
                              ? lang === 'zh'
                                ? `僅限「${isMaleUser ? '生理男性' : '生理女性'}」同學可見與接單（將自動採實名模式）。`
                                : `Restricted to ${isMaleUser ? 'male' : 'female'} verified members (real-name).`
                              : lang === 'zh'
                                ? `開放全體政大驗證同學接單（開啟後限定${isMaleUser ? '生理男性' : '生理女性'}）。`
                                : 'Open to all verified NCCU students.'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={hasSexRestriction}
                      aria-label={lang === 'zh' ? '限定同生理性別接單' : 'Same Biological Sex Only'}
                      disabled={lockCoreFields || isDormOrRestroomLoc}
                      onClick={() =>
                        handleSelectSexRestriction(
                          hasSexRestriction ? 'none' : isMaleUser ? 'male' : 'female'
                        )
                      }
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                        hasSexRestriction
                          ? 'bg-[#18191D] dark:bg-white border-transparent'
                          : 'bg-slate-300/80 dark:bg-white/15 border-white/60 dark:border-white/20'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full shadow-sm transition-transform ${
                          hasSexRestriction
                            ? 'translate-x-5 bg-white dark:bg-[#18191D]'
                            : 'translate-x-0.5 bg-white dark:bg-neutral-200'
                        }`}
                      />
                    </button>
                  </div>
                )}

                {/* Anonymous & Dorm Restriction */}
                <div className="p-3.5 bg-white/50 dark:bg-white/[0.05] border border-white/75 dark:border-white/12 rounded-2xl flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-slate-600 dark:text-neutral-300 shrink-0" />
                    <span className="font-bold text-slate-900 dark:text-neutral-100">
                      {lang === 'zh' ? '發佈前隱藏真實暱稱（匿名）' : 'Post Anonymously'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={hasSexRestriction || lockCoreFields}
                    onClick={() => setIsAnonymous((v) => !v)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer disabled:opacity-45 ${
                      effectiveAnonymous
                        ? HIGH_CONTRAST_BUTTON
                        : 'bg-white/65 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 text-slate-700 dark:text-neutral-200'
                    }`}
                  >
                    {hasSexRestriction
                      ? lang === 'zh'
                        ? '同性別強制實名'
                        : 'Real Name'
                      : effectiveAnonymous
                        ? lang === 'zh'
                          ? '已匿名'
                          : 'Anonymous'
                        : lang === 'zh'
                          ? '公開暱稱'
                          : 'Public'}
                  </button>
                </div>
              </>
            )}
          </motion.div>

          {/* Step Navigation / Submit Bar */}
          <div className="pt-4 flex flex-wrap items-center gap-2">
            {currentStep > 1 && (
              <button
                type="button"
                onClick={() => {
                  setSlideDir(-1);
                  setCurrentStep((s) => s - 1);
                }}
                className="px-4 py-3 rounded-full bg-white/60 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 font-bold text-slate-700 dark:text-neutral-200 hover:bg-white/80 dark:hover:bg-white/[0.12] transition-colors cursor-pointer"
              >
                {lang === 'zh' ? '上一步' : 'Back'}
              </button>
            )}

            {!lockCoreFields && (
              <button
                type="button"
                disabled={isSubmitting || isModerating}
                onClick={() => submitTaskPayload(true)}
                className="px-4 py-3 rounded-full bg-white/65 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 font-bold text-slate-800 dark:text-neutral-100 hover:bg-white dark:hover:bg-white/15 transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{lang === 'zh' ? '儲存草稿' : 'Save Draft'}</span>
              </button>
            )}

            {currentStep < 3 ? (
              <button
                key="step-next-btn"
                type="button"
                onClick={() => {
                  setSlideDir(1);
                  setCurrentStep((s) => Math.min(3, s + 1));
                }}
                className={`flex-1 py-3 text-sm font-bold rounded-full cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
              >
                {lang === 'zh' ? '下一步' : 'Next'}
              </button>
            ) : (
              <button
                key="step-publish-btn"
                type="button"
                disabled={isSubmitting || isModerating || isCreateLocked}
                onClick={() => void submitTaskPayload(false)}
                className={`flex-1 py-3 text-sm ${SHIMMER_CAPSULE_BUTTON} disabled:opacity-50 flex items-center justify-center gap-2`}
              >
                {isModerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-slate-900 dark:text-neutral-900" />
                    <span>{lang === 'zh' ? 'AI 安全審核中...' : 'AI Safety Check...'}</span>
                  </>
                ) : isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-slate-900 dark:text-neutral-900" />
                    <span>{lang === 'zh' ? '發佈中...' : 'Publishing...'}</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>
                      {isEditing && !isEditingDraft
                        ? lang === 'zh'
                          ? '儲存任務變更'
                          : 'Save Changes'
                        : lang === 'zh'
                          ? '確認發佈任務'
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
                {/* Monochrome breathing luminous orb */}
                <div className="absolute inset-0 rounded-full breathing-orb bg-slate-300/45 dark:bg-white/20 blur-xl pointer-events-none" />
                <div className="relative w-20 h-20 rounded-full bg-gradient-to-tr from-white via-slate-100 to-slate-200 dark:from-neutral-200 dark:via-white dark:to-neutral-300 shadow-[0_0_35px_rgba(255,255,255,0.65),inset_0_2px_4px_rgba(255,255,255,0.95)] flex items-center justify-center">
                  <Wand2 className="w-8 h-8 text-slate-900 animate-pulse" />
                </div>
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                  {lang === 'zh' ? 'LOOP AI 智慧安全審核中' : 'LOOP AI Safety Verification'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                  {lang === 'zh'
                    ? '正在即時驗證違禁詞彙、個資合規性與互助友善守則...'
                    : 'Verifying community guidelines, safety rules, and privacy compliance...'}
                </p>
              </div>
            </div>
          </div>
        )}
      </motion.div>

      {/* Interactive Draggable Map Pin Modal (#5) */}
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
                <Compass className="w-4 h-4 text-slate-700 dark:text-neutral-200 shrink-0" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50">
                  {lang === 'zh' ? '地圖點擊／拖動圖釘定位' : 'Interactive Map Pin Picker'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                aria-label={lang === 'zh' ? '關閉' : 'Close'}
                className="p-1.5 rounded-full text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-relaxed">
                {lang === 'zh'
                  ? '直接點擊或拖曳地圖圖釘，或點選地標圓點快速對齊，系統會同步更新面交地點與經緯度。'
                  : 'Click or drag anywhere on the campus map (or tap a landmark dot) to update your meeting point and coordinates.'}
              </p>

              <CampusPinPickerMap
                coordinates={meetingCoordinates}
                visibleLandmarks={visiblePresetLocations}
                lang={lang}
                onChangeCoordinates={(nextCoords, nearest) => {
                  setMeetingCoordinates(nextCoords);
                  if (nearest) {
                    const lm = nearest.landmark;
                    if (nearest.distanceMeters <= 90) {
                      setIsCustomLoc(false);
                      setSelectedLocName(lm.name);
                      if (lm.isFemaleDorm && !isMaleUser) {
                        setSexRestriction('female');
                        setIsAnonymous(false);
                      } else if (lm.isMaleDorm && !isFemaleUser) {
                        setSexRestriction('male');
                        setIsAnonymous(false);
                      }
                    } else {
                      setIsCustomLoc(true);
                      setCustomLocationName(
                        lang === 'zh' ? `${lm.name}周邊` : `Near ${lm.nameEn}`
                      );
                    }
                  }
                }}
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const fallbackLm =
                      visiblePresetLocations.find((l) => l.name === selectedLocName) ||
                      visiblePresetLocations[0];
                    if (fallbackLm) {
                      setIsCustomLoc(false);
                      setSelectedLocName(fallbackLm.name);
                      setMeetingCoordinates({ ...fallbackLm.coordinates });
                    }
                  }}
                  className="px-4 py-3 rounded-full bg-white/65 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 font-bold text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer shrink-0"
                >
                  {lang === 'zh' ? '重置回地標' : 'Reset'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPinModal(false)}
                  className={`flex-1 py-3 font-bold rounded-full cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
                >
                  {lang === 'zh' ? '確認圖釘位置並返回' : 'Confirm Pin Location'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
