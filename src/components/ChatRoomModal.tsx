import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import {
  BRIGHT_MODAL_CARD,
  CHARCOAL_MODAL_HEADER,
  GLASS_MODAL_BACKDROP,
  HIGH_CONTRAST_BUTTON,
  IRIDESCENT_MODAL_FRAME,
  SPRING_PHYSICS,
  TACTILE_SPRING,
} from '../utils/glass';
import { triggerHaptic } from '../utils/haptics';
import { SwipeCompleteBar } from './SwipeCompleteBar';
import { OrderCompleteGlowOverlay } from './OrderCompleteGlowOverlay';
import { compressImageFileToDataUrl, moderateGenericContent } from '../utils/aiModeration';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, auth, storage, handleFirestoreError, OperationType } from '../firebase';
import {
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteField,
  getDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  OrderItem,
  OrderMessage,
  PostItem,
  UserProfile,
  ReviewItem,
  PaymentDirection,
  Language,
  SexRestriction,
} from '../types';
import { I18N } from '../data/i18n';
import {
  formatPaymentMethodLabel,
  formatRemainingMinutes,
  getLiveRemainingMinutes,
  localizeChatMessageText,
  localizeTimeString,
} from '../utils/formatters';
import { isFemaleDormLocationName, isMaleDormLocationName } from '../utils/lbs';
import { buildGoogleCalendarUrl, downloadOrderIcsFile } from '../utils/calendar';
import { useAutoTranslateText, useAutoTranslateLocation } from '../hooks/useAutoTranslate';
import {
  X,
  Send,
  CheckCircle2,
  UserCheck,
  AlertTriangle,
  MapPin,
  Clock,
  Coins,
  UserPlus,
  Star,
  XCircle,
  IdCard,
  CalendarPlus,
  ChevronDown,
  ClipboardList,
  Users,
  ChevronLeft,
  MoreHorizontal,
  ShieldAlert,
  Unlock,
  Loader2,
  Ban,
  Plus,
  Camera,
} from 'lucide-react';

interface ChatRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: OrderItem;
  linkedTask?: PostItem | null;
  currentUser: UserProfile;
  useFirestoreRealtime: boolean;
  existingReview?: ReviewItem | null;
  localMessages?: OrderMessage[];
  onLocalSendMessage?: (orderId: string, text: string, imageUrl?: string) => void;
  onLocalUpdateOrder?: (orderId: string, patch: Partial<OrderItem>) => void;
  onApproveOrder?: (order: OrderItem) => Promise<void> | void;
  onDeclineOrder?: (order: OrderItem) => Promise<void> | void;
  onCancelOrder?: (order: OrderItem) => Promise<void> | void;
  onRequestMutualCancel?: (order: OrderItem) => Promise<void> | void;
  onRespondMutualCancel?: (order: OrderItem, accept: boolean) => Promise<void> | void;
  onContinueTask?: (order: OrderItem) => Promise<void> | void;
  onNoFaultCancelOrder?: (order: OrderItem) => Promise<void> | void;
  onAdjustOrderDeal?: (
    order: OrderItem,
    nextPrice: number,
    extendMinutes: number
  ) => Promise<void> | void;
  onMarkOrderRead?: (orderId: string, timestampMs?: number) => void;
  onOpenPeerProfile?: (order: OrderItem) => void;
  onSubmitReview: (params: {
    order: OrderItem;
    rating: number;
    tags: string[];
    comment: string;
    photoUrl?: string;
  }) => Promise<void> | void;
  onOpenDispute: (order: OrderItem) => void;
  onShowToast: (msg: string) => void;
  peerAvatar?: string;
  isPeerBlocked?: boolean;
  onBlockUser?: (uid: string, nickname: string) => Promise<void> | void;
  onUnblockUser?: (uid: string) => Promise<void> | void;
  onModerationFlagged?: (reason: string, contextLabel: string) => void;
  onNavigateToLobby?: () => void;
  lang: Language;
}

const REVIEW_QUICK_TAGS_ZH = ['準時面交', '回覆迅速', '親切友善', '守信用', '說明清楚'];
const REVIEW_QUICK_TAGS_EN = ['Punctual', 'Fast Reply', 'Friendly', 'Reliable', 'Clear Info'];

async function compressChatImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('READ_ERROR'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('IMAGE_LOAD_ERROR'));
      img.onload = () => {
        const maxDim = 900;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('CANVAS_ERROR'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl.length > 200000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.5);
        }
        if (dataUrl.length > 230000) {
          const scale = 0.7;
          canvas.width = Math.max(200, Math.round(width * scale));
          canvas.height = Math.max(200, Math.round(height * scale));
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          dataUrl = canvas.toDataURL('image/jpeg', 0.48);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

async function uploadChatImageWithFallback(
  file: File,
  compressedDataUrl: string,
  orderId: string
): Promise<string> {
  if (!auth.currentUser) {
    return compressedDataUrl;
  }
  try {
    const res = await fetch(compressedDataUrl);
    const blob = await res.blob();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 40) || 'photo.jpg';
    const storageRef = ref(storage, `chat_images/${orderId}/${Date.now()}_${safeName}`);
    const uploadTask = uploadBytes(storageRef, blob, { contentType: 'image/jpeg' }).then((snap) =>
      getDownloadURL(snap.ref)
    );
    const timeoutPromise = new Promise<string>((_, reject) =>
      setTimeout(() => reject(new Error('STORAGE_TIMEOUT')), 4000)
    );
    const downloadUrl = await Promise.race([uploadTask, timeoutPromise]);
    if (downloadUrl && downloadUrl.length <= 240000) {
      return downloadUrl;
    }
    return compressedDataUrl;
  } catch {
    return compressedDataUrl;
  }
}

const ChatMessageBubble: React.FC<{
  msg: OrderMessage;
  isMe: boolean;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  otherPartyDisplayName: string;
  onPreviewImage: (url: string) => void;
  lang: Language;
}> = ({ msg, isMe, isFirstInGroup, isLastInGroup, otherPartyDisplayName, onPreviewImage, lang }) => {
  const baseText = localizeChatMessageText(msg.text, lang);
  const translatedText = useAutoTranslateText(baseText, lang);
  const isSystem = msg.senderUid === 'system';

  if (isSystem) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className="text-center my-2.5"
      >
        <span className="inline-block text-[11px] text-slate-600 dark:text-neutral-300 bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/12 backdrop-blur-md px-3.5 py-1 rounded-full max-w-[90%] shadow-2xs">
          {translatedText}
        </span>
      </motion.div>
    );
  }

  const senderDisplayName = isMe
    ? lang === 'zh'
      ? '我'
      : 'Me'
    : otherPartyDisplayName;

  const bubbleRadiusClass = 'rounded-[20px]';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={SPRING_PHYSICS}
      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} ${
        isFirstInGroup ? 'mt-3' : 'mt-0.5'
      }`}
    >
      {isFirstInGroup && (
        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-neutral-400 px-1.5 mb-1">
          {!isMe && <span className="font-medium">{senderDisplayName} ·</span>}
          <span className="font-mono tabular-nums">
            {localizeTimeString(msg.timestampText || '剛剛', lang)}
          </span>
        </div>
      )}

      <div className={`relative max-w-[80%] flex items-end ${isMe ? 'justify-end' : 'justify-start'}`}>
        <motion.div
          whileTap={{ scale: 0.985 }}
          transition={TACTILE_SPRING}
          className={`relative px-3.5 py-2.5 text-xs leading-relaxed select-text space-y-1.5 ${bubbleRadiusClass} ${
            isMe
              ? 'bg-[#18191D]/92 dark:bg-[#2C2C2E] text-white border border-white/15 backdrop-blur-xl shadow-[0_6px_18px_rgba(15,23,42,0.14)]'
              : 'bg-white/85 dark:bg-white/[0.11] backdrop-blur-xl text-slate-900 dark:text-neutral-100 border border-white/95 dark:border-white/15 shadow-[0_4px_14px_rgba(15,23,42,0.06)]'
          }`}
        >
          {msg.imageUrl && (
            <button
              type="button"
              onClick={() => onPreviewImage(msg.imageUrl!)}
              className="block rounded-2xl overflow-hidden cursor-zoom-in focus:outline-none"
            >
              <img
                src={msg.imageUrl}
                alt={lang === 'zh' ? '聊天圖片附件' : 'Chat image'}
                className="max-h-56 w-auto rounded-2xl object-cover"
              />
            </button>
          )}
          {(!msg.imageUrl || (msg.text && msg.text !== '[圖片]' && msg.text !== '[Image]')) && (
            <div className="whitespace-pre-wrap break-words">{translatedText}</div>
          )}
        </motion.div>
      </div>
    </motion.div>
  );
};

export const ChatRoomModal: React.FC<ChatRoomModalProps> = ({
  isOpen,
  onClose,
  order,
  linkedTask,
  currentUser,
  useFirestoreRealtime,
  existingReview,
  localMessages = [],
  onLocalSendMessage,
  onLocalUpdateOrder,
  onApproveOrder,
  onDeclineOrder,
  onCancelOrder,
  onRequestMutualCancel,
  onRespondMutualCancel,
  onContinueTask,
  onNoFaultCancelOrder,
  onAdjustOrderDeal,
  onMarkOrderRead,
  onOpenPeerProfile,
  onSubmitReview,
  onOpenDispute,
  onShowToast,
  peerAvatar,
  isPeerBlocked = false,
  onBlockUser,
  onUnblockUser,
  onModerationFlagged,
  onNavigateToLobby,
  lang,
}) => {
  const [inputText, setInputText] = useState<string>('');
  const [firestoreMessages, setFirestoreMessages] = useState<OrderMessage[]>([]);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [isUploadingImage, setIsUploadingImage] = useState<boolean>(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [isDeclining, setIsDeclining] = useState<boolean>(false);
  const [isApproving, setIsApproving] = useState<boolean>(false);
  const [showMoreSheet, setShowMoreSheet] = useState<boolean>(false);
  const [showCalendarOptions, setShowCalendarOptions] = useState<boolean>(false);
  const [showCancelOrderConfirm, setShowCancelOrderConfirm] = useState<boolean>(false);
  const [isCancellingOrder, setIsCancellingOrder] = useState<boolean>(false);
  const [showMutualCancelConfirm, setShowMutualCancelConfirm] = useState<boolean>(false);
  const [isProcessingMutualCancel, setIsProcessingMutualCancel] = useState<boolean>(false);
  const [showNoFaultCancelConfirm, setShowNoFaultCancelConfirm] = useState<boolean>(false);
  const [isNoFaultCancelling, setIsNoFaultCancelling] = useState<boolean>(false);
  const [showBlockConfirm, setShowBlockConfirm] = useState<boolean>(false);
  const [isBlockingPeer, setIsBlockingPeer] = useState<boolean>(false);
  const [showTaskInfoModal, setShowTaskInfoModal] = useState<boolean>(false);
  const [showFrozenChatNoticeModal, setShowFrozenChatNoticeModal] = useState<boolean>(false);
  const [showAdjustDealModal, setShowAdjustDealModal] = useState<boolean>(false);
  const [adjustPriceInput, setAdjustPriceInput] = useState<string>(String(order.taskPrice ?? 0));
  const [adjustExtendMinutes, setAdjustExtendMinutes] = useState<number>(0);
  const [isAdjustingDeal, setIsAdjustingDeal] = useState<boolean>(false);
  const [fetchedTask, setFetchedTask] = useState<PostItem | null>(null);
  const [fetchedNonCashReward, setFetchedNonCashReward] = useState<string>('');

  // Post-completion review form state
  const [rating, setRating] = useState<number>(5);
  const [selectedTags, setSelectedTags] = useState<string[]>(['準時面交', '親切友善']);
  const [reviewComment, setReviewComment] = useState<string>('');
  const [reviewPhotoUrl, setReviewPhotoUrl] = useState<string>('');
  const [isProcessingReviewPhoto, setIsProcessingReviewPhoto] = useState<boolean>(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState<boolean>(false);
  const [settlementBanner, setSettlementBanner] = useState<{
    earnedAmount: number;
    displayAmount: number;
    displayHelpDelta: number;
    prevTrust: number;
    nextTrust: number;
    displayTrust: number;
    trustDelta: number;
  } | null>(null);
  const [showCompleteGlowOverlay, setShowCompleteGlowOverlay] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const reviewPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const prevOrderStatusRef = useRef<OrderItem['status']>(order.status);
  const celebratedOrderIdRef = useRef<string | null>(null);

  const isCreator = currentUser.id === order.creatorUid;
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
  const iRevealed = bothRevealed
    ? true
    : isCreator
      ? order.revealCreator === true
      : order.revealAccepter === true;

  const isLocalDemoOrder = order.id.startsWith('order_');
  const canSyncOrderFirestore = useFirestoreRealtime && Boolean(auth.currentUser) && !isLocalDemoOrder;

  // Real-time messages listener
  useEffect(() => {
    if (!isOpen || !canSyncOrderFirestore) {
      return;
    }

    const messagesPath = `orders/${order.id}/messages`;
    const q = query(
      collection(db, 'orders', order.id, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: OrderMessage[] = snapshot.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const createdTs = d.createdAt?.toDate ? (d.createdAt.toDate() as Date) : null;
            return {
              id: docSnap.id,
              text: String(d.text || ''),
              imageUrl: d.imageUrl ? String(d.imageUrl) : undefined,
              senderUid: String(d.senderUid || ''),
              senderName: String(d.senderName || '匿名同學'),
              createdAtMs: createdTs ? createdTs.getTime() : Date.now(),
              timestampText: createdTs
                ? createdTs.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })
                : '剛剛',
            };
          })
          .sort((a, b) => a.createdAtMs - b.createdAtMs);
        setFirestoreMessages(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, messagesPath);
      }
    );

    return () => unsubscribe();
  }, [isOpen, order.id, canSyncOrderFirestore]);

  const messages = canSyncOrderFirestore ? firestoreMessages : localMessages;

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      onMarkOrderRead?.(order.id, Date.now());
    }
  }, [isOpen, messages.length, order.id, onMarkOrderRead]);

  useEffect(() => {
    if (!showMoreSheet) {
      setShowCalendarOptions(false);
    }
  }, [showMoreSheet]);

  useEffect(() => {
    if (!isOpen) {
      setShowMoreSheet(false);
      setShowCalendarOptions(false);
      setShowTaskInfoModal(false);
      setShowFrozenChatNoticeModal(false);
      setShowCancelOrderConfirm(false);
      setShowMutualCancelConfirm(false);
      setShowNoFaultCancelConfirm(false);
      setShowBlockConfirm(false);
      setShowAdjustDealModal(false);
      setPreviewImageUrl(null);
      setReviewPhotoUrl('');
      setFetchedTask(null);
      setFetchedNonCashReward('');
      setSettlementBanner(null);
      setShowCompleteGlowOverlay(false);
      celebratedOrderIdRef.current = null;
      return;
    }
    prevOrderStatusRef.current = order.status;
    setAdjustPriceInput(String(order.taskPrice ?? 0));
    setAdjustExtendMinutes(0);
    setShowFrozenChatNoticeModal(
      order.status === 'under_review' ||
        order.status === 'reported' ||
        order.status === 'disputed'
    );

    if (linkedTask || !canSyncOrderFirestore || !order.taskId || order.taskId.startsWith('post_')) {
      return;
    }
    let cancelled = false;
    void getDoc(doc(db, 'tasks', order.taskId))
      .then((snap) => {
        if (cancelled || !snap.exists()) return;
        const d = snap.data();
        const remQty =
          typeof d.remainingQuantity === 'number'
            ? d.remainingQuantity
            : typeof d.quantity === 'number'
              ? d.quantity
              : 1;
        const totQty =
          typeof d.totalQuota === 'number' ? d.totalQuota : Math.max(1, remQty);
        const rawRewardField =
          d.price ??
          d.rewardAmount ??
          d.amount ??
          d.reward;
        const parsedTaskNumeric =
          typeof rawRewardField === 'number'
            ? rawRewardField
            : typeof rawRewardField === 'string' && /^\d+(\.\d+)?$/.test(rawRewardField.trim())
              ? Number(rawRewardField.trim())
              : 0;
        const resolvedNumericReward =
          Number.isFinite(parsedTaskNumeric) && parsedTaskNumeric > 0
            ? parsedTaskNumeric
            : 0;
        const nonCashTextCandidate =
          resolvedNumericReward === 0
            ? typeof d.reward === 'string' && !/^\d+(\.\d+)?$/.test(d.reward.trim())
              ? d.reward.trim()
              : typeof d.rewardText === 'string'
                ? d.rewardText.trim()
                : typeof d.price === 'string' && !/^\d+(\.\d+)?$/.test(d.price.trim())
                  ? d.price.trim()
                  : typeof d.paymentNote === 'string'
                    ? d.paymentNote.trim()
                    : ''
            : '';
        setFetchedNonCashReward(nonCashTextCandidate);
        setFetchedTask({
          id: snap.id,
          creatorId: String(d.creatorUid || order.creatorUid),
          creatorName: String(d.creatorName || order.creatorName),
          creatorTrustScore:
            typeof d.creatorTrustScore === 'number' ? d.creatorTrustScore : 90,
          category: d.category || order.taskCategory || 'marketplace',
          title: String(d.title || order.taskTitle),
          titleEn: d.titleEn ? String(d.titleEn) : order.taskTitleEn,
          description: String(d.description || ''),
          descriptionEn: d.descriptionEn ? String(d.descriptionEn) : undefined,
          tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
          rewardAmount: resolvedNumericReward,
          paymentMethod: d.paymentMethod || order.paymentMethod,
          paymentDirection: d.paymentDirection || order.paymentDirection,
          paymentNote: d.paymentNote ? String(d.paymentNote) : order.paymentNote,
          escrowDeposit: resolvedNumericReward,
          totalQuota: totQty,
          remainingQuota: remQty,
          timeOption: d.timeOption || '2h',
          remainingMinutes:
            typeof d.remainingMinutes === 'number' ? d.remainingMinutes : undefined,
          status: d.status || 'open',
          locationName: String(d.location || order.taskLocation),
          locationCoordinates: { lat: 24.9866, lng: 121.5766 },
          locationZone: d.locationZone || 'downhill',
          minTrustScoreRequired: 60,
          createdAt: '',
          expiresAt: '',
          expireAtMs: typeof d.expireAt === 'number' ? d.expireAt : order.taskExpireAt,
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    linkedTask,
    canSyncOrderFirestore,
    order.taskId,
    order.creatorUid,
    order.creatorName,
    order.taskCategory,
    order.taskTitle,
    order.taskTitleEn,
    order.taskPrice,
    order.paymentMethod,
    order.paymentDirection,
    order.paymentNote,
    order.taskLocation,
    order.taskExpireAt,
  ]);

  const effectiveTask = linkedTask || fetchedTask;

  // Automatic English translation hooks (called unconditionally before early return)
  const displayedTaskTitle = useAutoTranslateText(order.taskTitle, lang, order.taskTitleEn);
  const displayedTaskDesc = useAutoTranslateText(
    effectiveTask?.description || '',
    lang,
    effectiveTask?.descriptionEn
  );
  const localizedLocation = useAutoTranslateLocation(
    order.taskLocation,
    lang,
    order.taskLocationEn
  );
  const displayedPaymentNote = useAutoTranslateText(order.paymentNote, lang);
  const displayedDisputeReason = useAutoTranslateText(order.disputeReason, lang);

  if (!isOpen) return null;

  const t = I18N[lang];
  const isEmergency = order.taskCategory === 'emergency';
  const isPendingApproval =
    order.status === 'pending_approval' || order.status === 'pending_confirm';
  const isUnderReview = order.status === 'under_review' || order.status === 'reported';
  const isTerminatedViolation = order.status === 'terminated_violation';
  const isDisputed = order.status === 'disputed';
  const isCancelled = order.status === 'cancelled';
  const isChatLocked = isCancelled || isUnderReview || isTerminatedViolation || isDisputed;
  const isLowTrustPendingLocked = currentUser.trustScore < 60 && isPendingApproval;
  const isMessagingDisabled = isChatLocked || isPeerBlocked || isLowTrustPendingLocked;
  const peerUid = isCreator ? order.accepterUid : order.creatorUid;
  const isReporter = currentUser.id === (order.reportedByUid || order.disputedByUid);
  const isReportedTarget = Boolean(
    (isUnderReview || isTerminatedViolation) &&
      (order.reportedTargetUid
        ? order.reportedTargetUid === currentUser.id
        : Boolean(order.reportedByUid && order.reportedByUid !== currentUser.id))
  );
  const alreadyDismissed = isCreator
    ? Boolean(order.creatorReportDismissed)
    : Boolean(order.accepterReportDismissed);

  const peerNickname = isCreator ? order.accepterName : order.creatorName;
  const peerRealName = isCreator ? order.accepterRealName : order.creatorRealName;

  const otherPartyDisplayName = isReportedTarget
    ? lang === 'zh'
      ? '政大匿名同學'
      : 'Anonymous NCCU Peer'
    : bothRevealed
      ? peerRealName
        ? `${peerNickname}（${peerRealName}）`
        : peerNickname
      : lang === 'zh'
        ? '政大匿名同學'
        : 'Anonymous NCCU Peer';

  // Strictly bind task reward to the real task document (linkedTask / fetchedTask), falling back to order only when unavailable
  const resolvedTaskPrice =
    effectiveTask !== null
      ? Number.isFinite(effectiveTask.rewardAmount)
        ? Math.max(0, effectiveTask.rewardAmount)
        : 0
      : typeof order.taskPrice === 'number' && Number.isFinite(order.taskPrice)
        ? Math.max(0, order.taskPrice)
        : 0;
  const nonCashRewardLabel =
    resolvedTaskPrice === 0
      ? fetchedNonCashReward ||
        (effectiveTask?.paymentNote?.trim() || '') ||
        (order.paymentNote?.trim() || '')
      : '';
  const rewardBarDisplayText =
    resolvedTaskPrice > 0
      ? `NT$ ${resolvedTaskPrice}`
      : nonCashRewardLabel || (lang === 'zh' ? '無酬互助' : 'Free');

  // CLEAR PAYMENT DIRECTION: creator_pays | accepter_pays | free
  const rawPaymentDir = effectiveTask?.paymentDirection ?? order.paymentDirection;
  const effectiveDirection: PaymentDirection =
    resolvedTaskPrice === 0
      ? 'free'
      : rawPaymentDir === 'creator_pays' || order.payerRole === 'creator'
        ? 'creator_pays'
        : 'accepter_pays';

  const isFreeOrder = effectiveDirection === 'free';
  const isPayer =
    (effectiveDirection === 'creator_pays' && isCreator) ||
    (effectiveDirection === 'accepter_pays' && !isCreator);

  const payerConfirmed =
    effectiveDirection === 'creator_pays'
      ? order.creatorPaidConfirmed
      : order.accepterPaidConfirmed;
  const payeeConfirmed =
    effectiveDirection === 'creator_pays'
      ? order.accepterPaidConfirmed
      : order.creatorPaidConfirmed;

  const isStage1BothConfirmed = Boolean(
    order.creatorPaidConfirmed && order.accepterPaidConfirmed
  );
  const isPaymentSettled = isStage1BothConfirmed;
  const myPaidConfirmed = isCreator
    ? order.creatorPaidConfirmed
    : order.accepterPaidConfirmed;
  const myDoneConfirmed = isCreator
    ? order.creatorDoneConfirmed
    : order.accepterDoneConfirmed;

  const taskExpireAtMs = effectiveTask?.expireAtMs ?? order.taskExpireAt;
  const minsLeft =
    !isUnderReview && !isTerminatedViolation
      ? getLiveRemainingMinutes({
          expireAtMs: taskExpireAtMs,
          remainingMinutes: effectiveTask?.remainingMinutes,
        })
      : undefined;
  const displayTime = isUnderReview
    ? lang === 'zh'
      ? '暫停計時'
      : 'Paused'
    : isTerminatedViolation
      ? lang === 'zh'
        ? '已終止'
        : 'Terminated'
      : minsLeft !== undefined
        ? formatRemainingMinutes(minsLeft, lang)
        : lang === 'zh'
          ? '有效中'
          : 'Active';

  const paymentLabel = formatPaymentMethodLabel(order.paymentMethod, lang);
  const directionBadgeText =
    effectiveDirection === 'free'
      ? lang === 'zh'
        ? '0 元免費互助'
        : 'Free Mutual Aid'
      : effectiveDirection === 'creator_pays'
        ? lang === 'zh'
          ? '應付款方：發布者'
          : 'Payer: Creator'
        : lang === 'zh'
          ? '應付款方：接單者'
          : 'Payer: Accepter';

  const quickPhrases = [
    lang === 'zh' ? '我到宿舍門口了！' : 'I arrived at the dorm entrance!',
    lang === 'zh' ? '已抵達約定地點。' : 'Arrived at the meeting spot.',
    lang === 'zh' ? '已轉帳給您，請查收！' : 'Transferred! Please check.',
    lang === 'zh' ? '正在路上，約 5 分鐘後抵達。' : 'On my way, arriving in ~5 mins.',
  ];

  // Helper to update ONLY this Order document
  const updateOrderFields = async (patch: Partial<OrderItem>) => {
    if (!canSyncOrderFirestore) {
      onLocalUpdateOrder?.(order.id, patch);
      return;
    }

    const orderPath = `orders/${order.id}`;
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, orderPath);
    }
  };

  const sendTextMessage = async (
    rawText: string,
    skipOrderPreviewSync: boolean = false,
    imageUrl?: string
  ) => {
    const trimmed = rawText.trim() || (imageUrl ? (lang === 'zh' ? '[圖片]' : '[Image]') : '');
    if ((!trimmed && !imageUrl) || isMessagingDisabled) return;

    const previewText = (imageUrl ? (lang === 'zh' ? '[圖片]' : '[Image]') : trimmed).slice(0, 200);
    const nowMs = Date.now();
    onMarkOrderRead?.(order.id, nowMs);

    if (!canSyncOrderFirestore) {
      onLocalSendMessage?.(order.id, trimmed, imageUrl);
      if (!skipOrderPreviewSync && order.status !== 'completed') {
        onLocalUpdateOrder?.(order.id, {
          lastMessageText: previewText,
          lastMessageSenderUid: currentUser.id,
          lastMessageAtMs: nowMs,
        });
      }
      return;
    }

    const messagesPath = `orders/${order.id}/messages`;
    setIsSending(true);
    try {
      await addDoc(collection(db, 'orders', order.id, 'messages'), {
        text: trimmed,
        ...(imageUrl ? { imageUrl } : {}),
        senderUid: currentUser.id,
        senderName: currentUser.nickname || currentUser.name,
        createdAt: serverTimestamp(),
      });
      if (!skipOrderPreviewSync && order.status !== 'completed') {
        await updateDoc(doc(db, 'orders', order.id), {
          lastMessageText: previewText,
          lastMessageSenderUid: currentUser.id,
          lastMessageAtMs: nowMs,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, messagesPath);
    } finally {
      setIsSending(false);
    }
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isMessagingDisabled || isUploadingImage) return;
    if (!file.type.startsWith('image/')) {
      onShowToast(lang === 'zh' ? '請選擇圖片檔案' : 'Please select an image file');
      return;
    }
    setIsUploadingImage(true);
    try {
      const compressed = await compressChatImageToDataUrl(file);
      const uploadedUrl = await uploadChatImageWithFallback(file, compressed, order.id);
      if (uploadedUrl.length > 240000) {
        onShowToast(
          lang === 'zh'
            ? '圖片容量過大，請選擇較小或解析度較低的圖片'
            : 'Image is too large, please pick a smaller image'
        );
        return;
      }
      await sendTextMessage(lang === 'zh' ? '[圖片]' : '[Image]', false, uploadedUrl);
    } catch {
      onShowToast(lang === 'zh' ? '圖片處理失敗，請再試一次' : 'Failed to process image');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSendForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isSending || isMessagingDisabled) return;
    const msg = inputText.trim();
    setInputText('');
    await sendTextMessage(msg);
  };

  const handleConfirmCancelOrder = async () => {
    if (!onCancelOrder || isCancellingOrder) return;
    setIsCancellingOrder(true);
    try {
      await onCancelOrder(order);
      setShowCancelOrderConfirm(false);
    } finally {
      setIsCancellingOrder(false);
    }
  };

  const handleConfirmNoFaultCancel = async () => {
    if (!onNoFaultCancelOrder || isNoFaultCancelling) return;
    setIsNoFaultCancelling(true);
    try {
      await onNoFaultCancelOrder(order);
      setShowNoFaultCancelConfirm(false);
    } finally {
      setIsNoFaultCancelling(false);
    }
  };

  const handleConfirmAcceptOrder = async () => {
    if (isApproving) return;
    setIsApproving(true);
    try {
      if (onApproveOrder) {
        await onApproveOrder(order);
        return;
      }
      const notice =
        lang === 'zh'
          ? '［系統通知］發布者已正式確認由您接單，訂單成立進行中！'
          : '[System] Creator officially approved your application. Order is now in progress!';
      await updateOrderFields({
        status: 'in_progress',
        lastMessageText: notice.slice(0, 200),
        lastMessageSenderUid: currentUser.id,
        lastMessageAtMs: Date.now(),
      });
      await sendTextMessage(notice, true);
      onShowToast(
        lang === 'zh' ? '已正式確認接單，任務進入進行中！' : 'Order officially approved!'
      );
    } finally {
      setIsApproving(false);
    }
  };

  const handleDeclineClick = async () => {
    if (!onDeclineOrder || isDeclining) return;
    setIsDeclining(true);
    try {
      await onDeclineOrder(order);
    } finally {
      setIsDeclining(false);
    }
  };

  const handleConfirmMutualCancelRequest = async () => {
    if (!onRequestMutualCancel || isProcessingMutualCancel) return;
    setIsProcessingMutualCancel(true);
    try {
      await onRequestMutualCancel(order);
      setShowMutualCancelConfirm(false);
    } finally {
      setIsProcessingMutualCancel(false);
    }
  };

  const handleRespondMutualCancelClick = async (accept: boolean) => {
    if (!onRespondMutualCancel || isProcessingMutualCancel) return;
    setIsProcessingMutualCancel(true);
    try {
      await onRespondMutualCancel(order, accept);
    } finally {
      setIsProcessingMutualCancel(false);
    }
  };

  const handleTogglePaymentConfirm = async () => {
    if (myPaidConfirmed || order.status !== 'in_progress') return;
    const notice = isFreeOrder
      ? isCreator
        ? lang === 'zh'
          ? '［第一階段確認］我已確認領取 / 完成任務，請對方確認以解鎖「完成訂單」。'
          : '[Stage 1] I have confirmed receipt / completion. Please confirm to unlock Complete Order.'
        : lang === 'zh'
          ? '［第一階段確認］我已確認歸還或交付 / 完成任務，請對方確認以解鎖「完成訂單」。'
          : '[Stage 1] I have confirmed delivery / completion. Please confirm to unlock Complete Order.'
      : isCreator
        ? lang === 'zh'
          ? '［第一階段確認］我已確認付款 / 確認領取，請對方確認以解鎖「完成訂單」。'
          : '[Stage 1] I confirmed payment / receipt. Please confirm to unlock Complete Order.'
        : lang === 'zh'
          ? '［第一階段確認］我已確認收款 / 確認交付，請對方確認以解鎖「完成訂單」。'
          : '[Stage 1] I confirmed payment received / delivery. Please confirm to unlock Complete Order.';

    if (!canSyncOrderFirestore) {
      onLocalUpdateOrder?.(order.id, {
        ...(isCreator ? { creatorPaidConfirmed: true } : { accepterPaidConfirmed: true }),
        canNoFaultCancel: false,
        safetyCheckResumed: true,
        cancelRequestedByUid: undefined,
        cancelRequestedAtMs: undefined,
        lastMessageText: notice.slice(0, 200),
        lastMessageSenderUid: currentUser.id,
        lastMessageAtMs: Date.now(),
      });
    } else {
      const paymentPatch: Record<string, unknown> = {
        ...(isCreator ? { creatorPaidConfirmed: true } : { accepterPaidConfirmed: true }),
        canNoFaultCancel: false,
        safetyCheckResumed: true,
        lastMessageText: notice.slice(0, 200),
        lastMessageSenderUid: currentUser.id,
        lastMessageAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      };
      if (order.cancelRequestedByUid) {
        paymentPatch.cancelRequestedByUid = deleteField();
        paymentPatch.cancelRequestedAtMs = deleteField();
      }
      try {
        await updateDoc(doc(db, 'orders', order.id), paymentPatch);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
        return;
      }
    }

    await sendTextMessage(notice, true);
    onShowToast(
      lang === 'zh'
        ? '已確認（等待對方確認中）'
        : 'Confirmed (waiting for peer confirmation)'
    );
  };

  const handleConsentReveal = async () => {
    if (isDormRestricted || bothRevealed || iRevealed) return;
    const myNick = currentUser.nickname || currentUser.name;
    const myReal = currentUser.realName || myNick;
    const notice =
      lang === 'zh'
        ? '［身分揭曉］我已同意解除匿名（雙方皆同意後將顯示暱稱與本名）。'
        : '[Identity] I agreed to reveal my profile & real name (shown once both agree).';
    const patch: Partial<OrderItem> = {
      ...(isCreator
        ? {
            revealCreator: true,
            creatorName: myNick,
            creatorRealName: myReal,
          }
        : {
            revealAccepter: true,
            accepterName: myNick,
            accepterRealName: myReal,
          }),
      lastMessageText: notice.slice(0, 200),
      lastMessageSenderUid: currentUser.id,
      lastMessageAtMs: Date.now(),
    };
    await updateOrderFields(patch);
    await sendTextMessage(notice, true);
    onShowToast(
      lang === 'zh'
        ? '已同意解除匿名！雙方皆同意後將解鎖對方資料與歷史評價。'
        : 'Agreed to reveal identity!'
    );
  };

  const triggerCompletionCelebration = () => {
    if (celebratedOrderIdRef.current === order.id) return;
    celebratedOrderIdRef.current = order.id;
    const isIncomeRecipient = !isFreeOrder && !isPayer;
    const earnedAmount = isIncomeRecipient ? Math.max(0, resolvedTaskPrice) : 0;
    const rawDelta = 1;
    const prevTrust = Math.min(100, Math.max(0, Math.round(currentUser.trustScore)));
    const nextTrust = Math.min(100, prevTrust + rawDelta);
    const trustDelta = Math.max(0, nextTrust - prevTrust);

    setSettlementBanner({
      earnedAmount,
      displayAmount: 0,
      displayHelpDelta: 0,
      prevTrust,
      nextTrust,
      displayTrust: prevTrust,
      trustDelta,
    });
    setShowCompleteGlowOverlay(true);
    triggerHaptic('success');
    confetti({
      particleCount: 150,
      spread: 85,
      origin: { y: 0.6 },
      colors: ['#ffffff', '#e2e8f0', '#94a3b8', '#475569', '#18191D'],
    });
  };

  useEffect(() => {
    if (
      isOpen &&
      prevOrderStatusRef.current !== 'completed' &&
      order.status === 'completed'
    ) {
      triggerCompletionCelebration();
    }
    prevOrderStatusRef.current = order.status;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, order.status, order.id]);

  useEffect(() => {
    if (!settlementBanner) return;
    let rafId = 0;
    const durationMs = 820;
    const startMs = performance.now();
    const targetAmount = settlementBanner.earnedAmount;
    const startTrust = settlementBanner.prevTrust;
    const targetTrust = settlementBanner.nextTrust;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startMs) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setSettlementBanner((prev) =>
        prev
          ? {
              ...prev,
              displayAmount: Math.round(targetAmount * eased),
              displayHelpDelta: progress >= 0.35 ? 1 : 0,
              displayTrust: Math.round(startTrust + (targetTrust - startTrust) * eased),
            }
          : null
      );
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [settlementBanner?.earnedAmount, settlementBanner?.prevTrust, settlementBanner?.nextTrust]);

  const handleConfirmCompletion = async () => {
    if (!isStage1BothConfirmed || isPendingApproval || isCancelled || isPeerBlocked) return;
    const notice =
      lang === 'zh'
        ? '［結案確認］雙方已完成第一階段確認並點擊「完成訂單」，訂單正式結案！現在可於下方為對方留下星等評價。'
        : '[Order Completed] Both sides finished Stage 1 and completed the order! Please leave a star review below.';
    const patch: Partial<OrderItem> = {
      ...(isCreator ? { creatorDoneConfirmed: true } : { accepterDoneConfirmed: true }),
      status: 'completed',
      completedAtMs: Date.now(),
      lastMessageText: notice.slice(0, 200),
      lastMessageSenderUid: currentUser.id,
      lastMessageAtMs: Date.now(),
    };

    await updateOrderFields(patch);
    await sendTextMessage(notice, true);
    triggerCompletionCelebration();
    onShowToast(
      lang === 'zh'
        ? '訂單已完成並結案！請為本次互助留下星等評價。'
        : 'Order completed! Please leave a star review.'
    );
  };

  const handleConfirmBlockToggle = async () => {
    if (!peerUid || isBlockingPeer) return;
    setIsBlockingPeer(true);
    try {
      if (isPeerBlocked) {
        await onUnblockUser?.(peerUid);
      } else {
        await onBlockUser?.(peerUid, peerDisplayForBlock);
      }
      setShowBlockConfirm(false);
    } finally {
      setIsBlockingPeer(false);
    }
  };
  const peerDisplayForBlock = peerNickname || otherPartyDisplayName;

  const handleSaveAdjustDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAdjustOrderDeal || isAdjustingDeal) return;
    const parsedPrice = Math.max(0, Math.min(100000, Math.round(Number(adjustPriceInput) || 0)));
    setIsAdjustingDeal(true);
    try {
      await onAdjustOrderDeal(order, parsedPrice, adjustExtendMinutes);
      setShowAdjustDealModal(false);
    } finally {
      setIsAdjustingDeal(false);
    }
  };

  const toggleReviewTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter((tg) => tg !== tag));
    } else if (selectedTags.length < 6) {
      setSelectedTags([...selectedTags, tag]);
    }
  };

  const handleReviewPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isProcessingReviewPhoto) return;
    if (!file.type.startsWith('image/')) {
      onShowToast(lang === 'zh' ? '請選擇圖片檔案' : 'Please select an image file');
      return;
    }
    setIsProcessingReviewPhoto(true);
    try {
      const compressed = await compressImageFileToDataUrl(file, 900, 0.8);
      if (compressed.length > 240000) {
        onShowToast(
          lang === 'zh' ? '圖片容量過大，請改選較小的照片' : 'Image too large, pick a smaller photo'
        );
        return;
      }
      setReviewPhotoUrl(compressed);
    } catch {
      onShowToast(lang === 'zh' ? '圖片處理失敗，請再試一次' : 'Failed to process image');
    } finally {
      setIsProcessingReviewPhoto(false);
    }
  };

  const handleSubmitReviewForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingReview) return;
    setIsSubmittingReview(true);
    try {
      const cleanComment = reviewComment.trim();
      if (cleanComment || reviewPhotoUrl) {
        const modResult = await moderateGenericContent({
          contextType: 'review',
          text: cleanComment,
          imageDataUrls: reviewPhotoUrl ? [reviewPhotoUrl] : [],
        });
        if (modResult.flagged) {
          onModerationFlagged?.(
            lang === 'zh'
              ? modResult.reasonZh || '評價文字或圖片疑似違反平台安全規範，系統已攔截並扣分。'
              : modResult.reasonEn || 'Review text or photo flagged by AI safety moderation.',
            lang === 'zh' ? '互助評價審核' : 'Review Moderation'
          );
          return;
        }
      }
      await onSubmitReview({
        order,
        rating,
        tags: selectedTags,
        comment: cleanComment,
        photoUrl: reviewPhotoUrl || undefined,
      });
      setReviewComment('');
      setReviewPhotoUrl('');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const tagOptions = lang === 'zh' ? REVIEW_QUICK_TAGS_ZH : REVIEW_QUICK_TAGS_EN;
  const isAnyPaidConfirmed = Boolean(order.creatorPaidConfirmed || order.accepterPaidConfirmed);
  const canUseNoFaultCancel = Boolean(
    order.canNoFaultCancel &&
      order.status === 'in_progress' &&
      !isAnyPaidConfirmed &&
      !order.creatorDoneConfirmed &&
      !order.accepterDoneConfirmed
  );
  const canReport = !alreadyDismissed && !isChatLocked;
  const canRequestReveal =
    !isReportedTarget && !isDormRestricted && !isNonAnonymousTask && !bothRevealed;
  const canAdjustDeal =
    isCreator && !isChatLocked && order.status !== 'completed' && Boolean(onAdjustOrderDeal);
  const canWithdrawPendingApplication =
    !isCreator &&
    !isChatLocked &&
    isPendingApproval &&
    Boolean(onCancelOrder);
  const canRequestMutualCancel =
    !isChatLocked &&
    order.status === 'in_progress' &&
    !isAnyPaidConfirmed &&
    !order.creatorDoneConfirmed &&
    !order.accepterDoneConfirmed &&
    !order.cancelRequestedByUid &&
    !canUseNoFaultCancel &&
    Boolean(onRequestMutualCancel);

  // Single State-Driven Contextual Action Bar above message input
  const renderSingleStateBar = () => {
    if (isUnderReview) {
      return (
        <div
          className={`px-4 py-2.5 border-t text-[11px] font-medium shrink-0 ${
            isReporter
              ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/80 text-amber-950 dark:text-amber-200'
              : 'bg-white/65 dark:bg-white/[0.06] border-white/75 dark:border-white/12 text-slate-700 dark:text-neutral-200'
          }`}
        >
          {isReporter
            ? lang === 'zh'
              ? '檢舉憑證已送出，雙方對話已即時凍結，等待管理員核對'
              : 'Report submitted. Chat is frozen for both sides pending admin check.'
            : lang === 'zh'
              ? '系統連線維護中，請稍後再試'
              : 'System maintenance in progress. Please try again later.'}
        </div>
      );
    }

    if (isTerminatedViolation) {
      return (
        <div className="px-4 py-2.5 bg-rose-50 dark:bg-rose-950/50 border-t border-rose-200 dark:border-rose-800/80 text-[11px] text-rose-900 dark:text-rose-200 font-medium shrink-0">
          {isReporter
            ? lang === 'zh'
              ? '管理員已確認違規並終止此訂單，對話已維持鎖定。'
              : 'Admin confirmed violation. This order is terminated and chat remains locked.'
            : lang === 'zh'
              ? '此訂單因違反平台規範已正式終止（詳情請查看系統通知），對話維持鎖定。'
              : 'This order was terminated for a policy violation. See notifications for details.'}
        </div>
      );
    }

    if (isDisputed) {
      return (
        <div
          className={`px-4 py-2.5 border-t text-[11px] font-medium shrink-0 ${
            isReporter
              ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-200'
              : 'bg-white/65 dark:bg-white/[0.06] border-white/75 dark:border-white/12 text-slate-700 dark:text-neutral-200'
          }`}
        >
          {isReporter
            ? `${lang === 'zh' ? '此訂單已送出檢舉並暫停進行' : 'Order flagged for review'}${
                displayedDisputeReason ? `：${displayedDisputeReason}` : ''
              }`
            : lang === 'zh'
              ? '系統連線維護中，請稍後再試'
              : 'System maintenance in progress. Please try again later.'}
        </div>
      );
    }

    if (isCancelled) {
      return (
        <div className="px-4 py-2.5 bg-white/45 dark:bg-white/[0.05] border-t border-white/60 dark:border-white/10 text-[11px] text-slate-600 dark:text-neutral-300 font-medium shrink-0">
          {order.noFaultCancelledByUid
            ? lang === 'zh'
              ? '此訂單已透過「無責取消」結束（雙方皆不扣信任指數），原任務名額已釋出。'
              : 'Ended via No-Fault Cancel (no trust penalty). Task spot released.'
            : lang === 'zh'
              ? '此申請已被婉拒或取消，原任務名額已自動釋出。'
              : 'This application was declined or cancelled; task spot released.'}
        </div>
      );
    }

    // Stage 1: Pending Approval
    if (isPendingApproval) {
      if (isCreator) {
        return (
          <div className="px-3.5 py-2.5 bg-white/55 dark:bg-white/[0.05] backdrop-blur-xl border-t border-white/60 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
              {lang === 'zh' ? '待確認接單申請' : 'Pending approval'}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenPeerProfile && (
                <button
                  type="button"
                  onClick={() => onOpenPeerProfile(order)}
                  className="min-h-[36px] px-2.5 rounded-full border border-white/70 dark:border-white/15 bg-white/60 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-white/85 dark:hover:bg-white/15 text-[11px] font-semibold cursor-pointer"
                >
                  {lang === 'zh' ? '看檔案' : 'Profile'}
                </button>
              )}
              {onDeclineOrder && (
                <button
                  type="button"
                  disabled={isDeclining}
                  onClick={() => void handleDeclineClick()}
                  className="min-h-[36px] px-2.5 rounded-full border border-rose-200/80 dark:border-rose-800/80 text-rose-600 dark:text-rose-300 hover:bg-rose-50/80 dark:hover:bg-rose-950/50 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  {lang === 'zh' ? '婉拒' : 'Decline'}
                </button>
              )}
              <button
                type="button"
                disabled={isApproving || isDeclining}
                onClick={() => void handleConfirmAcceptOrder()}
                className={`min-h-[36px] px-3.5 rounded-full disabled:opacity-50 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all ${HIGH_CONTRAST_BUTTON}`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>
                  {isApproving
                    ? lang === 'zh'
                      ? '確認中...'
                      : 'Confirming...'
                    : lang === 'zh'
                      ? '確認接單'
                      : 'Confirm'}
                </span>
              </button>
            </div>
          </div>
        );
      }
      return (
        <div className="px-3.5 py-2 bg-white/45 dark:bg-white/[0.05] border-t border-white/60 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {lang === 'zh'
              ? '已送出接單申請，等待發布者審核確認'
              : 'Application sent, waiting for creator approval'}
          </span>
          {canWithdrawPendingApplication && (
            <button
              type="button"
              onClick={() => setShowCancelOrderConfirm(true)}
              className="min-h-[34px] px-2.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-[11px] font-semibold cursor-pointer shrink-0"
            >
              {lang === 'zh' ? '撤回申請' : 'Withdraw'}
            </button>
          )}
        </div>
      );
    }

    // Stage 2 (Bidirectional Stage 1 Fulfillment Lock): Applies to BOTH Paid and Free tasks until both sides confirm
    if (order.status === 'in_progress' && !isStage1BothConfirmed) {
      const stage1ButtonLabel = isFreeOrder
        ? isCreator
          ? lang === 'zh'
            ? '確認領取 / 確認完成任務'
            : 'Confirm Received / Done'
          : lang === 'zh'
            ? '確認歸還或交付 / 確認完成任務'
            : 'Confirm Delivered / Done'
        : isCreator
          ? lang === 'zh'
            ? '確認付款 / 確認領取'
            : 'Confirm Paid / Received'
          : lang === 'zh'
            ? '確認收款 / 確認交付'
            : 'Confirm Paid / Delivered';

      return (
        <div className="px-3.5 py-2.5 bg-white/55 dark:bg-white/[0.05] backdrop-blur-xl border-t border-white/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="min-w-0 flex items-center">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-50 font-mono tabular-nums truncate max-w-[160px]">
              {rewardBarDisplayText}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canUseNoFaultCancel && onNoFaultCancelOrder && (
              <>
                {onContinueTask && (
                  <button
                    type="button"
                    onClick={() => void onContinueTask(order)}
                    className={`min-h-[38px] px-3 rounded-full text-[11px] font-bold cursor-pointer transition-all ${HIGH_CONTRAST_BUTTON}`}
                  >
                    {lang === 'zh' ? '繼續任務' : 'Continue'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNoFaultCancelConfirm(true)}
                  className="min-h-[38px] px-2.5 rounded-full border border-white/70 dark:border-white/15 bg-white/60 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-white/85 dark:hover:bg-white/15 text-[11px] font-semibold cursor-pointer"
                >
                  {lang === 'zh' ? '無責取消' : 'Cancel'}
                </button>
              </>
            )}

            {myPaidConfirmed ? (
              <span className="min-h-[36px] px-3 py-1.5 rounded-full bg-amber-50/90 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/70 text-[11px] font-bold text-amber-800 dark:text-amber-200 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {lang === 'zh' ? '已確認（等待對方確認中）' : 'Confirmed (Waiting for peer)'}
                </span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void handleTogglePaymentConfirm()}
                className={`min-h-[38px] px-4 rounded-full text-xs font-bold cursor-pointer transition-all ${HIGH_CONTRAST_BUTTON}`}
              >
                {stage1ButtonLabel}
              </button>
            )}
          </div>
        </div>
      );
    }

    // Stage 3: Both sides confirmed Stage 1 -> Unlock Liquid Glass Swipe-to-Complete Capsule
    if (order.status === 'in_progress') {
      return (
        <div className="px-3.5 py-2.5 bg-white/55 dark:bg-white/[0.05] backdrop-blur-xl border-t border-white/60 dark:border-white/10 space-y-2 shrink-0">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-50 font-mono tabular-nums truncate">
              {rewardBarDisplayText}
            </span>
          </div>
          <SwipeCompleteBar onComplete={handleConfirmCompletion} lang={lang} />
        </div>
      );
    }

    // Stage 4: Completed -> Compact Review Prompt or Single-Line Done Summary
    if (order.status === 'completed') {
      if (existingReview) {
        return (
          <div className="px-4 py-2.5 bg-white/65 dark:bg-white/[0.06] border-t border-white/75 dark:border-white/12 flex items-center justify-between gap-2 text-slate-900 dark:text-neutral-100 shrink-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold min-w-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-700 dark:text-neutral-200 shrink-0" />
              <span className="truncate">
                {lang === 'zh'
                  ? `已完成互助並給予 ${existingReview.rating} 顆星評價`
                  : `Completed · Rated ${existingReview.rating} stars`}
              </span>
              {existingReview.photoUrl && (
                <button
                  type="button"
                  onClick={() => setPreviewImageUrl(existingReview.photoUrl!)}
                  className="shrink-0 w-7 h-7 rounded-lg overflow-hidden border border-white/80 dark:border-white/15 cursor-zoom-in"
                >
                  <img
                    src={existingReview.photoUrl}
                    alt="Review"
                    className="w-full h-full object-cover"
                  />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-0.5 text-amber-500 shrink-0">
                {Array.from({ length: existingReview.rating }).map((_, idx) => (
                  <Star key={idx} className="w-3 h-3 fill-amber-400 text-amber-500" />
                ))}
              </div>
              {onNavigateToLobby && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateToLobby();
                  }}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
                >
                  {lang === 'zh' ? '返回大廳' : 'Back to Lobby'}
                </button>
              )}
            </div>
          </div>
        );
      }

      return (
        <form
          onSubmit={handleSubmitReviewForm}
          className="p-3.5 bg-white/70 dark:bg-white/[0.06] border-t border-white/75 dark:border-white/12 shrink-0 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-900 dark:text-neutral-100 text-xs">
              {lang === 'zh'
                ? `為 ${otherPartyDisplayName} 評分`
                : `Rate ${otherPartyDisplayName}`}
            </span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((starVal) => (
                <button
                  key={starVal}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setRating(starVal);
                  }}
                  className="p-0.5 cursor-pointer"
                >
                  <Star
                    className={`w-4 h-4 transition-colors ${
                      starVal <= rating
                        ? 'fill-amber-400 text-amber-500'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {tagOptions.map((tg) => {
              const active = selectedTags.includes(tg);
              return (
                <button
                  key={tg}
                  type="button"
                  onClick={() => toggleReviewTag(tg)}
                  className={`px-2.5 py-1 rounded-full text-[11px] cursor-pointer transition-colors ${
                    active
                      ? `${HIGH_CONTRAST_BUTTON} font-bold`
                      : 'border bg-white/60 dark:bg-white/[0.07] text-slate-600 dark:text-neutral-300 border-white/75 dark:border-white/12 hover:bg-white/85 dark:hover:bg-white/12'
                  }`}
                >
                  {tg}
                </button>
              );
            })}
          </div>

          {reviewPhotoUrl && (
            <div className="flex items-center gap-2">
              <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-white/85 dark:border-white/15 shrink-0">
                <img
                  src={reviewPhotoUrl}
                  alt="Review preview"
                  className="w-full h-full object-cover cursor-zoom-in"
                  onClick={() => setPreviewImageUrl(reviewPhotoUrl)}
                />
                <button
                  type="button"
                  onClick={() => setReviewPhotoUrl('')}
                  aria-label={lang === 'zh' ? '移除照片' : 'Remove photo'}
                  className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              <span className="text-[10px] text-slate-500 dark:text-neutral-400">
                {lang === 'zh' ? '將隨評價公開展示於對方檔案' : 'Attached to public review'}
              </span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              ref={reviewPhotoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleReviewPhotoChange(e)}
            />
            <button
              type="button"
              disabled={isProcessingReviewPhoto}
              onClick={() => reviewPhotoInputRef.current?.click()}
              title={lang === 'zh' ? '上傳感謝照片' : 'Upload Photo'}
              aria-label={lang === 'zh' ? '上傳感謝照片' : 'Upload Photo'}
              className="min-h-[34px] px-2.5 rounded-full bg-white/70 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-white/15 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
            >
              {isProcessingReviewPhoto ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              <span>{lang === 'zh' ? '照片' : 'Photo'}</span>
            </button>
            <input
              type="text"
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder={
                lang === 'zh'
                  ? '寫一句感謝或互助心得（選填）...'
                  : 'Optional review comment...'
              }
              className="flex-1 bg-white/65 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-full px-3.5 py-1.5 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-slate-900/30 dark:focus:ring-white/30"
            />
            <button
              type="submit"
              disabled={isSubmittingReview || isProcessingReviewPhoto}
              className={`px-3.5 py-1.5 rounded-full font-bold text-xs cursor-pointer shrink-0 disabled:opacity-50 ${HIGH_CONTRAST_BUTTON}`}
            >
              {isSubmittingReview
                ? lang === 'zh'
                  ? '送出中...'
                  : 'Saving...'
                : lang === 'zh'
                  ? '送出評價'
                  : 'Submit'}
            </button>
          </div>
        </form>
      );
    }

    return null;
  };

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 ${GLASS_MODAL_BACKDROP}`}>
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative sm:rounded-[28px] w-full max-w-lg h-full sm:h-[90vh] flex flex-col overflow-hidden text-xs ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
      >
        {/* iOS 26 Floating Glass Header: Circular Back | Centered Peer Avatar + Nickname Pill | Circular ••• */}
        <header className="pt-[max(env(safe-area-inset-top),10px)] sm:pt-3 px-3 pb-2.5 bg-white/55 dark:bg-[#16181D]/65 backdrop-blur-2xl border-b border-white/75 dark:border-white/10 grid grid-cols-[1fr_auto_1fr] items-center shrink-0">
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'zh' ? '返回' : 'Back'}
              className="w-10 h-10 inline-flex items-center justify-center rounded-full bg-white/75 dark:bg-white/[0.1] border border-white/85 dark:border-white/15 text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-white/[0.18] shadow-xs cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            disabled={isReportedTarget}
            onClick={() => {
              if (!isReportedTarget) onOpenPeerProfile?.(order);
            }}
            className={`px-2 flex flex-col items-center justify-center max-w-[220px] ${
              isReportedTarget ? 'cursor-default' : 'cursor-pointer group'
            }`}
            title={
              isReportedTarget
                ? isUnderReview
                  ? lang === 'zh'
                    ? '系統連線維護中，請稍後再試'
                    : 'System maintenance in progress'
                  : lang === 'zh'
                    ? '匿名保護中，無法檢視對方資料'
                    : 'Anonymous protection active'
                : lang === 'zh'
                  ? '點擊查看對方檔案與評價'
                  : 'Tap to view peer profile'
            }
          >
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/75 dark:bg-white/[0.1] border border-white/85 dark:border-white/15 shadow-xs max-w-full">
              {peerAvatar && bothRevealed && !isReportedTarget ? (
                <img
                  src={peerAvatar}
                  alt={otherPartyDisplayName}
                  className="w-6 h-6 rounded-full object-cover border border-white/80 dark:border-white/20 shrink-0"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-[#18191D]/85 dark:bg-white/20 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  {isReportedTarget || !bothRevealed ? '匿' : otherPartyDisplayName.slice(0, 1)}
                </span>
              )}
              {isEmergency && !isReportedTarget && (
                <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" aria-hidden="true" />
              )}
              <span
                className={`text-xs font-bold text-slate-900 dark:text-slate-50 truncate ${
                  isReportedTarget ? '' : 'group-hover:underline'
                }`}
              >
                {otherPartyDisplayName}
              </span>
            </div>
            <span className="text-[10px] text-slate-500 dark:text-neutral-400 truncate max-w-full mt-1">
              {displayedTaskTitle}
            </span>
          </button>

          <div className="flex items-center justify-end">
            {isUnderReview || isReportedTarget ? (
              <button
                type="button"
                onClick={() => setShowTaskInfoModal(true)}
                className="w-10 h-10 inline-flex items-center justify-center rounded-full bg-white/75 dark:bg-white/[0.1] border border-white/85 dark:border-white/15 text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-white/[0.18] shadow-xs transition-colors cursor-pointer"
                title={lang === 'zh' ? '查看任務內容' : 'View Task Details'}
                aria-label={lang === 'zh' ? '查看任務內容' : 'View Task Details'}
              >
                <ClipboardList className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowMoreSheet(true)}
                className="w-10 h-10 inline-flex items-center justify-center rounded-full bg-white/75 dark:bg-white/[0.1] border border-white/85 dark:border-white/15 text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-white/[0.18] shadow-xs transition-colors cursor-pointer"
                aria-label={lang === 'zh' ? '更多工具與任務資訊' : 'More actions'}
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
            )}
          </div>
        </header>

        {/* iOS 26 Neutral Mesh Message Thread Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 chat-mesh-bg">
          <div className="text-center pb-2">
            <span className="inline-block px-3 py-1 rounded-full bg-white/55 dark:bg-white/[0.06] border border-white/70 dark:border-white/10 text-[10px] text-slate-500 dark:text-neutral-400">
              {isReportedTarget
                ? isUnderReview
                  ? lang === 'zh'
                    ? '系統連線維護中，請稍後再試'
                    : 'System maintenance in progress'
                  : lang === 'zh'
                    ? '此訂單已結束，對話維持鎖定'
                    : 'Order closed — chat locked'
                : isDormRestricted
                  ? lang === 'zh'
                    ? '宿區實名專屬聊天室 · 點擊右上 ••• 查看任務與工具'
                    : 'Dorm Real-ID Chat · Tap ••• for task info & tools'
                  : bothRevealed
                    ? lang === 'zh'
                      ? '點擊上方暱稱可查看評價 · 右上 ••• 查看任務內容'
                      : 'Tap name for reviews · ••• for task details'
                    : lang === 'zh'
                      ? '匿名私密對話 · 可於右上 ••• 發起解除匿名'
                      : 'Anonymous Chat · Request reveal in ••• menu'}
            </span>
          </div>

          {messages.length === 0 && (
            <div className="text-center py-12 text-slate-500 dark:text-neutral-400 text-xs">
              {lang === 'zh'
                ? '尚未有訊息，輸入訊息或使用下方快捷回覆開始聯絡'
                : 'No messages yet. Say hello or pick a quick phrase below'}
            </div>
          )}

          {messages.map((msg, idx) => {
            const prevMsg = idx > 0 ? messages[idx - 1] : null;
            const nextMsg = idx < messages.length - 1 ? messages[idx + 1] : null;
            const isSameAsPrev = Boolean(
              prevMsg &&
                prevMsg.senderUid !== 'system' &&
                msg.senderUid !== 'system' &&
                prevMsg.senderUid === msg.senderUid
            );
            const isSameAsNext = Boolean(
              nextMsg &&
                nextMsg.senderUid !== 'system' &&
                msg.senderUid !== 'system' &&
                nextMsg.senderUid === msg.senderUid
            );
            return (
              <ChatMessageBubble
                key={msg.id}
                msg={msg}
                isMe={msg.senderUid === currentUser.id}
                isFirstInGroup={!isSameAsPrev}
                isLastInGroup={!isSameAsNext}
                otherPartyDisplayName={otherPartyDisplayName}
                onPreviewImage={(url) => setPreviewImageUrl(url)}
                lang={lang}
              />
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Mutual Negotiated Cancel Pending Banner */}
        {!isChatLocked &&
          order.status === 'in_progress' &&
          order.cancelRequestedByUid &&
          !isAnyPaidConfirmed &&
          onRespondMutualCancel && (
            <div className="px-3.5 py-2.5 bg-white/65 dark:bg-white/[0.08] border-t border-white/75 dark:border-white/15 backdrop-blur-xl flex items-center justify-between gap-2 shrink-0">
              {order.cancelRequestedByUid === currentUser.id ? (
                <>
                  <span className="text-[11px] font-semibold text-slate-900 dark:text-neutral-100 truncate">
                    {lang === 'zh'
                      ? '已提出協商取消申請，等待對方點擊同意（不扣分）'
                      : 'Mutual cancel requested, awaiting peer agreement'}
                  </span>
                  <button
                    type="button"
                    disabled={isProcessingMutualCancel}
                    onClick={() => void handleRespondMutualCancelClick(false)}
                    className="min-h-[34px] px-2.5 rounded-full border border-white/70 dark:border-white/15 bg-white/65 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 text-[11px] font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {lang === 'zh' ? '撤回申請' : 'Withdraw'}
                  </button>
                </>
              ) : (
                <>
                  <span className="text-[11px] font-semibold text-slate-900 dark:text-neutral-100 leading-snug">
                    {lang === 'zh'
                      ? '對方提出協商取消訂單（同意後不扣分並釋出名額）'
                      : 'Peer requested mutual cancel (no penalty, spot released)'}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isProcessingMutualCancel}
                      onClick={() => void handleRespondMutualCancelClick(false)}
                      className="min-h-[34px] px-2.5 rounded-full border border-white/70 dark:border-white/15 bg-white/65 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {lang === 'zh' ? '婉拒' : 'Decline'}
                    </button>
                    <button
                      type="button"
                      disabled={isProcessingMutualCancel}
                      onClick={() => void handleRespondMutualCancelClick(true)}
                      className={`min-h-[34px] px-3 rounded-full text-[11px] font-bold cursor-pointer disabled:opacity-50 ${HIGH_CONTRAST_BUTTON}`}
                    >
                      {lang === 'zh' ? '同意取消' : 'Agree Cancel'}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

        {/* Mutual-Aid Completion Settlement Celebration Banner (Trust Score Count-Up + Back to Lobby) */}
        <AnimatePresence>
          {settlementBanner && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={SPRING_PHYSICS}
              className="mx-3 mb-2 px-4 py-3 rounded-2xl bg-white/88 dark:bg-[#1C1E24]/92 backdrop-blur-2xl border border-white/90 dark:border-white/20 shadow-[0_12px_32px_rgba(15,23,42,0.12)] flex items-center justify-between gap-2.5 shrink-0"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/75 dark:bg-white/[0.1] border border-white/85 dark:border-white/15 flex items-center justify-center text-slate-900 dark:text-neutral-50 shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-neutral-50 truncate">
                    {lang === 'zh' ? '互助任務結案完成' : 'Mutual Aid Completed'}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] font-mono tabular-nums">
                    <span className="font-bold text-slate-800 dark:text-neutral-100">
                      {lang === 'zh'
                        ? `信任 ${settlementBanner.prevTrust} → ${settlementBanner.displayTrust} (+${settlementBanner.trustDelta})`
                        : `Trust ${settlementBanner.prevTrust} → ${settlementBanner.displayTrust} (+${settlementBanner.trustDelta})`}
                    </span>
                    <span className="font-bold text-slate-700 dark:text-neutral-200">
                      +{settlementBanner.displayHelpDelta} {lang === 'zh' ? '互助次數' : 'Help'}
                    </span>
                    {settlementBanner.earnedAmount > 0 && (
                      <span className="font-bold text-slate-900 dark:text-neutral-50">
                        +NT$ {settlementBanner.displayAmount.toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {onNavigateToLobby && (
                  <button
                    type="button"
                    onClick={() => {
                      setSettlementBanner(null);
                      onClose();
                      onNavigateToLobby();
                    }}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap ${HIGH_CONTRAST_BUTTON}`}
                  >
                    {lang === 'zh' ? '返回大廳' : 'Back to Lobby'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSettlementBanner(null)}
                  aria-label={lang === 'zh' ? '關閉結算提示' : 'Dismiss'}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Single State-Driven Contextual Action Bar */}
        {renderSingleStateBar()}

        {/* Quick Phrases Strip */}
        {!isMessagingDisabled && order.status !== 'completed' && (
          <div className="px-3 py-2 bg-white/45 dark:bg-white/[0.04] backdrop-blur-xl border-t border-white/50 dark:border-white/10 flex items-center gap-1.5 overflow-x-auto shrink-0">
            <span className="text-[10px] text-slate-400 dark:text-slate-500 shrink-0 font-medium">
              {t.quickPhrases}:
            </span>
            {quickPhrases.map((phrase, i) => (
              <button
                key={i}
                type="button"
                onClick={() => void sendTextMessage(phrase)}
                className="px-2.5 py-1 bg-white/65 dark:bg-white/10 hover:bg-white/90 dark:hover:bg-white/20 border border-white/60 dark:border-white/15 text-slate-700 dark:text-slate-200 rounded-full text-[11px] whitespace-nowrap transition-colors cursor-pointer shrink-0"
              >
                {phrase}
              </button>
            ))}
          </div>
        )}

        {/* Message Input Bar + Real Image Upload (Disabled Composer for Frozen / Locked / Blocked States) */}
        {isMessagingDisabled ? (
          <div
            aria-disabled="true"
            className="px-3 pt-2.5 pb-[max(env(safe-area-inset-bottom),10px)] bg-white/55 dark:bg-white/[0.06] backdrop-blur-xl border-t border-white/60 dark:border-white/10 flex items-center gap-2 shrink-0"
          >
            <button
              type="button"
              disabled
              aria-label={lang === 'zh' ? '上傳圖片（已停用）' : 'Upload image disabled'}
              className="w-10 h-10 flex items-center justify-center rounded-full bg-white/50 dark:bg-white/[0.06] border border-white/70 dark:border-white/10 text-slate-400 dark:text-neutral-500 opacity-50 cursor-not-allowed shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>

            <input
              type="text"
              disabled
              value=""
              readOnly
              placeholder={
                isPeerBlocked
                  ? lang === 'zh'
                    ? '已封鎖或遭對方封鎖，無法發送訊息'
                    : 'Blocked — messaging disabled'
                  : isLowTrustPendingLocked
                    ? lang === 'zh'
                      ? '信任指數低於 60 分，暫停傳送訊息'
                      : 'Trust < 60: messaging locked'
                    : isUnderReview || isDisputed
                      ? lang === 'zh'
                        ? '對話暫時凍結中，目前無法傳送訊息'
                        : 'Chat temporarily frozen — cannot send messages'
                      : isTerminatedViolation
                        ? lang === 'zh'
                          ? '此訂單已終止，對話維持鎖定'
                          : 'Order terminated — chat locked'
                        : lang === 'zh'
                          ? '此訂單已結束，無法再發送訊息'
                          : 'Order closed — messaging disabled'
              }
              className="flex-1 min-h-[40px] bg-white/45 dark:bg-white/[0.04] border border-white/65 dark:border-white/10 rounded-full px-4 py-2 text-xs text-slate-500 dark:text-neutral-400 placeholder:text-slate-500 dark:placeholder:text-neutral-400 cursor-not-allowed opacity-75"
            />

            <button
              type="button"
              disabled
              aria-label={lang === 'zh' ? '發送（已停用）' : 'Send disabled'}
              className="w-10 h-10 rounded-full bg-slate-300 dark:bg-white/10 text-slate-500 dark:text-neutral-500 opacity-50 cursor-not-allowed flex items-center justify-center shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSendForm}
            className="px-3 pt-2.5 pb-[max(env(safe-area-inset-bottom),10px)] bg-white/55 dark:bg-white/[0.06] backdrop-blur-xl border-t border-white/60 dark:border-white/10 flex items-center gap-2 shrink-0"
          >
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleImageFileChange(e)}
            />
            <button
              type="button"
              disabled={isUploadingImage}
              onClick={() => imageInputRef.current?.click()}
              className="w-10 h-10 flex items-center justify-center rounded-full bg-white/80 dark:bg-white/[0.1] border border-white/85 dark:border-white/15 text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/20 shadow-xs transition-colors cursor-pointer disabled:opacity-40 shrink-0"
              title={lang === 'zh' ? '上傳圖片' : 'Upload image'}
              aria-label={lang === 'zh' ? '上傳圖片' : 'Upload image'}
            >
              {isUploadingImage ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
            </button>

            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={lang === 'zh' ? '輸入訊息...' : 'Message...'}
              className="flex-1 min-h-[40px] bg-white/75 dark:bg-white/[0.08] border border-white/85 dark:border-white/15 rounded-full px-4 py-2 text-xs text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-slate-900/30 dark:focus:ring-white/30"
            />

            <button
              type="submit"
              disabled={!inputText.trim() || isSending}
              aria-label={lang === 'zh' ? '發送' : 'Send'}
              className={`w-10 h-10 disabled:opacity-40 font-bold rounded-full transition-all cursor-pointer flex items-center justify-center shrink-0 ${HIGH_CONTRAST_BUTTON}`}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* Centered Liquid Glass Action Modal (Triggered by •••) */}
        <AnimatePresence>
          {showMoreSheet && !isUnderReview && !isReportedTarget && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className={`absolute inset-0 z-30 flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}
              onClick={() => setShowMoreSheet(false)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 10 }}
                transition={SPRING_PHYSICS}
                className={`relative w-full max-w-sm rounded-[28px] overflow-hidden ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-5 py-3.5 flex items-center justify-between border-b border-slate-200/60 dark:border-white/10">
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-slate-50 truncate">
                      {displayedTaskTitle}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-300 truncate mt-0.5">
                      {localizedLocation} · {rewardBarDisplayText} · {displayTime}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowMoreSheet(false)}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-white/70 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 text-slate-500 hover:text-slate-800 dark:text-slate-300 dark:hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="divide-y divide-slate-200/50 dark:divide-white/10 max-h-[65vh] overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreSheet(false);
                      setShowTaskInfoModal(true);
                    }}
                    className="w-full min-h-[48px] px-5 flex items-center gap-3 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <ClipboardList className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                    <span>{lang === 'zh' ? '查看任務內容' : 'View Task Details'}</span>
                  </button>

                  {onOpenPeerProfile && !isReportedTarget && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreSheet(false);
                        onOpenPeerProfile(order);
                      }}
                      className="w-full min-h-[48px] px-5 flex items-center gap-3 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <IdCard className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span>{lang === 'zh' ? '查看對方檔案與評價' : 'Peer Profile & Reviews'}</span>
                    </button>
                  )}

                  <div>
                    <button
                      type="button"
                      onClick={() => setShowCalendarOptions((prev) => !prev)}
                      aria-expanded={showCalendarOptions}
                      className="w-full min-h-[48px] px-5 flex items-center justify-between gap-3 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-3">
                        <CalendarPlus className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span>{lang === 'zh' ? '加入行事曆' : 'Add to Calendar'}</span>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                          showCalendarOptions ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {showCalendarOptions && (
                      <div className="bg-slate-900/[0.03] dark:bg-white/[0.04] divide-y divide-slate-200/50 dark:divide-white/10 border-t border-slate-200/50 dark:border-white/10">
                        <button
                          type="button"
                          onClick={() => {
                            downloadOrderIcsFile(order, lang, isFreeOrder, paymentLabel);
                            setShowCalendarOptions(false);
                            setShowMoreSheet(false);
                            onShowToast(
                              lang === 'zh'
                                ? '已下載手機行事曆檔（.ics），請點選「加入」匯入行程'
                                : 'Calendar file (.ics) downloaded — tap Add to import.'
                            );
                          }}
                          className="w-full min-h-[46px] pl-12 pr-5 flex items-center gap-2.5 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <span>
                            {lang === 'zh'
                              ? '加入手機本機行事曆（Apple / 內建日曆）'
                              : 'Add to Phone Calendar (Apple / Built-in)'}
                          </span>
                        </button>

                        <a
                          href={buildGoogleCalendarUrl(order, lang, isFreeOrder, paymentLabel)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            setShowCalendarOptions(false);
                            setShowMoreSheet(false);
                          }}
                          className="w-full min-h-[46px] pl-12 pr-5 flex items-center gap-2.5 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <span>
                            {lang === 'zh'
                              ? '加入 Google 行事曆'
                              : 'Add to Google Calendar'}
                          </span>
                        </a>
                      </div>
                    )}
                  </div>

                  {canRequestReveal && (
                    <button
                      type="button"
                      disabled={iRevealed}
                      onClick={() => {
                        setShowMoreSheet(false);
                        void handleConsentReveal();
                      }}
                      className="w-full min-h-[48px] px-5 flex items-center gap-3 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-900/5 dark:hover:bg-white/10 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Unlock className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span>
                        {iRevealed
                          ? lang === 'zh'
                            ? '✓ 已同意解除匿名（等待對方）'
                            : '✓ Reveal Agreed (Awaiting Peer)'
                          : lang === 'zh'
                            ? '申請／同意解除匿名'
                            : 'Request / Agree to Reveal ID'}
                      </span>
                    </button>
                  )}

                  {canAdjustDeal && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreSheet(false);
                        setAdjustPriceInput(String(order.taskPrice ?? 0));
                        setAdjustExtendMinutes(0);
                        setShowAdjustDealModal(true);
                      }}
                      className="w-full min-h-[48px] px-5 flex items-center gap-3 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span>{lang === 'zh' ? '修改價格或延長時間' : 'Edit Price or Extend Time'}</span>
                    </button>
                  )}

                  {canWithdrawPendingApplication && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreSheet(false);
                        setShowCancelOrderConfirm(true);
                      }}
                      className="w-full min-h-[48px] px-5 flex items-center gap-3 text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Ban className="w-4 h-4 shrink-0" />
                      <span>{lang === 'zh' ? '撤回接單申請' : 'Withdraw Application'}</span>
                    </button>
                  )}

                  {canRequestMutualCancel && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreSheet(false);
                        setShowMutualCancelConfirm(true);
                      }}
                      className="w-full min-h-[48px] px-5 flex items-center gap-3 text-left text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 transition-colors cursor-pointer"
                    >
                      <Ban className="w-4 h-4 shrink-0" />
                      <span>{lang === 'zh' ? '申請協商取消' : 'Request Mutual Cancel'}</span>
                    </button>
                  )}

                  {canReport && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreSheet(false);
                        onOpenDispute(order);
                      }}
                      className="w-full min-h-[48px] px-5 flex items-center gap-3 text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span>{lang === 'zh' ? '檢舉此案件' : 'Report This Order'}</span>
                    </button>
                  )}

                  {peerUid && isPeerBlocked && onUnblockUser && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreSheet(false);
                        setShowBlockConfirm(true);
                      }}
                      className="w-full min-h-[48px] px-5 flex items-center gap-3 text-left text-xs font-semibold text-slate-800 dark:text-neutral-100 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Ban className="w-4 h-4 shrink-0" />
                      <span>{lang === 'zh' ? '解除封鎖此用戶' : 'Unblock User'}</span>
                    </button>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Lightbox Image Preview */}
      {previewImageUrl && (
        <div
          className={`fixed inset-0 z-[70] flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}
          onClick={() => setPreviewImageUrl(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewImageUrl(null)}
            aria-label={lang === 'zh' ? '關閉圖片' : 'Close image'}
            className="absolute top-[max(env(safe-area-inset-top),16px)] right-4 p-2 rounded-full bg-[#18191D]/80 text-white hover:bg-[#25272D] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={previewImageUrl}
            alt="Full preview"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}

      {/* Cancel Order Confirmation Modal (Accepter) */}
      {showCancelOrderConfirm && (
        <div className={`fixed inset-0 z-[60] flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}>
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={SPRING_PHYSICS}
            className={`relative rounded-[28px] max-w-sm w-full p-5 space-y-4 text-xs overflow-hidden ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
          >
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                {lang === 'zh' ? '確定要取消接單嗎？' : 'Cancel This Order?'}
              </h3>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {isPendingApproval
                  ? lang === 'zh'
                    ? '撤回接單申請後，此筆對話將會關閉並結束。'
                    : 'Withdrawing your application will close this order thread.'
                  : lang === 'zh'
                    ? '取消進行中的接單後，此筆訂單將終止，並自動將 1 個名額釋出回大廳供其他同學接單。'
                    : 'Cancelling this active order will terminate it and release 1 quota spot back to the task lobby.'}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isCancellingOrder}
                onClick={() => setShowCancelOrderConfirm(false)}
                className="px-4 py-2 rounded-full border border-white/70 dark:border-white/15 bg-white/55 dark:bg-white/[0.06] text-slate-700 dark:text-neutral-200 hover:bg-white/80 dark:hover:bg-white/12 font-semibold cursor-pointer"
              >
                {lang === 'zh' ? '繼續接單' : 'Keep Order'}
              </button>
              <button
                type="button"
                disabled={isCancellingOrder}
                onClick={() => void handleConfirmCancelOrder()}
                className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                {isCancellingOrder
                  ? lang === 'zh'
                    ? '處理中...'
                    : 'Cancelling...'
                  : lang === 'zh'
                    ? '確定取消接單'
                    : 'Confirm Cancel'}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Mutual Negotiated Cancel Confirmation Modal */}
      {showMutualCancelConfirm && (
        <div className={`fixed inset-0 z-[60] flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}>
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={SPRING_PHYSICS}
            className={`relative rounded-[28px] max-w-sm w-full p-5 space-y-4 text-xs overflow-hidden ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
          >
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50">
                {lang === 'zh' ? '申請協商取消訂單？' : 'Request Mutual Cancellation?'}
              </h3>
              <p className="text-slate-600 dark:text-neutral-300 leading-relaxed">
                {lang === 'zh'
                  ? '訂單成立後不可單方面取消。提出後須由對方在聊天室內點擊「同意取消」，訂單才會解除並釋出名額回大廳（雙方皆不扣信任分）。'
                  : 'Confirmed orders require both sides to agree. The order cancels with zero trust penalty only after your peer taps Agree Cancel.'}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isProcessingMutualCancel}
                onClick={() => setShowMutualCancelConfirm(false)}
                className="px-4 py-2 rounded-full border border-white/70 dark:border-white/15 bg-white/55 dark:bg-white/[0.06] text-slate-700 dark:text-neutral-200 hover:bg-white/80 dark:hover:bg-white/12 font-semibold cursor-pointer"
              >
                {lang === 'zh' ? '再想想' : 'Back'}
              </button>
              <button
                type="button"
                disabled={isProcessingMutualCancel}
                onClick={() => void handleConfirmMutualCancelRequest()}
                className={`px-4 py-2 rounded-full disabled:opacity-50 font-bold cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
              >
                {isProcessingMutualCancel
                  ? lang === 'zh'
                    ? '送出中...'
                    : 'Sending...'
                  : lang === 'zh'
                    ? '送出協商申請'
                    : 'Send Request'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
      {showAdjustDealModal && (
        <div className={`fixed inset-0 z-[60] flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}>
          <motion.form
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={SPRING_PHYSICS}
            onSubmit={handleSaveAdjustDeal}
            className={`relative rounded-[28px] max-w-sm w-full p-5 space-y-4 text-xs overflow-hidden ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50">
                {lang === 'zh' ? '修改價格或延長時間' : 'Adjust Price or Deadline'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAdjustDealModal(false)}
                className="w-8 h-8 rounded-full bg-white/70 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-neutral-200">
                {lang === 'zh' ? '調整金額 (NT$，0 為免費互助)' : 'Price (NT$, 0 for free)'}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={adjustPriceInput}
                  onChange={(e) => setAdjustPriceInput(e.target.value)}
                  className="flex-1 bg-white/65 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 dark:text-neutral-50 focus:outline-none focus:ring-1 focus:ring-slate-900/30 dark:focus:ring-white/30"
                />
                {[10, 30].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() =>
                      setAdjustPriceInput(String(Math.max(0, (Number(adjustPriceInput) || 0) + delta)))
                    }
                    className="px-2.5 py-2 rounded-xl bg-white/60 dark:bg-white/[0.08] hover:bg-white/85 dark:hover:bg-white/15 border border-white/70 dark:border-white/12 text-slate-800 dark:text-neutral-100 font-bold text-[11px] cursor-pointer"
                  >
                    +{delta}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-neutral-200">
                {lang === 'zh' ? '延長任務截止時間' : 'Extend Deadline'}
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { mins: 0, label: lang === 'zh' ? '不變更' : 'Keep' },
                  { mins: 30, label: '+30m' },
                  { mins: 60, label: '+1h' },
                  { mins: 120, label: '+2h' },
                ].map((opt) => (
                  <button
                    key={opt.mins}
                    type="button"
                    onClick={() => setAdjustExtendMinutes(opt.mins)}
                    className={`py-2 rounded-xl text-[11px] font-semibold cursor-pointer transition-colors ${
                      adjustExtendMinutes === opt.mins
                        ? HIGH_CONTRAST_BUTTON
                        : 'border bg-white/60 dark:bg-white/[0.06] text-slate-600 dark:text-neutral-300 border-white/70 dark:border-white/12'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAdjustDealModal(false)}
                className="px-4 py-2 rounded-full border border-white/70 dark:border-white/15 bg-white/55 dark:bg-white/[0.06] text-slate-600 dark:text-neutral-300 font-semibold cursor-pointer"
              >
                {lang === 'zh' ? '取消' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isAdjustingDeal}
                className={`px-4 py-2 rounded-full disabled:opacity-50 font-bold cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
              >
                {isAdjustingDeal
                  ? lang === 'zh'
                    ? '更新中...'
                    : 'Saving...'
                  : lang === 'zh'
                    ? '儲存更新'
                    : 'Save Changes'}
              </button>
            </div>
          </motion.form>
        </div>
      )}

      {/* No-Fault Cancel Confirmation Sub-Modal */}
      {showNoFaultCancelConfirm && (
        <div className={`fixed inset-0 z-[60] flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}>
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={SPRING_PHYSICS}
            className={`relative rounded-[28px] max-w-sm w-full p-5 space-y-4 text-xs overflow-hidden ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
          >
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50">
                {lang === 'zh' ? '確認無責取消訂單？' : 'Confirm No-Fault Cancellation?'}
              </h3>
              <p className="text-slate-600 dark:text-neutral-300 leading-relaxed">
                {lang === 'zh'
                  ? '取消後雙方皆不會扣除任何信任指數，此筆訂單將無條件結束，並自動釋出 1 個任務名額回大廳供其他同學接單。'
                  : 'Neither party will receive any trust score penalty. The order will be cancelled unconditionally and 1 task spot will be released back to the feed.'}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isNoFaultCancelling}
                onClick={() => setShowNoFaultCancelConfirm(false)}
                className="px-4 py-2 rounded-full border border-white/70 dark:border-white/15 bg-white/55 dark:bg-white/[0.06] text-slate-700 dark:text-neutral-200 hover:bg-white/80 dark:hover:bg-white/12 font-semibold cursor-pointer"
              >
                {lang === 'zh' ? '繼續合作' : 'Keep Order'}
              </button>
              <button
                type="button"
                disabled={isNoFaultCancelling}
                onClick={() => void handleConfirmNoFaultCancel()}
                className={`px-4 py-2 rounded-full disabled:opacity-50 font-bold cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
              >
                {isNoFaultCancelling
                  ? lang === 'zh'
                    ? '處理中...'
                    : 'Processing...'
                  : lang === 'zh'
                    ? '確認無責取消'
                    : 'Confirm Cancel'}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Task Content Details Sub-Modal */}
      {showTaskInfoModal && (
        <div className={`fixed inset-0 z-[60] flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}>
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={SPRING_PHYSICS}
            className={`relative rounded-[28px] max-w-md w-full overflow-hidden text-xs flex flex-col max-h-[85vh] ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
          >
            <div className={`px-5 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-4 flex items-center justify-between shrink-0 ${CHARCOAL_MODAL_HEADER}`}>
              <div className="flex items-center gap-2 min-w-0">
                <ClipboardList className="w-4 h-4 text-slate-700 dark:text-neutral-200 shrink-0" />
                <h3 className="text-sm font-bold truncate">
                  {lang === 'zh' ? '任務完整內容' : 'Full Task Details'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTaskInfoModal(false)}
                className="w-8 h-8 rounded-full bg-white/70 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 flex items-center justify-center text-slate-500 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
              <div>
                <span className="text-[10px] font-bold text-slate-400 dark:text-neutral-400 uppercase block mb-1">
                  {lang === 'zh' ? '任務標題' : 'Task Title'}
                </span>
                <h4 className="text-sm font-bold text-slate-900 dark:text-neutral-50 leading-snug">
                  {displayedTaskTitle}
                </h4>
              </div>

              {effectiveTask?.imageUrl && (
                <div className="rounded-2xl overflow-hidden border border-white/75 dark:border-white/15 bg-black/5">
                  <img
                    src={effectiveTask.imageUrl}
                    alt={displayedTaskTitle}
                    className="w-full max-h-56 object-cover"
                  />
                </div>
              )}

              <div>
                <span className="text-[10px] font-bold text-slate-400 dark:text-neutral-400 uppercase block mb-1">
                  {lang === 'zh' ? '完整內文說明' : 'Description'}
                </span>
                <div className="bg-white/60 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl p-3.5 text-slate-700 dark:text-neutral-200 leading-relaxed whitespace-pre-line">
                  {displayedTaskDesc ||
                    (lang === 'zh'
                      ? '此任務暫無額外補充內文。'
                      : 'No additional task description provided.')}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 bg-white/60 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl space-y-0.5">
                  <span className="text-[10px] text-slate-500 dark:text-neutral-400 font-semibold flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    <span>{lang === 'zh' ? '約定政大地標' : 'Campus Landmark'}</span>
                  </span>
                  <span className="font-bold text-slate-900 dark:text-neutral-50 block">
                    {localizedLocation}
                  </span>
                </div>

                <div className="p-3 bg-white/60 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl space-y-0.5">
                  <span className="text-[10px] text-slate-500 dark:text-neutral-400 font-semibold flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    <span>{lang === 'zh' ? '剩餘／總份數' : 'Remaining / Total'}</span>
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-neutral-50 block">
                    {effectiveTask?.remainingQuota !== undefined &&
                    effectiveTask?.totalQuota !== undefined
                      ? lang === 'zh'
                        ? `剩餘 ${effectiveTask.remainingQuota} / ${effectiveTask.totalQuota} 份`
                        : `${effectiveTask.remainingQuota} / ${effectiveTask.totalQuota} left`
                      : lang === 'zh'
                        ? '1 / 1 份'
                        : '1 / 1'}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-white/60 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800 dark:text-neutral-100 flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5 text-slate-600 dark:text-neutral-300" />
                    <span>{rewardBarDisplayText}</span>
                  </span>
                  <span className="text-[10px] font-semibold text-slate-800 dark:text-neutral-100 bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 px-2 py-0.5 rounded-md">
                    {directionBadgeText}
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-neutral-300">
                  {lang === 'zh' ? '付款方式：' : 'Payment: '}
                  {paymentLabel}
                </div>
                {displayedPaymentNote && !isFreeOrder && (
                  <div className="text-[11px] text-slate-600 dark:text-neutral-300 font-mono">
                    {lang === 'zh' ? '收款備註：' : 'Note: '}
                    {displayedPaymentNote}
                  </div>
                )}
              </div>

              <div className="p-3 bg-white/60 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-neutral-300 font-semibold flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-neutral-400" />
                  <span>{lang === 'zh' ? '截止時間' : 'Deadline'}</span>
                </span>
                <div className="text-right font-mono">
                  <span className="font-bold text-slate-900 dark:text-slate-50 block tabular-nums">
                    {taskExpireAtMs
                      ? new Date(taskExpireAtMs).toLocaleString(
                          lang === 'zh' ? 'zh-TW' : 'en-US',
                          {
                            month: 'numeric',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          }
                        )
                      : displayTime}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">{displayTime}</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-white/45 dark:bg-white/[0.04] backdrop-blur-xl border-t border-white/50 dark:border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => setShowTaskInfoModal(false)}
                className={`w-full py-2.5 rounded-full font-bold cursor-pointer transition-all ${HIGH_CONTRAST_BUTTON}`}
              >
                {lang === 'zh' ? '關閉並返回聊天室' : 'Close & Return to Chat'}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Block / Unblock Peer Confirmation Modal */}
      {showBlockConfirm && peerUid && (
        <div className={`fixed inset-0 z-[60] flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}>
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={SPRING_PHYSICS}
            className={`relative rounded-[28px] max-w-sm w-full p-5 space-y-4 text-xs overflow-hidden ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
          >
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50">
                {isPeerBlocked
                  ? lang === 'zh'
                    ? '確定解除封鎖此用戶？'
                    : 'Unblock This User?'
                  : lang === 'zh'
                    ? '確定封鎖此用戶？'
                    : 'Block This User?'}
              </h3>
              <p className="text-slate-600 dark:text-neutral-300 leading-relaxed">
                {isPeerBlocked
                  ? lang === 'zh'
                    ? `解除封鎖 ${peerDisplayForBlock} 後，雙方將恢復看見彼此的任務與對話權限。`
                    : `Unblocking ${peerDisplayForBlock} restores mutual visibility and messaging.`
                  : lang === 'zh'
                    ? `封鎖 ${peerDisplayForBlock} 後，雙方將互相隱藏任務卡片，且無法申請接單或發送訊息。`
                    : `Blocking ${peerDisplayForBlock} hides tasks mutually and disables claiming or messaging.`}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isBlockingPeer}
                onClick={() => setShowBlockConfirm(false)}
                className="px-4 py-2 rounded-full border border-white/70 dark:border-white/15 bg-white/55 dark:bg-white/[0.06] text-slate-700 dark:text-neutral-200 hover:bg-white/80 dark:hover:bg-white/12 font-semibold cursor-pointer"
              >
                {lang === 'zh' ? '取消' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isBlockingPeer}
                onClick={() => void handleConfirmBlockToggle()}
                className={`px-4 py-2 rounded-full disabled:opacity-50 font-bold cursor-pointer ${
                  isPeerBlocked
                    ? HIGH_CONTRAST_BUTTON
                    : 'bg-rose-600 hover:bg-rose-700 text-white'
                }`}
              >
                {isBlockingPeer
                  ? lang === 'zh'
                    ? '處理中...'
                    : 'Processing...'
                  : isPeerBlocked
                    ? lang === 'zh'
                      ? '確認解除封鎖'
                      : 'Confirm Unblock'
                    : lang === 'zh'
                      ? '確認封鎖'
                      : 'Confirm Block'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
      {/* Dismissible Frozen Chat Notice Modal */}
      {showFrozenChatNoticeModal && (isUnderReview || isDisputed) && (
        <div
          className={`fixed inset-0 z-[65] flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}
          onClick={() => setShowFrozenChatNoticeModal(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={SPRING_PHYSICS}
            onClick={(e) => e.stopPropagation()}
            className={`relative rounded-[28px] max-w-sm w-full p-5 space-y-4 text-xs overflow-hidden ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-amber-500/15 dark:bg-amber-500/20 border border-amber-300/60 dark:border-amber-500/35 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50">
                  {lang === 'zh' ? '對話暫時凍結' : 'Chat Temporarily Frozen'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowFrozenChatNoticeModal(false)}
                aria-label={lang === 'zh' ? '關閉' : 'Close'}
                className="w-8 h-8 rounded-full bg-white/70 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-neutral-300 dark:hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5 text-slate-700 dark:text-neutral-200 leading-relaxed">
              <p className="font-semibold text-slate-900 dark:text-neutral-50">
                {lang === 'zh'
                  ? '對話暫時凍結中，目前無法傳送新訊息'
                  : 'Chat is temporarily frozen; sending new messages is disabled.'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                {isReporter
                  ? lang === 'zh'
                    ? '您的檢舉與佐證已送交管理員核對，關閉此視窗後仍可瀏覽歷史訊息與查看任務詳情。'
                    : 'Your report is being reviewed. You can dismiss this notice to read history and view task details.'
                  : lang === 'zh'
                    ? '系統連線維護中，請稍後再試；關閉此視窗後仍可瀏覽歷史訊息與查看任務詳情。'
                    : 'System maintenance in progress. You can still view history and task details after closing this notice.'}
              </p>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowFrozenChatNoticeModal(false)}
                className={`w-full py-2.5 rounded-full font-bold cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
              >
                {lang === 'zh' ? '我知道了' : 'Got It'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
      <OrderCompleteGlowOverlay
        visible={showCompleteGlowOverlay}
        onFinish={() => setShowCompleteGlowOverlay(false)}
        lang={lang}
      />
    </div>
  );
};
