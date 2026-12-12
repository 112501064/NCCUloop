import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, MotionConfig } from 'motion/react';
import {
  BRIGHT_MODAL_CARD,
  CHARCOAL_MODAL_HEADER,
  GLASS_MODAL_BACKDROP,
  HIGH_CONTRAST_BUTTON,
  IRIDESCENT_MODAL_FRAME,
  SPRING_PHYSICS,
} from './utils/glass';
import { PrimaryTaskCategory, getCategoryLabel } from './utils/categories';
import { triggerHaptic } from './utils/haptics';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocs,
  limit,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  addDoc,
  collection,
  query,
  where,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  QueryDocumentSnapshot,
  DocumentData,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  dispatchPwaNotification,
  findMatchingSubscribedTag,
  hasPushedEvent,
  isTaskInterestingToUser,
  markEventPushed,
  PwaPushPayload,
} from './utils/pushNotifications';
import {
  getEffectiveMutualDirection,
  isAdminEmail,
  isAllowedNccuEmail,
} from './config/appConfig';
import {
  UserProfile,
  PublicProfileItem,
  RatingStats,
  PostItem,
  OrderItem,
  OrderMessage,
  ReviewItem,
  ReportItem,
  NotificationItem,
  CampusZone,
  DisputeCategory,
  Language,
  PaymentMethod,
  PaymentDirection,
  PostCategory,
  TimeOption,
  PostStatus,
  BiologicalSex,
  SexRestriction,
  ThemePreference,
  TipKey,
  SeenTipsMap,
  FeedbackItem,
  FeedbackCategory,
  FeedbackStatus,
  UserBlockItem,
  LowScoreUserSummary,
  ModerationPenaltyItem,
} from './types';
import { DEMO_USERS, INITIAL_POSTS } from './data/mockData';
import { formatRemainingMinutes } from './utils/formatters';
import {
  Coordinates,
  isFemaleDormLocationName,
  isMaleDormLocationName,
  localizeLocationName,
  resolveLandmarkCoordinates,
} from './utils/lbs';
import { AppHeader } from './components/AppHeader';
import { BottomNavigation, AppNavTab } from './components/BottomNavigation';
import { FeedView } from './components/FeedView';
import { ChatsView } from './components/ChatsView';
import { ProfileView } from './components/ProfileView';
import { TaskDetailModal } from './components/TaskDetailModal';
import { PostCreateModal } from './components/PostCreateModal';
import { TranscriptVerifyModal } from './components/TranscriptVerifyModal';
import { ChatRoomModal } from './components/ChatRoomModal';
import { PeerProfileModal } from './components/PeerProfileModal';
import { ReportDisputeModal } from './components/ReportDisputeModal';
import { AdminReviewModal } from './components/AdminReviewModal';
import { NotificationsModal } from './components/NotificationsModal';
import { FeedbackSupportModal } from './components/FeedbackSupportModal';
import { PersonalCalendarModal } from './components/PersonalCalendarModal';
import { OnboardingGate } from './components/OnboardingGate';
import { FeatureOnboardingModal } from './components/FeatureOnboardingModal';
import { PwaInstallGuideModal } from './components/PwaInstallGuideModal';
import { ThreePermissionsOnboardingModal } from './components/DevicePermissionsCard';
import { OnboardingTagsBubbleModal } from './components/OnboardingTagsBubbleModal';
import { downloadOrderIcsFile } from './utils/calendar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ContextualFeatureTip } from './components/ContextualFeatureTip';
import { SplashScreen, SPLASH_SESSION_KEY } from './components/SplashScreen';
import { AiModerationWarningModal } from './components/AiModerationWarningModal';
import { moderateTaskContent } from './utils/aiModeration';
import {
  CheckCircle2,
  Trash2,
  AlertTriangle,
  Loader2,
  X,
  Star,
  ShieldCheck,
  GraduationCap,
} from 'lucide-react';

const STORAGE_KEYS = {
  ONBOARDED: 'nccu_loop_onboarded_v1',
  USER: 'nccu_loop_user_v1',
  POSTS: 'nccu_loop_posts_v1',
  DRAFTS: 'nccu_loop_drafts_v1',
  DELETED_POSTS: 'nccu_loop_deleted_posts_v1',
  FIRESTORE_SEEDED: 'nccu_loop_firestore_seeded_v1',
  ORDERS: 'nccu_loop_orders_v1',
  ORDER_MSGS: 'nccu_loop_order_msgs_v1',
  REVIEWS: 'nccu_loop_reviews_v1',
  REPORTS: 'nccu_loop_reports_v1',
  NOTIFICATIONS: 'nccu_loop_notifications_v1',
  FEEDBACKS: 'nccu_loop_feedbacks_v1',
  MOD_PENALTIES: 'nccu_loop_mod_penalties_v1',
  BLOCKS: 'nccu_loop_blocks_v1',
  LOCAL_PROFILES: 'nccu_loop_profiles_v1',
  CHAT_READ: 'nccu_loop_chat_read_v1',
  SEEN_TIPS: 'nccu_loop_seen_tips_v1',
  SEEN_NOTIFS: 'nccu_loop_seen_notifs_v1',
  THEME: 'nccu_loop_theme_v1',
  LANG: 'nccu_loop_lang_v1',
};

const DEFAULT_SEEN_TIPS: SeenTipsMap = {
  map: false,
  post: false,
  chatRoom: false,
  profile: false,
};

function normalizeSeenTips(raw: unknown): SeenTipsMap {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    map: Boolean(r.map),
    post: Boolean(r.post),
    chatRoom: Boolean(r.chatRoom),
    profile: Boolean(r.profile),
  };
}

function mergeSeenTips(a?: Partial<SeenTipsMap>, b?: Partial<SeenTipsMap>): SeenTipsMap {
  return {
    map: Boolean(a?.map || b?.map),
    post: Boolean(a?.post || b?.post),
    chatRoom: Boolean(a?.chatRoom || b?.chatRoom),
    profile: Boolean(a?.profile || b?.profile),
  };
}

const isDemoEnabled =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO === 'true';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

let legacyMigrationRan = false;

function mergeArrayById<T extends { id?: string }>(existing: T[], incoming: T[]): T[] {
  const map = new Map<string, T>();
  existing.forEach((item) => {
    if (item && typeof item.id === 'string' && item.id) {
      map.set(item.id, item);
    }
  });
  incoming.forEach((item) => {
    if (item && typeof item.id === 'string' && item.id && !map.has(item.id)) {
      map.set(item.id, item);
    }
  });
  return Array.from(map.values());
}

function ensureLegacyStorageMigrated(): void {
  if (legacyMigrationRan || typeof window === 'undefined' || !window.localStorage) return;
  legacyMigrationRan = true;

  try {
    const storage = window.localStorage;
    const canonicalSet = new Set(Object.values(STORAGE_KEYS));

    const foundPosts: PostItem[] = [];
    const foundDeletedIds: string[] = [];
    const foundOrders: OrderItem[] = [];
    const foundOrderMsgs: Record<string, OrderMessage[]> = {};
    const foundReviews: ReviewItem[] = [];
    const foundReports: ReportItem[] = [];
    const foundNotifications: NotificationItem[] = [];
    const foundFeedbacks: FeedbackItem[] = [];
    const foundBlocks: UserBlockItem[] = [];

    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key || canonicalSet.has(key)) continue;
      if (!/(nccu|loop|compass|campus|task|post|draft|order|review|report|notif|feedback|block)/i.test(key)) {
        continue;
      }

      const raw = storage.getItem(key);
      if (!raw || (raw[0] !== '[' && raw[0] !== '{')) continue;

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        continue;
      }

      if (/deleted_post|deletedPost/i.test(key) && Array.isArray(parsed)) {
        parsed.forEach((id) => {
          if (typeof id === 'string' && id) foundDeletedIds.push(id);
        });
        continue;
      }

      if (
        /(order_msg|orderMsg|chat_msg|messages)/i.test(key) &&
        parsed &&
        !Array.isArray(parsed) &&
        typeof parsed === 'object'
      ) {
        Object.entries(parsed as Record<string, unknown>).forEach(([orderId, list]) => {
          if (!Array.isArray(list)) return;
          const validMsgs = list.filter(
            (m): m is OrderMessage =>
              Boolean(m && typeof m === 'object' && 'id' in m && 'text' in m)
          );
          if (validMsgs.length > 0) {
            foundOrderMsgs[orderId] = mergeArrayById(foundOrderMsgs[orderId] || [], validMsgs);
          }
        });
        continue;
      }

      if (!Array.isArray(parsed) || parsed.length === 0) continue;

      if (/(post|task|draft)/i.test(key) && !/(bookmark|seen|read)/i.test(key)) {
        parsed.forEach((item) => {
          if (item && typeof item === 'object' && 'id' in item && ('title' in item || 'category' in item)) {
            foundPosts.push(item as PostItem);
          }
        });
      } else if (/order/i.test(key)) {
        parsed.forEach((item) => {
          if (item && typeof item === 'object' && 'id' in item && 'taskId' in item && 'creatorUid' in item) {
            foundOrders.push(item as OrderItem);
          }
        });
      } else if (/review/i.test(key)) {
        parsed.forEach((item) => {
          if (item && typeof item === 'object' && 'id' in item && 'revieweeUid' in item) {
            foundReviews.push(item as ReviewItem);
          }
        });
      } else if (/report/i.test(key)) {
        parsed.forEach((item) => {
          if (item && typeof item === 'object' && 'id' in item && 'reasonCategory' in item) {
            foundReports.push(item as ReportItem);
          }
        });
      } else if (/notif/i.test(key) && !/(seen|pushed)/i.test(key)) {
        parsed.forEach((item) => {
          if (item && typeof item === 'object' && 'id' in item && 'recipientUid' in item && 'title' in item) {
            foundNotifications.push(item as NotificationItem);
          }
        });
      } else if (/feedback/i.test(key)) {
        parsed.forEach((item) => {
          if (item && typeof item === 'object' && 'id' in item && 'content' in item && 'uid' in item) {
            foundFeedbacks.push(item as FeedbackItem);
          }
        });
      } else if (/block/i.test(key)) {
        parsed.forEach((item) => {
          if (item && typeof item === 'object' && 'id' in item && 'blockerUid' in item && 'blockedUid' in item) {
            foundBlocks.push(item as UserBlockItem);
          }
        });
      }
    }

    if (foundPosts.length > 0) {
      const existingRaw = storage.getItem(STORAGE_KEYS.POSTS);
      const existing = existingRaw ? (JSON.parse(existingRaw) as PostItem[]) : [];
      const merged = mergeArrayById(Array.isArray(existing) ? existing : [], foundPosts);
      storage.setItem(STORAGE_KEYS.POSTS, JSON.stringify(merged));

      const draftFound = foundPosts.filter((p) => p.status === 'draft');
      if (draftFound.length > 0) {
        const existingDrafts = readStorage<PostItem[]>(STORAGE_KEYS.DRAFTS, []);
        const mergedDrafts = mergeArrayById(
          Array.isArray(existingDrafts) ? existingDrafts : [],
          draftFound
        );
        storage.setItem(STORAGE_KEYS.DRAFTS, JSON.stringify(mergedDrafts));
      }
    }
    if (foundDeletedIds.length > 0) {
      const existing = readStorage<string[]>(STORAGE_KEYS.DELETED_POSTS, []);
      const merged = Array.from(new Set([...(Array.isArray(existing) ? existing : []), ...foundDeletedIds]));
      storage.setItem(STORAGE_KEYS.DELETED_POSTS, JSON.stringify(merged));
    }
    if (foundOrders.length > 0) {
      const existing = readStorage<OrderItem[]>(STORAGE_KEYS.ORDERS, []);
      storage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(mergeArrayById(existing, foundOrders)));
    }
    if (Object.keys(foundOrderMsgs).length > 0) {
      const existing = readStorage<Record<string, OrderMessage[]>>(STORAGE_KEYS.ORDER_MSGS, {});
      const merged: Record<string, OrderMessage[]> = { ...existing };
      Object.entries(foundOrderMsgs).forEach(([orderId, list]) => {
        merged[orderId] = mergeArrayById(merged[orderId] || [], list);
      });
      storage.setItem(STORAGE_KEYS.ORDER_MSGS, JSON.stringify(merged));
    }
    if (foundReviews.length > 0) {
      const existing = readStorage<ReviewItem[]>(STORAGE_KEYS.REVIEWS, []);
      storage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(mergeArrayById(existing, foundReviews)));
    }
    if (foundReports.length > 0) {
      const existing = readStorage<ReportItem[]>(STORAGE_KEYS.REPORTS, []);
      storage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify(mergeArrayById(existing, foundReports)));
    }
    if (foundNotifications.length > 0) {
      const existing = readStorage<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, []);
      storage.setItem(
        STORAGE_KEYS.NOTIFICATIONS,
        JSON.stringify(mergeArrayById(existing, foundNotifications))
      );
    }
    if (foundFeedbacks.length > 0) {
      const existing = readStorage<FeedbackItem[]>(STORAGE_KEYS.FEEDBACKS, []);
      storage.setItem(
        STORAGE_KEYS.FEEDBACKS,
        JSON.stringify(mergeArrayById(existing, foundFeedbacks))
      );
    }
    if (foundBlocks.length > 0) {
      const existing = readStorage<UserBlockItem[]>(STORAGE_KEYS.BLOCKS, []);
      storage.setItem(STORAGE_KEYS.BLOCKS, JSON.stringify(mergeArrayById(existing, foundBlocks)));
    }
  } catch {
    // Non-fatal fallback: never fail app startup during migration
  }
}

ensureLegacyStorageMigrated();

function userProfileToPublicProfile(profile: UserProfile): PublicProfileItem {
  return {
    uid: profile.id,
    nickname: profile.nickname || profile.name,
    avatar: profile.avatar,
    biologicalSex: profile.biologicalSex,
    department: profile.department,
    year: profile.year,
    majorGrade: profile.majorGrade,
    doubleMajors: profile.doubleMajors,
    minors: profile.minors,
    programs: profile.programs,
    dormLocation: profile.dormLocation,
    zone: profile.zone,
    bio: profile.bio,
    canTutorSubjects: profile.canTutorSubjects,
    subscribedTags: profile.subscribedTags,
    trustScore: profile.trustScore,
    helpCount: profile.helpCount,
  };
}

function readLocalProfileDirectory(): Record<string, PublicProfileItem> {
  const stored = readStorage<Record<string, PublicProfileItem>>(STORAGE_KEYS.LOCAL_PROFILES, {});
  const map: Record<string, PublicProfileItem> = {};
  DEMO_USERS.forEach((u) => {
    map[u.id] = userProfileToPublicProfile(u);
  });
  Object.entries(stored).forEach(([uid, item]) => {
    if (item && typeof item === 'object') {
      map[uid] = item;
    }
  });
  return map;
}

function syncLocalProfileDirectory(profile: UserProfile): void {
  try {
    const dir = readLocalProfileDirectory();
    dir[profile.id] = userProfileToPublicProfile(profile);
    window.localStorage.setItem(STORAGE_KEYS.LOCAL_PROFILES, JSON.stringify(dir));
  } catch {
    // ignore storage quota errors
  }
}

function pickValidMeetingCoordinates(coords?: Coordinates | null): Coordinates | undefined {
  if (
    coords &&
    Number.isFinite(coords.lat) &&
    Number.isFinite(coords.lng) &&
    coords.lat > 24.9 &&
    coords.lat < 25.1 &&
    coords.lng > 121.4 &&
    coords.lng < 121.7
  ) {
    return { lat: coords.lat, lng: coords.lng };
  }
  return undefined;
}

function normalizeFirestorePaymentMethod(raw: unknown): 'cash_meetup' | 'pre_transfer' | 'free_aid' {
  if (raw === 'cash_meetup' || raw === 'pre_transfer' || raw === 'free_aid') {
    return raw;
  }
  return 'pre_transfer';
}

function normalizePaymentDirection(
  price: number,
  rawDir?: unknown,
  rawPayerRole?: unknown
): PaymentDirection {
  if (price === 0 || rawDir === 'free') return 'free';
  if (rawDir === 'creator_pays' || rawPayerRole === 'creator') return 'creator_pays';
  return 'accepter_pays';
}

function formatRelativeCreatedAt(ms: number | undefined, lang: Language): string {
  if (!ms) return lang === 'zh' ? '剛剛' : 'Just now';
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 1) return lang === 'zh' ? '剛剛' : 'Just now';
  if (diffMin < 60) return lang === 'zh' ? `${diffMin} 分鐘前` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return lang === 'zh' ? `${diffHr} 小時前` : `${diffHr}h ago`;
  return new Date(ms).toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric' });
}

function mapTaskDocToPostItem(
  docSnap: QueryDocumentSnapshot<DocumentData>,
  lang: Language
): PostItem {
  const d = docSnap.data();
  const createdTs = d.createdAt?.toDate ? (d.createdAt.toDate() as Date) : null;
  const createdAtMs = createdTs ? createdTs.getTime() : Date.now();
  const expireAtMs = typeof d.expireAt === 'number' ? d.expireAt : undefined;
  const minsLeft =
    expireAtMs !== undefined
      ? Math.max(0, Math.round((expireAtMs - Date.now()) / 60000))
      : typeof d.remainingMinutes === 'number'
        ? d.remainingMinutes
        : 120;

  const remainingQuantity =
    typeof d.remainingQuantity === 'number'
      ? d.remainingQuantity
      : typeof d.quantity === 'number'
        ? d.quantity
        : 1;
  const totalQuota =
    typeof d.totalQuota === 'number' ? d.totalQuota : Math.max(1, remainingQuantity);
  const rawPriceCandidate =
    d.price ??
    d.rewardAmount ??
    d.amount ??
    (typeof d.reward === 'number' ? d.reward : undefined);
  const parsedPriceNum =
    typeof rawPriceCandidate === 'number'
      ? rawPriceCandidate
      : typeof rawPriceCandidate === 'string' && rawPriceCandidate.trim() !== ''
        ? Number(rawPriceCandidate)
        : 0;
  const price =
    Number.isFinite(parsedPriceNum) && parsedPriceNum > 0 ? parsedPriceNum : 0;
  const paymentDirection = normalizePaymentDirection(price, d.paymentDirection, d.payerRole);
  const locName = String(d.location || '政大校園');
  const sexRestriction: SexRestriction =
    d.sexRestriction === 'none' || d.sexRestriction === 'female' || d.sexRestriction === 'male'
      ? d.sexRestriction
      : d.isFemaleDormOnly || isFemaleDormLocationName(locName)
        ? 'female'
        : isMaleDormLocationName(locName)
          ? 'male'
          : 'none';
  const isSexRestricted = sexRestriction === 'female' || sexRestriction === 'male';
  const isFemaleDormOnly = sexRestriction === 'female';

  return {
    id: docSnap.id,
    creatorId: String(d.creatorUid || ''),
    creatorName: String(d.creatorName || '政大同學'),
    creatorRealName: d.creatorRealName ? String(d.creatorRealName) : undefined,
    creatorTrustScore: typeof d.creatorTrustScore === 'number' ? d.creatorTrustScore : 90,
    isCreatorAnonymous: isSexRestricted ? false : Boolean(d.isAnonymous),
    creatorAnonAlias: !isSexRestricted && d.isAnonymous ? '匿名同學' : undefined,
    isFemaleDormOnly,
    sexRestriction,
    category: (d.category as PostCategory) || 'marketplace',
    mutualDirection:
      d.mutualDirection === 'seeking_help' || d.mutualDirection === 'offering_help'
        ? d.mutualDirection
        : undefined,
    tutorThreshold: d.tutorThreshold ? String(d.tutorThreshold) : undefined,
    title: String(d.title || '無標題任務'),
    titleEn: d.titleEn ? String(d.titleEn) : undefined,
    description: String(d.description || ''),
    descriptionEn: d.descriptionEn ? String(d.descriptionEn) : undefined,
    tags: Array.isArray(d.tags) ? d.tags.map(String) : ['#政大互助'],
    rewardAmount: price,
    escrowDeposit: price,
    paymentMethod: (d.paymentMethod as PaymentMethod) || 'free_aid',
    paymentDirection,
    paymentNote: d.paymentNote ? String(d.paymentNote) : undefined,
    payerRole:
      paymentDirection === 'creator_pays'
        ? 'creator'
        : paymentDirection === 'accepter_pays'
          ? 'fulfiller'
          : undefined,
    totalQuota,
    remainingQuota: remainingQuantity,
    timeOption: (d.timeOption as TimeOption) || '2h',
    remainingMinutes: minsLeft,
    timeRemainingText: formatRemainingMinutes(minsLeft, lang),
    status: (d.status as PostStatus) || 'open',
    locationName: locName,
    locationNameEn: localizeLocationName(
      locName,
      'en',
      d.locationEn ? String(d.locationEn) : undefined
    ),
    locationCoordinates:
      typeof d.locationLat === 'number' && typeof d.locationLng === 'number'
        ? { lat: d.locationLat, lng: d.locationLng }
        : resolveLandmarkCoordinates(locName),
    locationZone: (d.locationZone as CampusZone) || 'downhill',
    isOnline: typeof d.isOnline === 'boolean' ? d.isOnline : d.category === 'online_survey',
    imageUrl: d.imageUrl ? String(d.imageUrl) : undefined,
    femaleOnlyRecommended: sexRestriction === 'female' || Boolean(d.femaleOnlyRecommended),
    minTrustScoreRequired: 60,
    createdAt: formatRelativeCreatedAt(createdAtMs, lang),
    expiresAt: formatRemainingMinutes(minsLeft, lang),
    createdAtMs,
    expireAtMs,
  };
}

function mapOrderDocToOrderItem(docSnap: QueryDocumentSnapshot<DocumentData>): OrderItem {
  const d = docSnap.data();
  const createdTs = d.createdAt?.toDate ? (d.createdAt.toDate() as Date) : null;
  const updatedTs = d.updatedAt?.toDate ? (d.updatedAt.toDate() as Date) : null;
  const taskPrice = typeof d.taskPrice === 'number' ? d.taskPrice : 0;
  const paymentDirection = normalizePaymentDirection(taskPrice, d.paymentDirection, d.payerRole);
  const taskLoc = String(d.taskLocation || '政大校園');
  const sexRestriction: SexRestriction =
    d.sexRestriction === 'none' || d.sexRestriction === 'female' || d.sexRestriction === 'male'
      ? d.sexRestriction
      : d.isFemaleDormOnly || isFemaleDormLocationName(taskLoc)
        ? 'female'
        : isMaleDormLocationName(taskLoc)
          ? 'male'
          : 'none';
  const isSexRestricted = sexRestriction === 'female' || sexRestriction === 'male';
  const isFemaleDormOnly = sexRestriction === 'female';

  return {
    id: docSnap.id,
    taskId: String(d.taskId || ''),
    taskCategory: (d.taskCategory as PostCategory) || 'marketplace',
    taskTitle: String(d.taskTitle || ''),
    taskTitleEn: d.taskTitleEn ? String(d.taskTitleEn) : undefined,
    taskLocation: taskLoc,
    taskLocationEn: d.taskLocationEn
      ? String(d.taskLocationEn)
      : localizeLocationName(taskLoc, 'en'),
    taskPrice,
    paymentMethod: (d.paymentMethod as PaymentMethod) || 'cash_meetup',
    paymentDirection,
    paymentNote: d.paymentNote ? String(d.paymentNote) : undefined,
    payerRole:
      paymentDirection === 'creator_pays'
        ? 'creator'
        : paymentDirection === 'accepter_pays'
          ? 'fulfiller'
          : undefined,
    taskExpireAt: typeof d.taskExpireAt === 'number' ? d.taskExpireAt : undefined,
    isFemaleDormOnly,
    sexRestriction,
    creatorUid: String(d.creatorUid || ''),
    creatorName: String(d.creatorName || '政大同學'),
    creatorRealName: d.creatorRealName ? String(d.creatorRealName) : undefined,
    creatorAnonymous: isSexRestricted ? false : Boolean(d.creatorAnonymous),
    creatorAnonAlias: d.creatorAnonAlias ? String(d.creatorAnonAlias) : undefined,
    accepterUid: String(d.accepterUid || ''),
    accepterName: String(d.accepterName || '政大同學'),
    accepterRealName: d.accepterRealName ? String(d.accepterRealName) : undefined,
    accepterAnonymous: isSexRestricted ? false : Boolean(d.accepterAnonymous),
    accepterAnonAlias: d.accepterAnonAlias ? String(d.accepterAnonAlias) : undefined,
    status: (d.status as OrderItem['status']) || 'pending_approval',
    preReportStatus: d.preReportStatus
      ? (d.preReportStatus as OrderItem['status'])
      : undefined,
    creatorPaidConfirmed: Boolean(d.creatorPaidConfirmed),
    accepterPaidConfirmed: Boolean(d.accepterPaidConfirmed),
    creatorDoneConfirmed: Boolean(d.creatorDoneConfirmed),
    accepterDoneConfirmed: Boolean(d.accepterDoneConfirmed),
    revealCreator: isSexRestricted ? true : Boolean(d.revealCreator),
    revealAccepter: isSexRestricted ? true : Boolean(d.revealAccepter),
    completedAtMs: typeof d.completedAtMs === 'number' ? d.completedAtMs : undefined,
    disputeReason: d.disputeReason ? String(d.disputeReason) : undefined,
    disputedByUid: d.disputedByUid ? String(d.disputedByUid) : undefined,
    reportedByUid: d.reportedByUid ? String(d.reportedByUid) : undefined,
    reportedTargetUid: d.reportedTargetUid ? String(d.reportedTargetUid) : undefined,
    frozenAtMs: typeof d.frozenAtMs === 'number' ? d.frozenAtMs : undefined,
    canNoFaultCancel: Boolean(d.canNoFaultCancel),
    safetyCheckResumed: Boolean(d.safetyCheckResumed),
    noFaultCancelledByUid: d.noFaultCancelledByUid ? String(d.noFaultCancelledByUid) : undefined,
    cancelRequestedByUid: d.cancelRequestedByUid ? String(d.cancelRequestedByUid) : undefined,
    cancelRequestedAtMs:
      typeof d.cancelRequestedAtMs === 'number' ? d.cancelRequestedAtMs : undefined,
    creatorReportDismissed: Boolean(d.creatorReportDismissed),
    accepterReportDismissed: Boolean(d.accepterReportDismissed),
    lastMessageText: d.lastMessageText ? String(d.lastMessageText) : undefined,
    lastMessageSenderUid: d.lastMessageSenderUid ? String(d.lastMessageSenderUid) : undefined,
    lastMessageAtMs: typeof d.lastMessageAtMs === 'number' ? d.lastMessageAtMs : undefined,
    createdAtMs: createdTs ? createdTs.getTime() : Date.now(),
    updatedAtMs: updatedTs ? updatedTs.getTime() : createdTs ? createdTs.getTime() : Date.now(),
  };
}

function mapReviewDocToReviewItem(docSnap: QueryDocumentSnapshot<DocumentData>): ReviewItem {
  const d = docSnap.data();
  const createdTs = d.createdAt?.toDate ? (d.createdAt.toDate() as Date) : null;
  return {
    id: docSnap.id,
    orderId: String(d.orderId || ''),
    taskId: String(d.taskId || ''),
    taskTitle: d.taskTitle ? String(d.taskTitle) : undefined,
    taskCategory: (d.taskCategory as PostCategory) || 'marketplace',
    paymentDirection: (d.paymentDirection as PaymentDirection) || undefined,
    reviewerUid: String(d.reviewerUid || ''),
    reviewerName: String(d.reviewerName || '政大同學'),
    revieweeUid: String(d.revieweeUid || ''),
    rating: typeof d.rating === 'number' ? d.rating : 5,
    tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
    comment: d.comment ? String(d.comment) : '',
    photoUrl: d.photoUrl ? String(d.photoUrl) : undefined,
    scoreDelta: typeof d.scoreDelta === 'number' ? d.scoreDelta : 0,
    createdAtMs: createdTs ? createdTs.getTime() : Date.now(),
  };
}

function mapReportDocToReportItem(docSnap: QueryDocumentSnapshot<DocumentData>): ReportItem {
  const d = docSnap.data();
  const createdTs = d.createdAt?.toDate ? (d.createdAt.toDate() as Date) : null;
  return {
    id: docSnap.id,
    orderId: d.orderId ? String(d.orderId) : undefined,
    taskId: String(d.taskId || ''),
    taskTitle: d.taskTitle ? String(d.taskTitle) : undefined,
    reporterId: String(d.reporterUid || ''),
    reporterEmail: d.reporterEmail ? String(d.reporterEmail) : undefined,
    reportedUserId: d.reportedUid ? String(d.reportedUid) : undefined,
    reportedUserName: d.reportedName ? String(d.reportedName) : undefined,
    reasonCategory: (d.reasonCategory as DisputeCategory) || 'other',
    description: String(d.description || ''),
    evidenceUrl: d.evidenceUrl ? String(d.evidenceUrl) : undefined,
    status: (d.status as ReportItem['status']) || 'pending_review',
    aiSummary: d.aiSummary ? String(d.aiSummary) : undefined,
    adminNote: d.adminNote ? String(d.adminNote) : undefined,
    reviewedBy: d.reviewedBy ? String(d.reviewedBy) : undefined,
    reviewedAtMs: typeof d.reviewedAtMs === 'number' ? d.reviewedAtMs : undefined,
    createdAt: createdTs
      ? createdTs.toLocaleString('zh-TW', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
      : '剛剛',
    createdAtMs: createdTs ? createdTs.getTime() : Date.now(),
  };
}

function mapNotificationDocToItem(
  docSnap: QueryDocumentSnapshot<DocumentData>
): NotificationItem {
  const d = docSnap.data();
  const createdTs = d.createdAt?.toDate ? (d.createdAt.toDate() as Date) : null;
  return {
    id: docSnap.id,
    recipientUid: String(d.recipientUid || ''),
    type: (d.type as NotificationItem['type']) || 'system',
    title: String(d.title || '系統通知'),
    message: String(d.message || ''),
    orderId: d.orderId ? String(d.orderId) : undefined,
    taskId: d.taskId ? String(d.taskId) : undefined,
    reportId: d.reportId ? String(d.reportId) : undefined,
    eventId: d.eventId ? String(d.eventId) : undefined,
    pushedAt: typeof d.pushedAt === 'number' ? d.pushedAt : undefined,
    read: Boolean(d.read),
    createdAtMs: createdTs ? createdTs.getTime() : Date.now(),
  };
}

function mapFeedbackDocToItem(
  docSnap: QueryDocumentSnapshot<DocumentData>
): FeedbackItem {
  const d = docSnap.data();
  const createdTs = d.createdAt?.toDate ? (d.createdAt.toDate() as Date) : null;
  const updatedTs = d.updatedAt?.toDate ? (d.updatedAt.toDate() as Date) : null;
  return {
    id: docSnap.id,
    uid: String(d.uid || ''),
    email: String(d.email || ''),
    nickname: String(d.nickname || '政大同學'),
    category: (d.category as FeedbackCategory) || 'bug_report',
    content: String(d.content || ''),
    penaltyPoints: typeof d.penaltyPoints === 'number' ? d.penaltyPoints : undefined,
    appealRestored: Boolean(d.appealRestored),
    reviewId: d.reviewId ? String(d.reviewId) : undefined,
    orderId: d.orderId ? String(d.orderId) : undefined,
    reportId: d.reportId ? String(d.reportId) : undefined,
    penaltyEventId: d.penaltyEventId ? String(d.penaltyEventId) : undefined,
    evidenceUrl: d.evidenceUrl ? String(d.evidenceUrl) : undefined,
    status: (d.status as FeedbackStatus) || 'pending',
    adminReply: d.adminReply ? String(d.adminReply) : undefined,
    reviewedBy: d.reviewedBy ? String(d.reviewedBy) : undefined,
    reviewedAtMs: typeof d.reviewedAtMs === 'number' ? d.reviewedAtMs : undefined,
    createdAt: createdTs
      ? createdTs.toLocaleString('zh-TW', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
      : '剛剛',
    createdAtMs: createdTs ? createdTs.getTime() : Date.now(),
    updatedAtMs: updatedTs ? updatedTs.getTime() : Date.now(),
  };
}

function mapModerationPenaltyDocToItem(
  docSnap: QueryDocumentSnapshot<DocumentData>
): ModerationPenaltyItem {
  const d = docSnap.data();
  const createdTs = d.createdAt?.toDate ? (d.createdAt.toDate() as Date) : null;
  const updatedTs = d.updatedAt?.toDate ? (d.updatedAt.toDate() as Date) : null;
  return {
    id: docSnap.id,
    uid: String(d.uid || ''),
    reason: String(d.reason || ''),
    contextLabel: String(d.contextLabel || '內容安全審核'),
    points: typeof d.points === 'number' ? d.points : 5,
    appealed: Boolean(d.appealed),
    appealFeedbackId: d.appealFeedbackId ? String(d.appealFeedbackId) : undefined,
    restored: Boolean(d.restored),
    createdAtMs:
      typeof d.createdAtMs === 'number'
        ? d.createdAtMs
        : createdTs
          ? createdTs.getTime()
          : Date.now(),
    updatedAtMs: updatedTs ? updatedTs.getTime() : undefined,
  };
}

function getDisputeCategoryLabel(cat: DisputeCategory): string {
  switch (cat) {
    case 'no_show':
      return '臨時放鳥 / 未到場';
    case 'money_dispute':
      return '收付款 / 金錢爭議';
    case 'harassment':
      return '騷擾 / 不當言詞';
    case 'impersonation':
      return '冒用身分 / 非本人面交';
    case 'malicious_cancel':
      return '惡意取消 / 棄單';
    case 'fraud':
      return '詐騙行為';
    default:
      return '違反平台規範';
  }
}

function calculateScoreDelta(
  rating: number,
  _category?: PostCategory,
  _paymentDirection?: PaymentDirection
): number {
  return rating >= 4 ? 1 : -1;
}

export default function App() {
  const [lang, setLang] = useState<Language>(() =>
    readStorage<Language>(STORAGE_KEYS.LANG, 'zh')
  );
  const [themePreference, setThemePreference] = useState<ThemePreference>(() =>
    readStorage<ThemePreference>(STORAGE_KEYS.THEME, 'system')
  );
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const resolvedDarkMode =
    themePreference === 'dark' || (themePreference === 'system' && systemPrefersDark);

  const [isOnboarded, setIsOnboarded] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.ONBOARDED, false)
  );
  const [authCheckLoading, setAuthCheckLoading] = useState<boolean>(true);
  const [currentUser, setCurrentUser] = useState<UserProfile>(() =>
    readStorage<UserProfile>(STORAGE_KEYS.USER, DEMO_USERS[0])
  );

  // Firebase Auth state (Strictly @g.nccu.edu.tw ONLY)
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(() => auth.currentUser);
  const [userDocExists, setUserDocExists] = useState<boolean>(false);
  const firebaseUid = firebaseUser?.uid || '';
  const firebaseEmail = firebaseUser?.email || '';
  const isFirebaseVerified = Boolean(
    firebaseUser && isAllowedNccuEmail(firebaseUser.email)
  );
  const isAdminUser = isAdminEmail(firebaseEmail || currentUser.nccuEmail);

  // Local fallback & restored campus state
  const [localPosts, setLocalPosts] = useState<PostItem[]>(() =>
    readStorage<PostItem[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS)
  );
  const [localDrafts, setLocalDrafts] = useState<PostItem[]>(() => {
    const savedDrafts = readStorage<PostItem[]>(STORAGE_KEYS.DRAFTS, []);
    const postsDrafts = readStorage<PostItem[]>(STORAGE_KEYS.POSTS, []).filter(
      (p) => p.status === 'draft'
    );
    return mergeArrayById(
      Array.isArray(savedDrafts) ? savedDrafts : [],
      postsDrafts
    );
  });
  const [deletedPostIds, setDeletedPostIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.DELETED_POSTS, [])
  );
  const [localOrders, setLocalOrders] = useState<OrderItem[]>(() =>
    readStorage<OrderItem[]>(STORAGE_KEYS.ORDERS, [])
  );
  const [localOrderMessagesMap, setLocalOrderMessagesMap] = useState<Record<string, OrderMessage[]>>(
    () => readStorage<Record<string, OrderMessage[]>>(STORAGE_KEYS.ORDER_MSGS, {})
  );
  const [localReviews, setLocalReviews] = useState<ReviewItem[]>(() =>
    readStorage<ReviewItem[]>(STORAGE_KEYS.REVIEWS, [])
  );
  const [localReports, setLocalReports] = useState<ReportItem[]>(() =>
    readStorage<ReportItem[]>(STORAGE_KEYS.REPORTS, [])
  );
  const [localNotifications, setLocalNotifications] = useState<NotificationItem[]>(() =>
    readStorage<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, [])
  );
  const [localFeedbacks, setLocalFeedbacks] = useState<FeedbackItem[]>(() =>
    readStorage<FeedbackItem[]>(STORAGE_KEYS.FEEDBACKS, [])
  );
  const [localModerationPenalties, setLocalModerationPenalties] = useState<ModerationPenaltyItem[]>(
    () => readStorage<ModerationPenaltyItem[]>(STORAGE_KEYS.MOD_PENALTIES, [])
  );
  const [localBlocks, setLocalBlocks] = useState<UserBlockItem[]>(() =>
    readStorage<UserBlockItem[]>(STORAGE_KEYS.BLOCKS, [])
  );
  const [chatReadMap, setChatReadMap] = useState<Record<string, number>>(() =>
    readStorage<Record<string, number>>(STORAGE_KEYS.CHAT_READ, {})
  );
  const [seenTipsByUid, setSeenTipsByUid] = useState<Record<string, SeenTipsMap>>(() =>
    readStorage<Record<string, SeenTipsMap>>(STORAGE_KEYS.SEEN_TIPS, {})
  );
  const [seenNotifsByUid, setSeenNotifsByUid] = useState<Record<string, string[]>>(() =>
    readStorage<Record<string, string[]>>(STORAGE_KEYS.SEEN_NOTIFS, {})
  );

  // Live Firestore synced state
  const [firestorePosts, setFirestorePosts] = useState<PostItem[]>([]);
  const [firestoreOrders, setFirestoreOrders] = useState<OrderItem[]>([]);
  const [firestoreReceivedReviews, setFirestoreReceivedReviews] = useState<ReviewItem[]>([]);
  const [firestoreGivenReviews, setFirestoreGivenReviews] = useState<ReviewItem[]>([]);
  const [firestoreReportsAgainstMe, setFirestoreReportsAgainstMe] = useState<ReportItem[]>([]);
  const [firestoreMySubmittedReports, setFirestoreMySubmittedReports] = useState<ReportItem[]>([]);
  const [firestoreMyMaliciousReports, setFirestoreMyMaliciousReports] = useState<ReportItem[]>([]);
  const [firestoreAdminReports, setFirestoreAdminReports] = useState<ReportItem[]>([]);
  const [firestoreNotifications, setFirestoreNotifications] = useState<NotificationItem[]>([]);
  const [firestoreMyFeedbacks, setFirestoreMyFeedbacks] = useState<FeedbackItem[]>([]);
  const [firestoreModerationPenalties, setFirestoreModerationPenalties] = useState<
    ModerationPenaltyItem[]
  >([]);
  const [firestoreAdminFeedbacks, setFirestoreAdminFeedbacks] = useState<FeedbackItem[]>([]);
  const [firestoreMyBlocks, setFirestoreMyBlocks] = useState<UserBlockItem[]>([]);
  const [firestoreBlockedByOthers, setFirestoreBlockedByOthers] = useState<UserBlockItem[]>([]);
  const [firestoreLowScoreUsers, setFirestoreLowScoreUsers] = useState<LowScoreUserSummary[]>([]);
  const [ordersReady, setOrdersReady] = useState<boolean>(false);
  const [reviewsReady, setReviewsReady] = useState<boolean>(false);
  const [reportsReady, setReportsReady] = useState<boolean>(false);
  const [myFeedbacksReady, setMyFeedbacksReady] = useState<boolean>(false);

  const firestoreTaskIdSet = useMemo(
    () => new Set(firestorePosts.map((p) => p.id)),
    [firestorePosts]
  );

  const posts = useMemo(() => {
    const deletedSet = new Set(deletedPostIds);
    const merged = new Map<string, PostItem>();
    INITIAL_POSTS.forEach((p) => {
      if (!deletedSet.has(p.id)) merged.set(p.id, p);
    });
    localPosts.forEach((p) => {
      if (!deletedSet.has(p.id)) merged.set(p.id, p);
    });
    localDrafts.forEach((d) => {
      if (!deletedSet.has(d.id) && d.status === 'draft') merged.set(d.id, d);
    });
    if (isFirebaseVerified) {
      firestorePosts.forEach((p) => {
        if (!deletedSet.has(p.id)) merged.set(p.id, p);
      });
    }
    return Array.from(merged.values()).sort(
      (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
    );
  }, [INITIAL_POSTS, localPosts, localDrafts, firestorePosts, deletedPostIds, isFirebaseVerified]);

  const orders = useMemo(() => {
    const merged = new Map<string, OrderItem>();
    localOrders.forEach((o) => {
      merged.set(o.id, o);
    });
    if (isFirebaseVerified) {
      firestoreOrders.forEach((o) => {
        merged.set(o.id, o);
      });
    }
    return Array.from(merged.values()).sort(
      (a, b) => (b.updatedAtMs ?? b.createdAtMs ?? 0) - (a.updatedAtMs ?? a.createdAtMs ?? 0)
    );
  }, [localOrders, firestoreOrders, isFirebaseVerified]);

  const receivedReviews = useMemo(() => {
    const merged = new Map<string, ReviewItem>();
    localReviews
      .filter((r) => r.revieweeUid === currentUser.id)
      .forEach((r) => merged.set(r.id, r));
    if (isFirebaseVerified) {
      firestoreReceivedReviews.forEach((r) => merged.set(r.id, r));
    }
    return Array.from(merged.values()).sort(
      (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
    );
  }, [isFirebaseVerified, firestoreReceivedReviews, localReviews, currentUser.id]);

  const givenReviews = useMemo(() => {
    const merged = new Map<string, ReviewItem>();
    localReviews
      .filter((r) => r.reviewerUid === currentUser.id)
      .forEach((r) => merged.set(r.id, r));
    if (isFirebaseVerified) {
      firestoreGivenReviews.forEach((r) => merged.set(r.id, r));
    }
    return Array.from(merged.values());
  }, [isFirebaseVerified, firestoreGivenReviews, localReviews, currentUser.id]);
  const reportsAgainstMe = useMemo(() => {
    const merged = new Map<string, ReportItem>();
    localReports
      .filter((r) => r.reportedUserId === currentUser.id && r.status === 'confirmed_violation')
      .forEach((r) => merged.set(r.id, r));
    if (isFirebaseVerified) {
      firestoreReportsAgainstMe.forEach((r) => merged.set(r.id, r));
    }
    return Array.from(merged.values());
  }, [isFirebaseVerified, firestoreReportsAgainstMe, localReports, currentUser.id]);
  const mySubmittedReports = useMemo(() => {
    const merged = new Map<string, ReportItem>();
    localReports
      .filter((r) => r.reporterId === currentUser.id)
      .forEach((r) => merged.set(r.id, r));
    if (isFirebaseVerified) {
      firestoreMySubmittedReports.forEach((r) => merged.set(r.id, r));
    }
    return Array.from(merged.values());
  }, [isFirebaseVerified, firestoreMySubmittedReports, localReports, currentUser.id]);
  const adminReports = useMemo(() => {
    const merged = new Map<string, ReportItem>();
    localReports.forEach((r) => merged.set(r.id, r));
    if (isFirebaseVerified) {
      firestoreAdminReports.forEach((r) => merged.set(r.id, r));
    }
    return Array.from(merged.values()).sort(
      (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
    );
  }, [isFirebaseVerified, firestoreAdminReports, localReports]);
  const myFeedbacks = useMemo(
    () =>
      (isFirebaseVerified
        ? firestoreMyFeedbacks
        : localFeedbacks.filter((f) => f.uid === currentUser.id)
      ).sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)),
    [isFirebaseVerified, firestoreMyFeedbacks, localFeedbacks, currentUser.id]
  );
  const myModerationPenalties = useMemo(
    () =>
      (isFirebaseVerified
        ? firestoreModerationPenalties
        : localModerationPenalties.filter((p) => p.uid === currentUser.id)
      ).sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)),
    [isFirebaseVerified, firestoreModerationPenalties, localModerationPenalties, currentUser.id]
  );
  const adminFeedbacks = useMemo(
    () =>
      (isFirebaseVerified ? firestoreAdminFeedbacks : localFeedbacks).sort(
        (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
      ),
    [isFirebaseVerified, firestoreAdminFeedbacks, localFeedbacks]
  );
  const rawNotifications = useMemo(() => {
    const merged = new Map<string, NotificationItem>();
    localNotifications
      .filter(
        (n) =>
          n.recipientUid === currentUser.id ||
          (isAdminUser && n.recipientUid === 'admin_inbox')
      )
      .forEach((n) => merged.set(n.id, n));
    if (isFirebaseVerified) {
      firestoreNotifications.forEach((n) => merged.set(n.id, n));
    }
    return Array.from(merged.values()).sort(
      (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
    );
  }, [isFirebaseVerified, firestoreNotifications, localNotifications, currentUser.id, isAdminUser]);

  const seenDerivedNotifIds = useMemo(
    () => new Set(seenNotifsByUid[currentUser.id] || []),
    [seenNotifsByUid, currentUser.id]
  );

  const notifications = useMemo<NotificationItem[]>(() => {
    const items: NotificationItem[] = rawNotifications.map((n) => ({
      ...n,
      categoryTab:
        n.categoryTab ||
        (n.type === 'keyword_match' || n.type === 'admin_report' ? 'received' : 'system'),
      subCategory:
        n.subCategory ||
        (n.type === 'violation_confirmed' || n.type === 'malicious_report_warning'
          ? 'credit_score'
          : n.type === 'admin_report'
            ? 'reports_feedback'
            : 'reviews_tasks'),
    }));

    orders.forEach((o) => {
      const ts = o.updatedAtMs ?? o.createdAtMs ?? Date.now();
      if (o.accepterUid === currentUser.id) {
        const sentId = `drv_ord_sent_${o.id}_${o.status}`;
        const sentTitle =
          o.status === 'pending_approval' || o.status === 'pending_confirm'
            ? lang === 'zh'
              ? `已送出申請：${o.taskTitle}`
              : `Applied: ${o.taskTitle}`
            : o.status === 'in_progress'
              ? lang === 'zh'
                ? `接單進行中：${o.taskTitle}`
                : `Active Order: ${o.taskTitle}`
              : o.status === 'completed'
                ? lang === 'zh'
                  ? `已完成接單：${o.taskTitle}`
                  : `Completed: ${o.taskTitle}`
                : o.status === 'under_review' || o.status === 'reported'
                  ? lang === 'zh'
                    ? `案件審核中：${o.taskTitle}`
                    : `Under Review: ${o.taskTitle}`
                  : lang === 'zh'
                    ? `已取消接單：${o.taskTitle}`
                    : `Cancelled: ${o.taskTitle}`;
        items.push({
          id: sentId,
          recipientUid: currentUser.id,
          type: 'system',
          categoryTab: 'sent',
          subCategory: 'applications',
          title: sentTitle,
          message:
            lang === 'zh'
              ? `地點：${o.taskLocation} · 金額：${o.taskPrice === 0 ? '免費互助' : `NT$ ${o.taskPrice}`}`
              : `Location: ${o.taskLocationEn || o.taskLocation} · ${o.taskPrice === 0 ? 'Free Aid' : `NT$ ${o.taskPrice}`}`,
          orderId: o.id,
          taskId: o.taskId,
          read: seenDerivedNotifIds.has(sentId) || o.status === 'completed' || o.status === 'cancelled',
          createdAtMs: ts,
        });

        if (o.status === 'in_progress' || o.status === 'completed') {
          const recAccId = `drv_ord_acc_rec_${o.id}_${o.status}`;
          items.push({
            id: recAccId,
            recipientUid: currentUser.id,
            type: 'report_resolved',
            categoryTab: 'received',
            subCategory: 'application_results',
            title:
              o.status === 'in_progress'
                ? lang === 'zh'
                  ? `申請已獲確認：${o.taskTitle}`
                  : `Application Approved: ${o.taskTitle}`
                : lang === 'zh'
                  ? `訂單已結案：${o.taskTitle}`
                  : `Order Completed: ${o.taskTitle}`,
            message:
              lang === 'zh'
                ? `發佈者已確認你的接單申請，可於聊天室聯繫安排面交。`
                : `The creator confirmed your order. Open chat to coordinate.`,
            orderId: o.id,
            taskId: o.taskId,
            read: seenDerivedNotifIds.has(recAccId) || o.status === 'completed',
            createdAtMs: ts,
          });
        }
      } else if (o.creatorUid === currentUser.id) {
        const recId = `drv_ord_rec_${o.id}_${o.status}`;
        const isPendingReq = o.status === 'pending_approval' || o.status === 'pending_confirm';
        const recTitle = isPendingReq
          ? lang === 'zh'
            ? `收到新接單申請：${o.taskTitle}`
            : `New Application: ${o.taskTitle}`
          : o.status === 'in_progress'
            ? lang === 'zh'
              ? `接單進行中：${o.taskTitle}`
              : `In Progress: ${o.taskTitle}`
            : o.status === 'completed'
              ? lang === 'zh'
                ? `發佈任務已完成：${o.taskTitle}`
                : `Task Completed: ${o.taskTitle}`
              : o.status === 'under_review' || o.status === 'reported'
                ? lang === 'zh'
                  ? `案件審核中：${o.taskTitle}`
                  : `Under Review: ${o.taskTitle}`
                : lang === 'zh'
                  ? `接單已取消：${o.taskTitle}`
                  : `Order Cancelled: ${o.taskTitle}`;
        items.push({
          id: recId,
          recipientUid: currentUser.id,
          type: 'system',
          categoryTab: 'received',
          subCategory: isPendingReq ? 'new_applications' : 'application_results',
          title: recTitle,
          message: isPendingReq
            ? lang === 'zh'
              ? `有同學申請接下您的任務「${o.taskTitle}」，請前往查看對方檔案與評價後確認。`
              : `A student applied for "${o.taskTitle}". Review their profile to confirm.`
            : lang === 'zh'
              ? `地點：${o.taskLocation} · 金額：${o.taskPrice === 0 ? '免費互助' : `NT$ ${o.taskPrice}`}`
              : `Location: ${o.taskLocationEn || o.taskLocation} · ${o.taskPrice === 0 ? 'Free Aid' : `NT$ ${o.taskPrice}`}`,
          orderId: o.id,
          taskId: o.taskId,
          read: seenDerivedNotifIds.has(recId) || o.status === 'completed' || o.status === 'cancelled',
          createdAtMs: ts,
        });
      }

      if (o.status === 'in_progress') {
        const myStage1Done =
          o.creatorUid === currentUser.id ? o.creatorPaidConfirmed : o.accepterPaidConfirmed;
        const peerStage1Done =
          o.creatorUid === currentUser.id ? o.accepterPaidConfirmed : o.creatorPaidConfirmed;
        if (!myStage1Done && peerStage1Done) {
          const stage1NotifId = `drv_ord_stage1_${o.id}_${currentUser.id}`;
          const isFree = o.taskPrice === 0 || o.paymentDirection === 'free';
          items.push({
            id: stage1NotifId,
            recipientUid: currentUser.id,
            type: 'system',
            categoryTab: 'received',
            subCategory: 'application_results',
            title:
              lang === 'zh'
                ? `對方已完成第一階段履約確認：${o.taskTitle}`
                : `Peer Confirmed Stage 1: ${o.taskTitle}`,
            message: isFree
              ? lang === 'zh'
                ? '對方已確認任務領取／交付，請前往聊天室點擊確認以解鎖「完成訂單」。'
                : 'Your peer confirmed fulfillment. Open chat to confirm and unlock Complete Order.'
              : lang === 'zh'
                ? '對方已確認付款／收款，請前往聊天室點擊確認以解鎖「完成訂單」。'
                : 'Your peer confirmed payment/delivery. Open chat to confirm and unlock Complete Order.',
            orderId: o.id,
            taskId: o.taskId,
            read: seenDerivedNotifIds.has(stage1NotifId),
            createdAtMs: ts,
          });
        }
      }
    });

    myFeedbacks.forEach((fb) => {
      const sentFbId = `drv_fb_sent_${fb.id}`;
      items.push({
        id: sentFbId,
        recipientUid: currentUser.id,
        type: 'system',
        categoryTab: 'sent',
        subCategory: 'reports_feedback',
        title:
          fb.category === 'review_appeal'
            ? lang === 'zh'
              ? '已送出評價扣分上訴'
              : 'Review Appeal Submitted'
            : lang === 'zh'
              ? '已送出意見回饋'
              : 'Feedback Submitted',
        message: fb.content,
        read: seenDerivedNotifIds.has(sentFbId) || fb.status === 'resolved',
        createdAtMs: fb.createdAtMs ?? fb.updatedAtMs ?? Date.now(),
      });

      if ((fb.category === 'appeal' || fb.category === 'review_appeal') && fb.appealRestored) {
        const pts = typeof fb.penaltyPoints === 'number' ? fb.penaltyPoints : fb.category === 'review_appeal' ? 1 : 5;
        const appealEventId = `appeal_restored_${fb.id}`.slice(0, 128);
        items.push({
          id: `drv_fb_appeal_${fb.id}`,
          eventId: appealEventId,
          recipientUid: currentUser.id,
          type: 'system',
          categoryTab: 'system',
          subCategory: 'credit_score',
          title:
            fb.category === 'review_appeal'
              ? lang === 'zh'
                ? '管理員核准評價上訴，已恢復信任分數'
                : 'Review Appeal Approved — Trust Score Restored'
              : lang === 'zh'
                ? '管理員核准上訴，已恢復信任分數'
                : 'Appeal Approved — Trust Score Restored',
          message:
            fb.adminReply ||
            (fb.category === 'review_appeal'
              ? lang === 'zh'
                ? `管理員已核准您的評價上訴，已撤銷該筆低星評價扣分（+${pts} 分）。`
                : `Admin approved your review appeal and restored +${pts} Trust Score.`
              : lang === 'zh'
                ? `管理員已核准您的上訴，並恢復 +${pts} 分信任指數。`
                : `Admin approved your appeal and restored +${pts} Trust Score.`),
          read: seenDerivedNotifIds.has(`drv_fb_appeal_${fb.id}`),
          createdAtMs: fb.reviewedAtMs ?? fb.updatedAtMs ?? fb.createdAtMs ?? Date.now(),
        });
      } else if (fb.adminReply) {
        const recFbId = `drv_fb_rec_${fb.id}_${fb.reviewedAtMs ?? 0}`;
        items.push({
          id: recFbId,
          recipientUid: currentUser.id,
          type: 'report_resolved',
          categoryTab: 'received',
          subCategory: 'application_results',
          title: lang === 'zh' ? '收到管理員回覆' : 'Admin Reply Received',
          message: fb.adminReply,
          read: seenDerivedNotifIds.has(recFbId),
          createdAtMs: fb.reviewedAtMs ?? fb.updatedAtMs ?? fb.createdAtMs ?? Date.now(),
        });
      }
    });

    mySubmittedReports.forEach((rep) => {
      const sentRepId = `drv_rep_sent_${rep.id}`;
      const isSexChange = rep.reasonCategory === 'sex_change_request';
      items.push({
        id: sentRepId,
        recipientUid: currentUser.id,
        type: 'system',
        categoryTab: 'sent',
        subCategory: 'reports_feedback',
        title: isSexChange
          ? lang === 'zh'
            ? '已送出生理性別異動申請'
            : 'Sex Change Request Sent'
          : lang === 'zh'
            ? `已送出檢舉案件：${rep.taskTitle || '校園互助'}`
            : `Report Submitted: ${rep.taskTitle || 'Campus Order'}`,
        message: rep.description,
        orderId: rep.orderId,
        taskId: rep.taskId,
        reportId: rep.id,
        read:
          seenDerivedNotifIds.has(sentRepId) ||
          (rep.status !== 'pending_review' && rep.status !== 'pending'),
        createdAtMs: rep.createdAtMs ?? Date.now(),
      });
    });

    receivedReviews.forEach((rev) => {
      const revNotifId = `drv_rev_msg_${rev.id}`;
      items.push({
        id: revNotifId,
        recipientUid: currentUser.id,
        type: 'system',
        categoryTab: 'system',
        subCategory: 'reviews_tasks',
        title:
          lang === 'zh'
            ? `收到 ★${rev.rating} 互助評價：${rev.taskTitle || rev.reviewerName}`
            : `Received ★${rev.rating} Review: ${rev.taskTitle || rev.reviewerName}`,
        message: rev.comment || (lang === 'zh' ? `來自 ${rev.reviewerName} 的互助評價` : `Review from ${rev.reviewerName}`),
        orderId: rev.orderId,
        taskId: rev.taskId,
        read: seenDerivedNotifIds.has(revNotifId),
        createdAtMs: rev.createdAtMs ?? Date.now(),
      });

      if (rev.scoreDelta !== 0) {
        const deltaStr = rev.scoreDelta > 0 ? `+${rev.scoreDelta}` : `${rev.scoreDelta}`;
        const scoreNotifId = `drv_rev_score_${rev.id}`;
        items.push({
          id: scoreNotifId,
          recipientUid: currentUser.id,
          type: 'system',
          categoryTab: 'system',
          subCategory: 'credit_score',
          title:
            lang === 'zh'
              ? `信任指數變動 (${deltaStr} 分)`
              : `Trust Score Updated (${deltaStr} pts)`,
          message:
            lang === 'zh'
              ? `任務「${rev.taskTitle || '校園互助'}」獲得 ★${rev.rating} 評價，信任指數 ${deltaStr} 分。`
              : `Earned ★${rev.rating} review on "${rev.taskTitle || 'Order'}" (${deltaStr} trust pts).`,
          orderId: rev.orderId,
          taskId: rev.taskId,
          read: seenDerivedNotifIds.has(scoreNotifId),
          createdAtMs: rev.createdAtMs ?? Date.now(),
        });
      }
    });

    const dedupMap = new Map<string, NotificationItem>();
    items.forEach((item) => {
      const dedupKey = item.eventId || item.id;
      const prev = dedupMap.get(dedupKey);
      if (!prev) {
        dedupMap.set(dedupKey, item);
      } else {
        dedupMap.set(dedupKey, {
          ...prev,
          read: prev.read || item.read,
          createdAtMs: Math.max(prev.createdAtMs ?? 0, item.createdAtMs ?? 0),
        });
      }
    });

    return Array.from(dedupMap.values()).sort(
      (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
    );
  }, [
    rawNotifications,
    orders,
    myFeedbacks,
    mySubmittedReports,
    receivedReviews,
    currentUser.id,
    seenDerivedNotifIds,
    lang,
  ]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );
  const underReviewTaskIds = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => {
      if ((o.status === 'under_review' || o.status === 'reported') && o.taskId) {
        set.add(o.taskId);
      }
    });
    return set;
  }, [orders]);
  const myActiveOrderTaskIds = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => {
      if (
        (o.creatorUid === currentUser.id || o.accepterUid === currentUser.id) &&
        o.status !== 'cancelled' &&
        o.status !== 'terminated_violation'
      ) {
        set.add(o.taskId);
      }
    });
    return set;
  }, [orders, currentUser.id]);

  // Bottom Navigation tabs: 'tasks' | 'locations' | 'post' | 'chats' | 'profile' | 'admin'
  const [currentNavTab, setCurrentNavTab] = useState<AppNavTab>('tasks');
  const [currentZone, setCurrentZone] = useState<CampusZone>('downhill');

  // Modals state
  const [selectedDetailPostId, setSelectedDetailPostId] = useState<string | null>(null);
  const [viewingCreatorPost, setViewingCreatorPost] = useState<PostItem | null>(null);
  const [activeChatOrderId, setActiveChatOrderId] = useState<string | null>(null);
  const [reviewModalOrderId, setReviewModalOrderId] = useState<string | null>(null);
  const [activeDisputeTarget, setActiveDisputeTarget] = useState<{
    order?: OrderItem | null;
    post?: PostItem | null;
  } | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [editingPost, setEditingPost] = useState<PostItem | null>(null);
  const [pendingDeletePost, setPendingDeletePost] = useState<PostItem | null>(null);
  const [isTranscriptModalOpen, setIsTranscriptModalOpen] = useState<boolean>(false);
  const [isNotificationsModalOpen, setIsNotificationsModalOpen] = useState<boolean>(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState<boolean>(false);
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState<boolean>(false);
  const [showFeatureTour, setShowFeatureTour] = useState<boolean>(false);
  const [showPwaGuide, setShowPwaGuide] = useState<boolean>(false);
  const [showPermissionsOnboarding, setShowPermissionsOnboarding] = useState<boolean>(false);
  const [showTagsBubbleOnboarding, setShowTagsBubbleOnboarding] = useState<boolean>(false);
  const [aiModerationAlert, setAiModerationAlert] = useState<{
    isOpen: boolean;
    reason: string;
    contextLabel: string;
    deductedPoints: number;
    penaltyEventId?: string;
  }>({ isOpen: false, reason: '', contextLabel: '', deductedPoints: 5 });
  const firestoreUserPenaltyRef = useRef<number>(0);
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.sessionStorage.getItem(SPLASH_SESSION_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [tasksReady, setTasksReady] = useState<boolean>(false);
  const [notificationsReady, setNotificationsReady] = useState<boolean>(false);
  const [adminReportsSynced, setAdminReportsSynced] = useState<boolean>(false);
  const [adminFeedbacksSynced, setAdminFeedbacksSynced] = useState<boolean>(false);
  const pushedNotifEventsRef = useRef<Set<string>>(new Set());
  const prevOrderMsgTimesRef = useRef<Record<string, number>>({});
  const prevOrderStatusesRef = useRef<Record<string, string>>({});
  const ordersPushInitRef = useRef<boolean>(false);
  const knownOpenTaskIdsRef = useRef<Set<string>>(new Set());
  const tasksPushInitRef = useRef<boolean>(false);
  const knownAdminReportIdsRef = useRef<Set<string>>(new Set());
  const adminReportsPushInitRef = useRef<boolean>(false);
  const knownAdminFeedbackIdsRef = useRef<Set<string>>(new Set());
  const adminFeedbacksPushInitRef = useRef<boolean>(false);
  const seedCheckedRef = useRef<boolean>(false);
  const loadedPeerUidsRef = useRef<Set<string>>(new Set());
  const langRef = useRef<Language>(lang);
  langRef.current = lang;
  const seedNicknameRef = useRef<string | undefined>(currentUser.nickname);
  seedNicknameRef.current = currentUser.nickname;
  const seedEmailRef = useRef<string>(currentUser.nccuEmail);
  seedEmailRef.current = currentUser.nccuEmail;
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [firestorePublicProfiles, setFirestorePublicProfiles] = useState<
    Record<string, PublicProfileItem>
  >({});
  const [firestorePeerReviewsByUid, setFirestorePeerReviewsByUid] = useState<
    Record<string, ReviewItem[]>
  >({});

  // Live system color-scheme listener + dark class synchronization
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemPrefersDark(mq.matches);
    const handler = (e: MediaQueryListEvent) => {
      setSystemPrefersDark(e.matches);
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.THEME, JSON.stringify(themePreference));
    } catch {
      // ignore
    }
  }, [themePreference]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', resolvedDarkMode);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', resolvedDarkMode ? '#121316' : '#F8FAFC');
    }
  }, [resolvedDarkMode]);

  // Periodic clock tick for live expiration countdowns & status
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Firebase Auth observer + direct Firestore users/{uid} check (prevents returning login onboarding loop)
  useEffect(() => {
    let unsubUserDoc: (() => void) | null = null;
    let cancelled = false;

    const applyUserDocSnapshot = (fbUser: FirebaseUser, email: string, u: DocumentData) => {
      const bioSex: BiologicalSex | undefined =
        u.biologicalSex === 'female' || u.biologicalSex === 'male'
          ? u.biologicalSex
          : undefined;
      const hasSetup =
        u.isProfileSetup === true ||
        (Boolean(u.majorGrade || u.department) && Boolean(bioSex));
      const nick = String(u.nickname || fbUser.displayName || email.split('@')[0]);

      setCurrentUser((prev) => ({
        ...prev,
        id: fbUser.uid,
        nccuEmail: email,
        studentId: String(u.studentId || email.split('@')[0]),
        name: nick,
        nickname: nick,
        realName: u.realName ? String(u.realName) : prev.realName || nick,
        biologicalSex: bioSex || prev.biologicalSex || 'female',
        isProfileSetup: hasSetup,
        department: String(u.department || u.majorGrade || prev.department),
        year: String(u.year || prev.year),
        majorGrade: u.majorGrade ? String(u.majorGrade) : prev.majorGrade,
        doubleMajors: Array.isArray(u.doubleMajors)
          ? u.doubleMajors.map(String)
          : prev.doubleMajors,
        minors: Array.isArray(u.minors) ? u.minors.map(String) : prev.minors,
        programs: Array.isArray(u.programs) ? u.programs.map(String) : prev.programs,
        dormLocation: String(u.dormLocation || prev.dormLocation),
        bio: u.bio !== undefined ? String(u.bio) : prev.bio,
        avatar: u.avatar ? String(u.avatar) : prev.avatar,
        gender: (u.gender as UserProfile['gender']) || bioSex || prev.gender,
        zone: (u.zone as CampusZone) || prev.zone,
        canTutorSubjects: Array.isArray(u.canTutorSubjects)
          ? u.canTutorSubjects.map(String)
          : prev.canTutorSubjects,
        subscribedTags: Array.isArray(u.subscribedTags)
          ? u.subscribedTags.map(String)
          : prev.subscribedTags,
        boundPaymentGateways: Array.isArray(u.boundPaymentGateways)
          ? u.boundPaymentGateways.map(String)
          : prev.boundPaymentGateways,
        trustScore: typeof u.trustScore === 'number' ? u.trustScore : 90,
        helpCount:
          typeof u.helpCount === 'number'
            ? u.helpCount
            : typeof u.completedTasks === 'number'
              ? u.completedTasks
              : 0,
        completedTasks:
          typeof u.completedTasks === 'number' ? u.completedTasks : prev.completedTasks,
        maliciousReportCount:
          typeof u.maliciousReportCount === 'number'
            ? u.maliciousReportCount
            : prev.maliciousReportCount ?? 0,
        moderationPenaltyPoints:
          typeof u.moderationPenaltyPoints === 'number'
            ? u.moderationPenaltyPoints
            : prev.moderationPenaltyPoints ?? 0,
        reportSuspendedUntil:
          typeof u.reportSuspendedUntil === 'number'
            ? u.reportSuspendedUntil
            : prev.reportSuspendedUntil,
        seenTips: mergeSeenTips(prev.seenTips, normalizeSeenTips(u.seenTips)),
        autoCalendarSync:
          typeof u.autoCalendarSync === 'boolean'
            ? u.autoCalendarSync
            : prev.autoCalendarSync,
        bookmarkedTaskIds: Array.isArray(u.bookmarkedTaskIds)
          ? u.bookmarkedTaskIds.map(String)
          : prev.bookmarkedTaskIds || [],
        blockedUsers: Array.isArray(u.blockedUsers)
          ? u.blockedUsers.map(String)
          : prev.blockedUsers || [],
        isVerifiedStudent: true,
      }));

      if (u.seenTips && typeof u.seenTips === 'object') {
        const remoteTips = normalizeSeenTips(u.seenTips);
        setSeenTipsByUid((prev) => ({
          ...prev,
          [fbUser.uid]: mergeSeenTips(prev[fbUser.uid], remoteTips),
        }));
      }

      firestoreUserPenaltyRef.current =
        typeof u.moderationPenaltyPoints === 'number' ? u.moderationPenaltyPoints : 0;

      if (hasSetup) {
        setIsOnboarded(true);
      }
    };

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      unsubUserDoc?.();
      unsubUserDoc = null;

      if (!fbUser) {
        firestoreUserPenaltyRef.current = 0;
        if (!cancelled) {
          setFirebaseUser(null);
          setUserDocExists(false);
          setAuthCheckLoading(false);
        }
        return;
      }

      const email = fbUser.email?.trim() || '';
      if (!isAllowedNccuEmail(email)) {
        await signOut(auth);
        if (!cancelled) {
          setFirebaseUser(null);
          setUserDocExists(false);
          setIsOnboarded(false);
          setAuthCheckLoading(false);
        }
        return;
      }

      setFirebaseUser(fbUser);
      setCurrentUser((prev) => ({
        ...prev,
        id: fbUser.uid,
        nccuEmail: email,
        studentId: prev.studentId || email.split('@')[0],
        avatar: fbUser.photoURL || prev.avatar,
        isVerifiedStudent: true,
      }));

      // Live Firestore users/{uid} listener (serves persistentLocalCache immediately, saves duplicate getDoc)
      unsubUserDoc = onSnapshot(
        doc(db, 'users', fbUser.uid),
        (userSnap) => {
          if (cancelled) return;
          if (userSnap.exists()) {
            setUserDocExists(true);
            applyUserDocSnapshot(fbUser, email, userSnap.data());
          } else {
            setUserDocExists(false);
          }
          setAuthCheckLoading(false);
        },
        () => {
          if (!cancelled) {
            setAuthCheckLoading(false);
          }
        }
      );
    });

    return () => {
      cancelled = true;
      unsubUserDoc?.();
      unsubscribe();
    };
  }, []);

  const isQuotaOrOfflineError = (err: unknown): boolean => {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    return (
      msg.includes('quota') ||
      msg.includes('resource-exhausted') ||
      msg.includes('offline') ||
      msg.includes('unavailable')
    );
  };

  // Real-time Firestore listener for `tasks` (bounded by limit(50) & primitive deps)
  useEffect(() => {
    if (!isFirebaseVerified || !firebaseUid) {
      setFirestorePosts([]);
      setTasksReady(false);
      return;
    }

    const openMap = new Map<string, PostItem>();
    const mineMap = new Map<string, PostItem>();
    let openSynced = false;

    const mergeAndSetTasks = () => {
      const merged = new Map<string, PostItem>();
      openMap.forEach((v, k) => merged.set(k, v));
      mineMap.forEach((v, k) => merged.set(k, v));
      const sorted = Array.from(merged.values()).sort(
        (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
      );
      setFirestorePosts(sorted);
      if (openSynced) {
        setTasksReady(true);
      }
    };

    const qOpen = query(collection(db, 'tasks'), where('status', '==', 'open'), limit(50));
    const qMine = query(collection(db, 'tasks'), where('creatorUid', '==', firebaseUid), limit(50));

    const unsubOpen = onSnapshot(
      qOpen,
      (snapshot) => {
        openMap.clear();
        snapshot.docs.forEach((docSnap) => {
          openMap.set(docSnap.id, mapTaskDocToPostItem(docSnap, langRef.current));
        });
        openSynced = true;
        mergeAndSetTasks();
      },
      (error) => {
        if (isQuotaOrOfflineError(error)) {
          openSynced = true;
          setTasksReady(true);
          console.warn('Firestore tasks open listener fallback to cache:', error.message);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'tasks');
      }
    );

    const unsubMine = onSnapshot(
      qMine,
      (snapshot) => {
        mineMap.clear();
        snapshot.docs.forEach((docSnap) => {
          mineMap.set(docSnap.id, mapTaskDocToPostItem(docSnap, langRef.current));
        });
        mergeAndSetTasks();
      },
      (error) => {
        if (isQuotaOrOfflineError(error)) {
          console.warn('Firestore tasks mine listener fallback to cache:', error.message);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'tasks');
      }
    );

    return () => {
      unsubOpen();
      unsubMine();
    };
  }, [isFirebaseVerified, firebaseUid]);

  // Safe, idempotent one-time empty-DB starter task check (never overwrites existing real tasks)
  useEffect(() => {
    if (!isFirebaseVerified || !firebaseUid || !tasksReady || seedCheckedRef.current) return;
    seedCheckedRef.current = true;

    try {
      if (window.localStorage.getItem(STORAGE_KEYS.FIRESTORE_SEEDED) === '1') {
        return;
      }
    } catch {
      // continue check against Firestore
    }

    let cancelled = false;
    const seedInitialTasksIfEmpty = async () => {
      try {
        const openSnap = await getDocs(
          query(collection(db, 'tasks'), where('status', '==', 'open'), limit(1))
        );
        if (cancelled) return;
        if (!openSnap.empty) {
          try {
            window.localStorage.setItem(STORAGE_KEYS.FIRESTORE_SEEDED, '1');
          } catch {
            // ignore
          }
          return;
        }

        const starterSeedPosts = INITIAL_POSTS.filter(
          (p) =>
            p.status === 'open' &&
            !p.isCreatorAnonymous &&
            !p.isFemaleDormOnly &&
            (p.sexRestriction ?? 'none') === 'none'
        ).slice(0, 4);

        const creatorNick = (
          seedNicknameRef.current?.trim() ||
          auth.currentUser?.displayName?.trim() ||
          (firebaseEmail || '').split('@')[0] ||
          '政大同學'
        ).slice(0, 64);

        for (const sample of starterSeedPosts) {
          if (cancelled) break;
          const targetRef = doc(db, 'tasks', sample.id);
          const existingDoc = await getDoc(targetRef).catch(() => null);
          if (existingDoc && existingDoc.exists()) continue;

          const mins = Math.max(60, Math.min(4320, sample.remainingMinutes || 180));
          const paymentMethod = normalizeFirestorePaymentMethod(
            sample.rewardAmount === 0 ? 'free_aid' : sample.paymentMethod
          );
          const paymentDirection = normalizePaymentDirection(
            sample.rewardAmount,
            sample.paymentDirection,
            sample.payerRole
          );

          await setDoc(targetRef, {
            title: sample.title.slice(0, 160),
            ...(sample.titleEn ? { titleEn: sample.titleEn.slice(0, 160) } : {}),
            description: sample.description.slice(0, 2000),
            ...(sample.descriptionEn ? { descriptionEn: sample.descriptionEn.slice(0, 2000) } : {}),
            category: sample.category,
            ...(sample.mutualDirection ? { mutualDirection: sample.mutualDirection } : {}),
            isOnline: Boolean(sample.isOnline),
            location: sample.locationName.slice(0, 100),
            locationZone: sample.locationZone || 'downhill',
            locationLat: sample.locationCoordinates.lat,
            locationLng: sample.locationCoordinates.lng,
            price: sample.rewardAmount,
            paymentMethod,
            paymentDirection,
            ...(sample.rewardAmount > 0 && sample.paymentNote
              ? { paymentNote: sample.paymentNote.slice(0, 200) }
              : {}),
            ...(sample.rewardAmount > 0 && paymentDirection !== 'free'
              ? { payerRole: paymentDirection === 'creator_pays' ? 'creator' : 'fulfiller' }
              : {}),
            quantity: sample.remainingQuota ?? 1,
            remainingQuantity: sample.remainingQuota ?? 1,
            totalQuota: sample.totalQuota ?? 1,
            isAnonymous: false,
            isFemaleDormOnly: false,
            sexRestriction: 'none',
            tags: (sample.tags || ['#政大互助']).slice(0, 10),
            creatorUid: firebaseUid,
            creatorName: creatorNick,
            creatorEmail: firebaseEmail || seedEmailRef.current,
            creatorTrustScore: 90,
            status: 'open',
            timeOption: String(sample.timeOption || '2h').slice(0, 32),
            remainingMinutes: mins,
            expireAt: Date.now() + mins * 60000,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        }

        try {
          window.localStorage.setItem(STORAGE_KEYS.FIRESTORE_SEEDED, '1');
        } catch {
          // ignore
        }
      } catch {
        // Silent fail-safe: local INITIAL_POSTS remains available
      }
    };

    void seedInitialTasksIfEmpty();
    return () => {
      cancelled = true;
    };
  }, [isFirebaseVerified, firebaseUid, firebaseEmail, tasksReady]);

  // Real-time Firestore listener for `orders` (bounded by limit(50) & primitive deps)
  useEffect(() => {
    if (!isFirebaseVerified || !firebaseUid) {
      setFirestoreOrders([]);
      setOrdersReady(false);
      return;
    }

    const creatorOrdersMap = new Map<string, OrderItem>();
    const accepterOrdersMap = new Map<string, OrderItem>();
    let creatorSynced = false;
    let accepterSynced = false;

    const mergeAndSetOrders = () => {
      const merged = new Map<string, OrderItem>();
      creatorOrdersMap.forEach((v, k) => merged.set(k, v));
      accepterOrdersMap.forEach((v, k) => merged.set(k, v));
      const sorted = Array.from(merged.values()).sort(
        (a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0)
      );
      setFirestoreOrders(sorted);
      if (creatorSynced && accepterSynced) {
        setOrdersReady(true);
      }
    };

    const qAsCreator = query(
      collection(db, 'orders'),
      where('creatorUid', '==', firebaseUid),
      limit(50)
    );
    const qAsAccepter = query(
      collection(db, 'orders'),
      where('accepterUid', '==', firebaseUid),
      limit(50)
    );

    const unsubCreator = onSnapshot(
      qAsCreator,
      (snapshot) => {
        creatorOrdersMap.clear();
        snapshot.docs.forEach((docSnap) => {
          creatorOrdersMap.set(docSnap.id, mapOrderDocToOrderItem(docSnap));
        });
        creatorSynced = true;
        mergeAndSetOrders();
      },
      (error) => {
        if (isQuotaOrOfflineError(error)) {
          creatorSynced = true;
          if (accepterSynced) setOrdersReady(true);
          console.warn('Firestore creator orders listener fallback to cache:', error.message);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );

    const unsubAccepter = onSnapshot(
      qAsAccepter,
      (snapshot) => {
        accepterOrdersMap.clear();
        snapshot.docs.forEach((docSnap) => {
          accepterOrdersMap.set(docSnap.id, mapOrderDocToOrderItem(docSnap));
        });
        accepterSynced = true;
        mergeAndSetOrders();
      },
      (error) => {
        if (isQuotaOrOfflineError(error)) {
          accepterSynced = true;
          if (creatorSynced) setOrdersReady(true);
          console.warn('Firestore accepter orders listener fallback to cache:', error.message);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );

    return () => {
      unsubCreator();
      unsubAccepter();
    };
  }, [isFirebaseVerified, firebaseUid]);

  // Real-time Firestore listeners for `reviews`, `reports`, `notifications`, `feedbacks`, `user_blocks` (all bounded with limit(50))
  useEffect(() => {
    if (!isFirebaseVerified || !firebaseUid) {
      setFirestoreReceivedReviews([]);
      setFirestoreGivenReviews([]);
      setFirestoreReportsAgainstMe([]);
      setFirestoreMyMaliciousReports([]);
      setFirestoreAdminReports([]);
      setFirestoreMyFeedbacks([]);
      setFirestoreModerationPenalties([]);
      setReviewsReady(false);
      setReportsReady(false);
      setNotificationsReady(false);
      setMyFeedbacksReady(false);
      return;
    }

    let recLoaded = false;
    let givenLoaded = false;
    let againstMeLoaded = false;
    let myMaliciousLoaded = false;

    const qReceived = query(
      collection(db, 'reviews'),
      where('revieweeUid', '==', firebaseUid),
      limit(50)
    );
    const qGiven = query(
      collection(db, 'reviews'),
      where('reviewerUid', '==', firebaseUid),
      limit(50)
    );
    const qReportsAgainstMe = query(
      collection(db, 'reports'),
      where('reportedUid', '==', firebaseUid),
      where('status', '==', 'confirmed_violation'),
      limit(50)
    );
    const qMySubmittedReports = query(
      collection(db, 'reports'),
      where('reporterUid', '==', firebaseUid),
      limit(50)
    );

    const unsubReceived = onSnapshot(
      qReceived,
      (snapshot) => {
        const list = snapshot.docs
          .map(mapReviewDocToReviewItem)
          .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setFirestoreReceivedReviews(list);
        recLoaded = true;
        if (recLoaded && givenLoaded) setReviewsReady(true);
      },
      (error) => {
        if (isQuotaOrOfflineError(error)) {
          recLoaded = true;
          if (givenLoaded) setReviewsReady(true);
          console.warn('Firestore received reviews fallback to cache:', error.message);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'reviews');
      }
    );

    const unsubGiven = onSnapshot(
      qGiven,
      (snapshot) => {
        const list = snapshot.docs.map(mapReviewDocToReviewItem);
        setFirestoreGivenReviews(list);
        givenLoaded = true;
        if (recLoaded && givenLoaded) setReviewsReady(true);
      },
      (error) => {
        if (isQuotaOrOfflineError(error)) {
          givenLoaded = true;
          if (recLoaded) setReviewsReady(true);
          console.warn('Firestore given reviews fallback to cache:', error.message);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'reviews');
      }
    );

    const unsubReports = onSnapshot(
      qReportsAgainstMe,
      (snapshot) => {
        const list = snapshot.docs
          .map(mapReportDocToReportItem)
          .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setFirestoreReportsAgainstMe(list);
        againstMeLoaded = true;
        if (againstMeLoaded && myMaliciousLoaded) setReportsReady(true);
      },
      (error) => {
        if (isQuotaOrOfflineError(error)) {
          againstMeLoaded = true;
          if (myMaliciousLoaded) setReportsReady(true);
          console.warn('Firestore reports against me fallback to cache:', error.message);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'reports');
      }
    );

    const unsubMySubmittedReports = onSnapshot(
      qMySubmittedReports,
      (snapshot) => {
        const list = snapshot.docs
          .map(mapReportDocToReportItem)
          .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setFirestoreMySubmittedReports(list);
        setFirestoreMyMaliciousReports(list.filter((r) => r.status === 'malicious_report'));
        myMaliciousLoaded = true;
        if (againstMeLoaded && myMaliciousLoaded) setReportsReady(true);
      },
      (error) => {
        if (isQuotaOrOfflineError(error)) {
          myMaliciousLoaded = true;
          if (againstMeLoaded) setReportsReady(true);
          console.warn('Firestore submitted reports fallback to cache:', error.message);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'reports');
      }
    );

    let unsubAdminReports: (() => void) | null = null;
    if (isAdminEmail(firebaseEmail)) {
      unsubAdminReports = onSnapshot(
        query(collection(db, 'reports'), limit(50)),
        (snapshot) => {
          const list = snapshot.docs
            .map(mapReportDocToReportItem)
            .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          setFirestoreAdminReports(list);
          setAdminReportsSynced(true);
        },
        (error) => {
          if (isQuotaOrOfflineError(error)) {
            setAdminReportsSynced(true);
            console.warn('Firestore admin reports fallback to cache:', error.message);
            return;
          }
          handleFirestoreError(error, OperationType.LIST, 'reports');
        }
      );
    } else {
      setFirestoreAdminReports([]);
      setAdminReportsSynced(false);
    }

    const myNotifsMap = new Map<string, NotificationItem>();
    const adminNotifsMap = new Map<string, NotificationItem>();
    const mergeAndSetNotifications = () => {
      const merged = new Map<string, NotificationItem>();
      myNotifsMap.forEach((v, k) => merged.set(k, v));
      adminNotifsMap.forEach((v, k) => merged.set(k, v));
      const list = Array.from(merged.values()).sort(
        (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
      );
      setFirestoreNotifications(list);
      setNotificationsReady(true);
    };

    const qNotifications = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', firebaseUid),
      limit(50)
    );
    const unsubNotifications = onSnapshot(
      qNotifications,
      (snapshot) => {
        myNotifsMap.clear();
        snapshot.docs.forEach((docSnap) => {
          myNotifsMap.set(docSnap.id, mapNotificationDocToItem(docSnap));
        });
        mergeAndSetNotifications();
      },
      (error) => {
        if (isQuotaOrOfflineError(error)) {
          setNotificationsReady(true);
          console.warn('Firestore notifications fallback to cache:', error.message);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      }
    );

    let unsubAdminInboxNotifications: (() => void) | null = null;
    if (isAdminEmail(firebaseEmail)) {
      const qAdminNotifications = query(
        collection(db, 'notifications'),
        where('recipientUid', '==', 'admin_inbox'),
        limit(50)
      );
      unsubAdminInboxNotifications = onSnapshot(
        qAdminNotifications,
        (snapshot) => {
          adminNotifsMap.clear();
          snapshot.docs.forEach((docSnap) => {
            adminNotifsMap.set(docSnap.id, mapNotificationDocToItem(docSnap));
          });
          mergeAndSetNotifications();
        },
        () => undefined
      );
    }

    const qMyFeedbacks = query(
      collection(db, 'feedbacks'),
      where('uid', '==', firebaseUid),
      limit(50)
    );
    const unsubMyFeedbacks = onSnapshot(
      qMyFeedbacks,
      (snapshot) => {
        const list = snapshot.docs
          .map(mapFeedbackDocToItem)
          .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setFirestoreMyFeedbacks(list);
        setMyFeedbacksReady(true);
      },
      (error) => {
        if (isQuotaOrOfflineError(error)) {
          setMyFeedbacksReady(true);
          console.warn('Firestore my feedbacks fallback to cache:', error.message);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'feedbacks');
      }
    );

    const qModPenalties = query(
      collection(db, 'moderation_penalties'),
      where('uid', '==', firebaseUid),
      limit(50)
    );
    const unsubModPenalties = onSnapshot(
      qModPenalties,
      (snapshot) => {
        const list = snapshot.docs
          .map(mapModerationPenaltyDocToItem)
          .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setFirestoreModerationPenalties(list);
      },
      (error) => {
        if (isQuotaOrOfflineError(error)) {
          console.warn('Firestore moderation penalties fallback to cache:', error.message);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'moderation_penalties');
      }
    );

    let unsubAdminFeedbacks: (() => void) | null = null;
    if (isAdminEmail(firebaseEmail)) {
      unsubAdminFeedbacks = onSnapshot(
        query(collection(db, 'feedbacks'), limit(50)),
        (snapshot) => {
          const list = snapshot.docs
            .map(mapFeedbackDocToItem)
            .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          setFirestoreAdminFeedbacks(list);
          setAdminFeedbacksSynced(true);
        },
        (error) => {
          if (isQuotaOrOfflineError(error)) {
            setAdminFeedbacksSynced(true);
            console.warn('Firestore admin feedbacks fallback to cache:', error.message);
            return;
          }
          handleFirestoreError(error, OperationType.LIST, 'feedbacks');
        }
      );
    } else {
      setFirestoreAdminFeedbacks([]);
      setAdminFeedbacksSynced(false);
    }

    let unsubMyBlocks: (() => void) | null = null;
    let unsubBlockedByOthers: (() => void) | null = null;
    let unsubLowScoreUsers: (() => void) | null = null;

    unsubMyBlocks = onSnapshot(
      query(collection(db, 'user_blocks'), where('blockerUid', '==', firebaseUid), limit(50)),
      (snapshot) => {
        const list: UserBlockItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          const createdTs = data.createdAt?.toDate ? (data.createdAt.toDate() as Date) : null;
          return {
            id: d.id,
            blockerUid: String(data.blockerUid || firebaseUid),
            blockedUid: String(data.blockedUid || ''),
            blockedName: data.blockedName ? String(data.blockedName) : undefined,
            createdAtMs: createdTs ? createdTs.getTime() : Date.now(),
          };
        });
        setFirestoreMyBlocks(list);
      },
      () => undefined
    );

    unsubBlockedByOthers = onSnapshot(
      query(collection(db, 'user_blocks'), where('blockedUid', '==', firebaseUid), limit(50)),
      (snapshot) => {
        const list: UserBlockItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          const createdTs = data.createdAt?.toDate ? (data.createdAt.toDate() as Date) : null;
          return {
            id: d.id,
            blockerUid: String(data.blockerUid || ''),
            blockedUid: String(data.blockedUid || firebaseUid),
            blockedName: data.blockedName ? String(data.blockedName) : undefined,
            createdAtMs: createdTs ? createdTs.getTime() : Date.now(),
          };
        });
        setFirestoreBlockedByOthers(list);
      },
      () => undefined
    );

    if (isAdminEmail(firebaseEmail)) {
      unsubLowScoreUsers = onSnapshot(
        query(collection(db, 'users'), where('trustScore', '<', 60), limit(50)),
        (snapshot) => {
          const list: LowScoreUserSummary[] = snapshot.docs.map((d) => {
            const u = d.data();
            return {
              uid: String(u.uid || d.id),
              nickname: String(u.nickname || '政大同學'),
              realName: u.realName ? String(u.realName) : undefined,
              nccuEmail: String(u.nccuEmail || ''),
              trustScore: typeof u.trustScore === 'number' ? u.trustScore : 60,
              violationCount: 0,
              department: u.department ? String(u.department) : undefined,
            };
          });
          setFirestoreLowScoreUsers(list);
        },
        () => undefined
      );
    } else {
      setFirestoreLowScoreUsers([]);
    }

    return () => {
      unsubReceived();
      unsubGiven();
      unsubReports();
      unsubMySubmittedReports();
      unsubAdminReports?.();
      unsubNotifications();
      unsubAdminInboxNotifications?.();
      unsubMyFeedbacks();
      unsubModPenalties();
      unsubAdminFeedbacks?.();
      unsubMyBlocks?.();
      unsubBlockedByOthers?.();
      unsubLowScoreUsers?.();
    };
  }, [isFirebaseVerified, firebaseUid, firebaseEmail]);

  // Deduplicated one-time fetch for unseen creators' `public_profiles/{uid}` and `reviews` (no per-UID onSnapshot fan-out)
  const visiblePeerUidsKey = useMemo(() => {
    const uidSet = new Set<string>();
    posts.forEach((p) => {
      if (p.creatorId && /^[a-zA-Z0-9_\-]+$/.test(p.creatorId)) {
        uidSet.add(p.creatorId);
      }
    });
    orders.forEach((o) => {
      if (o.creatorUid && /^[a-zA-Z0-9_\-]+$/.test(o.creatorUid)) {
        uidSet.add(o.creatorUid);
      }
      if (o.accepterUid && /^[a-zA-Z0-9_\-]+$/.test(o.accepterUid)) {
        uidSet.add(o.accepterUid);
      }
    });
    return Array.from(uidSet).sort().join(',');
  }, [posts, orders]);

  useEffect(() => {
    if (!isFirebaseVerified || !firebaseUid) {
      loadedPeerUidsRef.current.clear();
      setFirestorePublicProfiles({});
      setFirestorePeerReviewsByUid({});
      return;
    }
    if (!visiblePeerUidsKey) return;

    const unseenUids = visiblePeerUidsKey
      .split(',')
      .filter((uid) => uid && uid !== firebaseUid && !loadedPeerUidsRef.current.has(uid))
      .slice(0, 50);

    if (unseenUids.length === 0) return;
    unseenUids.forEach((uid) => loadedPeerUidsRef.current.add(uid));

    let cancelled = false;

    const fetchUnseenPeers = async () => {
      const nextProfiles: Record<string, PublicProfileItem> = {};
      const nextReviews: Record<string, ReviewItem[]> = {};

      await Promise.allSettled(
        unseenUids.map(async (uid) => {
          try {
            const profSnap = await getDoc(doc(db, 'public_profiles', uid));
            if (!cancelled && profSnap.exists()) {
              const d = profSnap.data();
              nextProfiles[uid] = {
                uid: String(d.uid || uid),
                nickname: String(d.nickname || '政大同學'),
                biologicalSex:
                  d.biologicalSex === 'female' || d.biologicalSex === 'male'
                    ? d.biologicalSex
                    : undefined,
                department: String(d.department || ''),
                year: String(d.year || ''),
                majorGrade: d.majorGrade ? String(d.majorGrade) : undefined,
                doubleMajors: Array.isArray(d.doubleMajors) ? d.doubleMajors.map(String) : undefined,
                minors: Array.isArray(d.minors) ? d.minors.map(String) : undefined,
                programs: Array.isArray(d.programs) ? d.programs.map(String) : undefined,
                dormLocation: d.dormLocation ? String(d.dormLocation) : undefined,
                zone: (d.zone as CampusZone) || undefined,
                bio: d.bio ? String(d.bio) : undefined,
                avatar: d.avatar ? String(d.avatar) : undefined,
                canTutorSubjects: Array.isArray(d.canTutorSubjects)
                  ? d.canTutorSubjects.map(String)
                  : undefined,
                subscribedTags: Array.isArray(d.subscribedTags)
                  ? d.subscribedTags.map(String)
                  : undefined,
                trustScore: typeof d.trustScore === 'number' ? d.trustScore : 90,
                helpCount: typeof d.helpCount === 'number' ? d.helpCount : 0,
              };
            }
          } catch {
            // Serve from local fallback / cache
          }

          try {
            const revSnap = await getDocs(
              query(collection(db, 'reviews'), where('revieweeUid', '==', uid), limit(50))
            );
            if (!cancelled) {
              nextReviews[uid] = revSnap.docs.map(mapReviewDocToReviewItem);
            }
          } catch {
            // Serve from local fallback / cache
          }
        })
      );

      if (cancelled) return;
      if (Object.keys(nextProfiles).length > 0) {
        setFirestorePublicProfiles((prev) => ({ ...prev, ...nextProfiles }));
      }
      if (Object.keys(nextReviews).length > 0) {
        setFirestorePeerReviewsByUid((prev) => ({ ...prev, ...nextReviews }));
      }
    };

    void fetchUnseenPeers();

    return () => {
      cancelled = true;
    };
  }, [isFirebaseVerified, firebaseUid, visiblePeerUidsKey]);

  const publicProfilesByUid = useMemo<Record<string, PublicProfileItem>>(() => {
    const map: Record<string, PublicProfileItem> = readLocalProfileDirectory();
    if (isFirebaseVerified) {
      Object.entries(firestorePublicProfiles).forEach(([uid, profile]) => {
        map[uid] = profile;
      });
    }
    map[currentUser.id] = {
      uid: currentUser.id,
      nickname: currentUser.nickname || currentUser.name,
      avatar: currentUser.avatar,
      biologicalSex: currentUser.biologicalSex,
      department: currentUser.department,
      year: currentUser.year,
      majorGrade: currentUser.majorGrade,
      doubleMajors: currentUser.doubleMajors,
      minors: currentUser.minors,
      programs: currentUser.programs,
      dormLocation: currentUser.dormLocation,
      zone: currentUser.zone,
      bio: currentUser.bio,
      canTutorSubjects: currentUser.canTutorSubjects,
      trustScore: currentUser.trustScore,
      helpCount: currentUser.helpCount,
    };
    return map;
  }, [isFirebaseVerified, firestorePublicProfiles, currentUser]);

  const blockedByMeList = useMemo<UserBlockItem[]>(() => {
    const map = new Map<string, UserBlockItem>();
    localBlocks
      .filter((b) => b.blockerUid === currentUser.id && b.blockedUid)
      .forEach((b) => {
        const prof = publicProfilesByUid[b.blockedUid];
        map.set(b.blockedUid, {
          ...b,
          blockedName: b.blockedName || prof?.nickname || b.blockedUid,
        });
      });
    if (isFirebaseVerified) {
      firestoreMyBlocks.forEach((b) => {
        if (!b.blockedUid) return;
        const prof = publicProfilesByUid[b.blockedUid];
        map.set(b.blockedUid, {
          ...b,
          blockedName: b.blockedName || prof?.nickname || b.blockedUid,
        });
      });
    }
    (currentUser.blockedUsers || []).forEach((uid) => {
      if (!uid || map.has(uid)) return;
      const prof = publicProfilesByUid[uid];
      map.set(uid, {
        id: `${currentUser.id}_${uid}`,
        blockerUid: currentUser.id,
        blockedUid: uid,
        blockedName: prof?.nickname || uid,
      });
    });
    return Array.from(map.values()).sort(
      (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
    );
  }, [localBlocks, firestoreMyBlocks, currentUser.id, currentUser.blockedUsers, isFirebaseVerified, publicProfilesByUid]);

  const blockedPeerUids = useMemo<Set<string>>(() => {
    const set = new Set<string>();
    blockedByMeList.forEach((b) => set.add(b.blockedUid));
    localBlocks
      .filter((b) => b.blockedUid === currentUser.id && b.blockerUid)
      .forEach((b) => set.add(b.blockerUid));
    if (isFirebaseVerified) {
      firestoreBlockedByOthers.forEach((b) => {
        if (b.blockerUid) set.add(b.blockerUid);
      });
    }
    return set;
  }, [blockedByMeList, localBlocks, firestoreBlockedByOthers, isFirebaseVerified, currentUser.id]);

  const lowScoreUsers = useMemo<LowScoreUserSummary[]>(() => {
    const violationCountMap = new Map<string, number>();
    adminReports.forEach((r) => {
      if (
        r.status === 'confirmed_violation' &&
        r.reasonCategory !== 'sex_change_request' &&
        r.reportedUserId
      ) {
        violationCountMap.set(
          r.reportedUserId,
          (violationCountMap.get(r.reportedUserId) ?? 0) + 1
        );
      }
    });

    const map = new Map<string, LowScoreUserSummary>();
    if (isFirebaseVerified) {
      firestoreLowScoreUsers.forEach((u) => {
        if (u.trustScore < 60) {
          map.set(u.uid, {
            ...u,
            violationCount: violationCountMap.get(u.uid) ?? u.violationCount ?? 0,
          });
        }
      });
    } else {
      const candidates = [currentUser, ...DEMO_USERS];
      candidates.forEach((u) => {
        if (u.trustScore < 60 && !map.has(u.id)) {
          map.set(u.id, {
            uid: u.id,
            nickname: u.nickname || u.name,
            realName: u.realName,
            nccuEmail: u.nccuEmail,
            trustScore: u.trustScore,
            violationCount: violationCountMap.get(u.id) ?? u.disputeCount ?? 0,
            department: u.majorGrade || u.department,
          });
        }
      });
    }
    return Array.from(map.values()).sort((a, b) => a.trustScore - b.trustScore);
  }, [isFirebaseVerified, firestoreLowScoreUsers, adminReports, currentUser]);

  const ratingStatsByUid = useMemo<Record<string, RatingStats>>(() => {
    const stats: Record<string, RatingStats> = {};
    if (isFirebaseVerified) {
      Object.entries(firestorePeerReviewsByUid).forEach(([uid, list]) => {
        if (list.length > 0) {
          const sum = list.reduce((acc, r) => acc + (r.rating || 0), 0);
          stats[uid] = { avgRating: sum / list.length, count: list.length };
        } else {
          stats[uid] = { avgRating: null, count: 0 };
        }
      });
    } else {
      const grouped: Record<string, ReviewItem[]> = {};
      localReviews.forEach((r) => {
        if (!grouped[r.revieweeUid]) grouped[r.revieweeUid] = [];
        grouped[r.revieweeUid].push(r);
      });
      Object.entries(grouped).forEach(([uid, list]) => {
        const sum = list.reduce((acc, r) => acc + (r.rating || 0), 0);
        stats[uid] = { avgRating: sum / list.length, count: list.length };
      });
    }
    if (receivedReviews.length > 0) {
      const sum = receivedReviews.reduce((acc, r) => acc + (r.rating || 0), 0);
      stats[currentUser.id] = {
        avgRating: sum / receivedReviews.length,
        count: receivedReviews.length,
      };
    }
    return stats;
  }, [
    isFirebaseVerified,
    firestorePeerReviewsByUid,
    localReviews,
    receivedReviews,
    currentUser.id,
  ]);

  // Deterministic live calculation of `helpCount` & `trustScore` (base 90, only confirmed_violation deducts 10)
  const { computedHelpCount, computedTrustScore } = useMemo(() => {
    const completedOrders = orders
      .filter(
        (o) =>
          (o.status === 'completed' ||
            ((o.status === 'reported' ||
              o.status === 'under_review' ||
              o.status === 'disputed') &&
              (o.preReportStatus === 'completed' ||
                Boolean(o.completedAtMs) ||
                (o.creatorDoneConfirmed && o.accepterDoneConfirmed)))) &&
          (o.creatorUid === currentUser.id || o.accepterUid === currentUser.id)
      )
      .sort(
        (a, b) =>
          (a.completedAtMs ?? a.updatedAtMs ?? a.createdAtMs ?? 0) -
          (b.completedAtMs ?? b.updatedAtMs ?? b.createdAtMs ?? 0)
      );

    const lastCountedByPeer: Record<string, number> = {};
    let helpTotal = 0;

    for (const ord of completedOrders) {
      const peerUid = ord.creatorUid === currentUser.id ? ord.accepterUid : ord.creatorUid;
      const ts = ord.completedAtMs ?? ord.updatedAtMs ?? ord.createdAtMs ?? 0;
      const prevTs = lastCountedByPeer[peerUid];
      if (prevTs === undefined || ts - prevTs >= ONE_DAY_MS) {
        helpTotal += 1;
        lastCountedByPeer[peerUid] = ts;
      }
    }

    const waivedReviewIds = new Set(
      myFeedbacks
        .filter((f) => f.category === 'review_appeal' && f.appealRestored && f.reviewId)
        .map((f) => f.reviewId as string)
    );
    const waivedReportIds = new Set(
      myFeedbacks
        .filter((f) => f.category === 'appeal' && f.appealRestored && f.reportId)
        .map((f) => f.reportId as string)
    );

    const reviewDelta = receivedReviews.reduce(
      (acc, rev) => (waivedReviewIds.has(rev.id) ? acc : acc + (rev.scoreDelta || 0)),
      0
    );
    const confirmedViolations = reportsAgainstMe.filter(
      (r) =>
        r.status === 'confirmed_violation' &&
        r.reasonCategory !== 'sex_change_request' &&
        !waivedReportIds.has(r.id)
    ).length;
    const maliciousCount = isFirebaseVerified
      ? Math.max(currentUser.maliciousReportCount ?? 0, firestoreMyMaliciousReports.length)
      : Math.max(
          currentUser.maliciousReportCount ?? 0,
          localReports.filter(
            (r) => r.reporterId === currentUser.id && r.status === 'malicious_report'
          ).length
        );

    const modPenalty = currentUser.moderationPenaltyPoints ?? 0;
    const score = Math.max(
      0,
      Math.min(100, 90 + reviewDelta - confirmedViolations * 10 - maliciousCount * 10 - modPenalty)
    );
    return { computedHelpCount: helpTotal, computedTrustScore: score };
  }, [
    orders,
    receivedReviews,
    reportsAgainstMe,
    myFeedbacks,
    isFirebaseVerified,
    currentUser.maliciousReportCount,
    currentUser.moderationPenaltyPoints,
    currentUser.id,
    firestoreMyMaliciousReports,
    localReports,
  ]);

  // Helper to sync non-PII `public_profiles/{uid}`
  const syncPublicProfileToFirestore = async (
    uid: string,
    profile: UserProfile,
    trustScore: number,
    helpCount: number
  ) => {
    const pubPayload: Record<string, unknown> = {
      uid,
      nickname: (profile.nickname || profile.name).slice(0, 64),
      department: (profile.department || '').slice(0, 64),
      year: (profile.year || '').slice(0, 32),
      majorGrade: (profile.majorGrade || '').slice(0, 64),
      doubleMajors: (profile.doubleMajors || []).slice(0, 10),
      minors: (profile.minors || []).slice(0, 10),
      programs: (profile.programs || []).slice(0, 10),
      dormLocation: (profile.dormLocation || '').slice(0, 64),
      bio: (profile.bio || '').slice(0, 300),
      zone: profile.zone || 'downhill',
      canTutorSubjects: (profile.canTutorSubjects || []).slice(0, 30),
      subscribedTags: (profile.subscribedTags || []).slice(0, 30),
      trustScore,
      helpCount,
      updatedAt: serverTimestamp(),
    };
    if (profile.avatar && profile.avatar.length <= 240000) {
      pubPayload.avatar = profile.avatar;
    }
    if (profile.biologicalSex === 'female' || profile.biologicalSex === 'male') {
      pubPayload.biologicalSex = profile.biologicalSex;
    }

    try {
      await setDoc(doc(db, 'public_profiles', uid), pubPayload);
    } catch {
      // keep silent if user doc isn't initialized yet
    }
  };

  // Sync computed trustScore & helpCount back to currentUser, `users/{uid}`, and `public_profiles/{uid}`
  useEffect(() => {
    if (!isOnboarded) return;
    if (
      isFirebaseVerified &&
      (!ordersReady || !reviewsReady || !reportsReady || !myFeedbacksReady || !userDocExists)
    ) {
      return;
    }

    const localPenalty = currentUser.moderationPenaltyPoints ?? 0;
    const needsPenaltyIncreaseSync =
      isFirebaseVerified &&
      Boolean(firebaseUser) &&
      userDocExists &&
      localPenalty > firestoreUserPenaltyRef.current;

    if (
      currentUser.trustScore === computedTrustScore &&
      currentUser.helpCount === computedHelpCount &&
      !needsPenaltyIncreaseSync
    ) {
      return;
    }

    const updatedProfile: UserProfile = {
      ...currentUser,
      trustScore: computedTrustScore,
      helpCount: computedHelpCount,
      completedTasks: computedHelpCount,
    };
    if (
      currentUser.trustScore !== computedTrustScore ||
      currentUser.helpCount !== computedHelpCount
    ) {
      setCurrentUser(updatedProfile);
    }

    if (isFirebaseVerified && firebaseUser && userDocExists) {
      const userPatch: Record<string, unknown> = {
        trustScore: computedTrustScore,
        helpCount: computedHelpCount,
        completedTasks: computedHelpCount,
        updatedAt: serverTimestamp(),
      };
      if (needsPenaltyIncreaseSync) {
        userPatch.moderationPenaltyPoints = localPenalty;
      }
      void updateDoc(doc(db, 'users', firebaseUser.uid), userPatch).catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      });
      void syncPublicProfileToFirestore(
        firebaseUser.uid,
        updatedProfile,
        computedTrustScore,
        computedHelpCount
      );
    }
  }, [
    isOnboarded,
    isFirebaseVerified,
    firebaseUser,
    userDocExists,
    ordersReady,
    reviewsReady,
    reportsReady,
    myFeedbacksReady,
    computedTrustScore,
    computedHelpCount,
    currentUser,
  ]);

  // Persist lightweight local cache
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.LANG, JSON.stringify(lang));
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.ONBOARDED, JSON.stringify(isOnboarded));
    } catch {
      // ignore
    }
  }, [isOnboarded]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(currentUser));
      syncLocalProfileDirectory(currentUser);
    } catch {
      // ignore
    }
  }, [currentUser]);

  // Cross-tab & cross-account live localStorage pool synchronization
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorageSync = (e: StorageEvent) => {
      if (!e.key || e.newValue === null) return;
      try {
        if (e.key === STORAGE_KEYS.POSTS) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setLocalPosts(parsed);
        } else if (e.key === STORAGE_KEYS.DRAFTS) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setLocalDrafts(parsed);
        } else if (e.key === STORAGE_KEYS.DELETED_POSTS) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setDeletedPostIds(parsed);
        } else if (e.key === STORAGE_KEYS.ORDERS) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setLocalOrders(parsed);
        } else if (e.key === STORAGE_KEYS.ORDER_MSGS) {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === 'object') setLocalOrderMessagesMap(parsed);
        } else if (e.key === STORAGE_KEYS.REVIEWS) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setLocalReviews(parsed);
        } else if (e.key === STORAGE_KEYS.REPORTS) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setLocalReports(parsed);
        } else if (e.key === STORAGE_KEYS.NOTIFICATIONS) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setLocalNotifications(parsed);
        } else if (e.key === STORAGE_KEYS.FEEDBACKS) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setLocalFeedbacks(parsed);
        } else if (e.key === STORAGE_KEYS.MOD_PENALTIES) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setLocalModerationPenalties(parsed);
        } else if (e.key === STORAGE_KEYS.BLOCKS) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setLocalBlocks(parsed);
        }
      } catch {
        // ignore malformed storage updates
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.POSTS, JSON.stringify(localPosts));
    } catch {
      // ignore
    }
  }, [localPosts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.DRAFTS, JSON.stringify(localDrafts));
    } catch {
      // ignore
    }
  }, [localDrafts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.DELETED_POSTS, JSON.stringify(deletedPostIds));
    } catch {
      // ignore
    }
  }, [deletedPostIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(localOrders));
    } catch {
      // ignore
    }
  }, [localOrders]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.ORDER_MSGS, JSON.stringify(localOrderMessagesMap));
    } catch {
      // ignore
    }
  }, [localOrderMessagesMap]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(localReviews));
    } catch {
      // ignore
    }
  }, [localReviews]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify(localReports));
    } catch {
      // ignore
    }
  }, [localReports]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.NOTIFICATIONS,
        JSON.stringify(localNotifications)
      );
    } catch {
      // ignore
    }
  }, [localNotifications]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.FEEDBACKS, JSON.stringify(localFeedbacks));
    } catch {
      // ignore
    }
  }, [localFeedbacks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.MOD_PENALTIES,
        JSON.stringify(localModerationPenalties)
      );
    } catch {
      // ignore
    }
  }, [localModerationPenalties]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.BLOCKS, JSON.stringify(localBlocks));
    } catch {
      // ignore
    }
  }, [localBlocks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.CHAT_READ, JSON.stringify(chatReadMap));
    } catch {
      // ignore
    }
  }, [chatReadMap]);

  const currentUserChatReadMap = useMemo(() => {
    const prefix = `${currentUser.id}::`;
    const mapped: Record<string, number> = {};
    Object.entries(chatReadMap).forEach(([key, val]) => {
      if (key.startsWith(prefix)) {
        mapped[key.slice(prefix.length)] = val;
      }
    });
    return mapped;
  }, [chatReadMap, currentUser.id]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.SEEN_TIPS, JSON.stringify(seenTipsByUid));
    } catch {
      // ignore
    }
  }, [seenTipsByUid]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.SEEN_NOTIFS, JSON.stringify(seenNotifsByUid));
    } catch {
      // ignore
    }
  }, [seenNotifsByUid]);

  const currentSeenTips = useMemo(
    () => mergeSeenTips(seenTipsByUid[currentUser.id], currentUser.seenTips),
    [seenTipsByUid, currentUser.id, currentUser.seenTips]
  );

  const handleDismissContextualTip = (tipKey: TipKey) => {
    const nextTips: SeenTipsMap = {
      ...currentSeenTips,
      [tipKey]: true,
    };
    setSeenTipsByUid((prev) => {
      const nextMap = {
        ...prev,
        [currentUser.id]: mergeSeenTips(prev[currentUser.id], nextTips),
      };
      try {
        window.localStorage.setItem(STORAGE_KEYS.SEEN_TIPS, JSON.stringify(nextMap));
      } catch {
        // ignore
      }
      return nextMap;
    });
    setCurrentUser((prev) => ({
      ...prev,
      seenTips: mergeSeenTips(prev.seenTips, nextTips),
    }));

    if (isFirebaseVerified && firebaseUser) {
      updateDoc(doc(db, 'users', firebaseUser.uid), {
        seenTips: nextTips,
        updatedAt: serverTimestamp(),
      }).catch((error) => {
        handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      });
    }
  };

  // #41 Reset contextual feature tips & launch 3-page Feature Onboarding Tour
  const handleResetOnboardingExperience = () => {
    setSeenTipsByUid((prev) => {
      const nextMap = {
        ...prev,
        [currentUser.id]: { ...DEFAULT_SEEN_TIPS },
      };
      try {
        window.localStorage.setItem(STORAGE_KEYS.SEEN_TIPS, JSON.stringify(nextMap));
      } catch {
        // ignore
      }
      return nextMap;
    });
    setCurrentUser((prev) => ({
      ...prev,
      seenTips: { ...DEFAULT_SEEN_TIPS },
    }));
    if (isFirebaseVerified && firebaseUser) {
      updateDoc(doc(db, 'users', firebaseUser.uid), {
        seenTips: { ...DEFAULT_SEEN_TIPS },
        updatedAt: serverTimestamp(),
      }).catch((error) => {
        handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      });
    }
    setCurrentNavTab('tasks');
    setShowPwaGuide(false);
    setShowPermissionsOnboarding(false);
    setShowTagsBubbleOnboarding(false);
    setShowFeatureTour(true);
    showToast(
      lang === 'zh'
        ? '已開啟新手體驗模式，為您重新導覽核心功能與頁面提示！'
        : 'Onboarding tour & contextual tips reset!'
    );
  };

  const handleMarkOrderRead = (orderId: string, timestampMs?: number) => {
    const ts = timestampMs || Date.now();
    const storageKey = `${currentUser.id}::${orderId}`;
    setChatReadMap((prev) => {
      if ((prev[storageKey] ?? 0) >= ts) return prev;
      return { ...prev, [storageKey]: ts };
    });
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3600);
  };

  // PWA Notification Click Deep-Linking (BroadcastChannel + SW postMessage + URL query)
  useEffect(() => {
    const applyNavPayload = (payload?: PwaPushPayload | null) => {
      if (!payload) return;
      if (payload.openNotifications) {
        setIsNotificationsModalOpen(true);
        return;
      }
      if (payload.openAdmin && isAdminUser) {
        setCurrentNavTab('admin');
        return;
      }
      if (payload.orderId) {
        setCurrentNavTab('chats');
        setActiveChatOrderId(payload.orderId);
        return;
      }
      if (payload.taskId) {
        setCurrentNavTab('tasks');
        setSelectedDetailPostId(payload.taskId);
        return;
      }
      if (payload.tab) {
        setCurrentNavTab(payload.tab === 'map' ? 'locations' : payload.tab === 'feed' ? 'tasks' : payload.tab);
      }
    };

    try {
      const params = new URLSearchParams(window.location.search);
      const pushTab = params.get('pushTab') as PwaPushPayload['tab'] | null;
      const pushOrderId = params.get('pushOrderId');
      const pushTaskId = params.get('pushTaskId');
      if (pushTab || pushOrderId || pushTaskId) {
        applyNavPayload({
          tab: pushTab || undefined,
          orderId: pushOrderId || undefined,
          taskId: pushTaskId || undefined,
        });
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {
      // ignore
    }

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('nccu_loop_push_nav');
      channel.onmessage = (event) => {
        applyNavPayload(event.data as PwaPushPayload);
      };
    } catch {
      // ignore
    }

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'NCCU_LOOP_PUSH_NAV') {
        applyNavPayload(event.data.payload as PwaPushPayload);
      }
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }

    return () => {
      channel?.close();
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, [isAdminUser]);

  // PWA Push Scenarios #1 (Direct Message) & #5 (New Order Application)
  useEffect(() => {
    if (!isOnboarded) {
      ordersPushInitRef.current = false;
      return;
    }
    if (isFirebaseVerified && !ordersReady) return;

    if (!ordersPushInitRef.current) {
      const msgMap: Record<string, number> = {};
      const statusMap: Record<string, string> = {};
      orders.forEach((o) => {
        if (o.lastMessageAtMs) msgMap[o.id] = o.lastMessageAtMs;
        statusMap[o.id] = o.status;
      });
      prevOrderMsgTimesRef.current = msgMap;
      prevOrderStatusesRef.current = statusMap;
      ordersPushInitRef.current = true;
      return;
    }

    orders.forEach((o) => {
      const prevMsgTime = prevOrderMsgTimesRef.current[o.id] ?? 0;
      if (
        o.lastMessageAtMs &&
        o.lastMessageAtMs > prevMsgTime &&
        o.lastMessageSenderUid &&
        o.lastMessageSenderUid !== currentUser.id &&
        o.lastMessageSenderUid !== 'system'
      ) {
        const isCreator = o.creatorUid === currentUser.id;
        const isProtectedOrder =
          o.status === 'under_review' ||
          o.status === 'reported' ||
          o.status === 'terminated_violation';
        const isTarget =
          isProtectedOrder &&
          (o.reportedTargetUid
            ? o.reportedTargetUid === currentUser.id
            : Boolean(o.reportedByUid && o.reportedByUid !== currentUser.id));
        const peerRevealed =
          !o.creatorAnonymous || (o.revealCreator && o.revealAccepter);
        const peerName = isTarget
          ? lang === 'zh'
            ? '政大匿名同學'
            : 'Anonymous NCCU Peer'
          : peerRevealed
            ? isCreator
              ? o.accepterName
              : o.creatorName
            : lang === 'zh'
              ? '政大匿名同學'
              : 'Anonymous NCCU Peer';
        const msgEventId = `msg_${o.id}_${o.lastMessageAtMs}`;
        void dispatchPwaNotification(
          {
            title:
              lang === 'zh' ? `${peerName} 傳來新訊息` : `New message from ${peerName}`,
            body: `${o.taskTitle}：${o.lastMessageText || (lang === 'zh' ? '新訊息' : 'New message')}`,
            tag: msgEventId,
            data: { tab: 'chats', orderId: o.id },
          },
          { uid: currentUser.id, eventId: msgEventId }
        );
      }

      if (
        !(o.id in prevOrderStatusesRef.current) &&
        o.creatorUid === currentUser.id &&
        (o.status === 'pending_approval' || o.status === 'pending_confirm')
      ) {
        const applyEventId = `apply_${o.id}`;
        void dispatchPwaNotification(
          {
            title: lang === 'zh' ? '收到新的接單申請' : 'New Order Application',
            body:
              lang === 'zh'
                ? `「${o.taskTitle}」有新同學申請接單，點擊查看對方檔案並審核。`
                : `A student applied for "${o.taskTitle}". Tap to review their profile.`,
            tag: applyEventId,
            data: { tab: 'chats', orderId: o.id },
          },
          { uid: currentUser.id, eventId: applyEventId }
        );
      }
    });

    const nextMsgMap: Record<string, number> = {};
    const nextStatusMap: Record<string, string> = {};
    orders.forEach((o) => {
      if (o.lastMessageAtMs) nextMsgMap[o.id] = o.lastMessageAtMs;
      nextStatusMap[o.id] = o.status;
    });
    prevOrderMsgTimesRef.current = nextMsgMap;
    prevOrderStatusesRef.current = nextStatusMap;
  }, [orders, ordersReady, isFirebaseVerified, isOnboarded, currentUser.id, lang]);

  // PWA Push Scenarios #2 (Potentially Interesting Task) & #3 (Followed Tag New Task)
  useEffect(() => {
    if (!isOnboarded) {
      tasksPushInitRef.current = false;
      return;
    }
    if (isFirebaseVerified && !tasksReady) return;

    if (!tasksPushInitRef.current) {
      knownOpenTaskIdsRef.current = new Set(posts.map((p) => p.id));
      tasksPushInitRef.current = true;
      return;
    }

    posts.forEach((p) => {
      if (knownOpenTaskIdsRef.current.has(p.id)) return;
      knownOpenTaskIdsRef.current.add(p.id);
      if (p.creatorId === currentUser.id || p.status !== 'open') return;

      const effSex: SexRestriction =
        p.sexRestriction ?? (p.isFemaleDormOnly ? 'female' : 'none');
      if (
        (effSex === 'female' && currentUser.biologicalSex !== 'female') ||
        (effSex === 'male' && currentUser.biologicalSex !== 'male')
      ) {
        return;
      }

      const matchedTag = findMatchingSubscribedTag(p, currentUser.subscribedTags);
      if (matchedTag) {
        const tagEventId = `tag_${p.id}`;
        void dispatchPwaNotification(
          {
            title:
              lang === 'zh'
                ? `追蹤標籤 #${matchedTag} 有新任務`
                : `New task matching #${matchedTag}`,
            body: `${p.title} · ${p.locationName}`,
            tag: tagEventId,
            data: { tab: 'tasks', taskId: p.id },
          },
          { uid: currentUser.id, eventId: tagEventId }
        );
        return;
      }

      const interest = isTaskInterestingToUser(p, currentUser, orders);
      if (interest.matched) {
        const interestEventId = `interest_${p.id}`;
        void dispatchPwaNotification(
          {
            title: lang === 'zh' ? '你可能有興趣的新任務' : 'New Task You May Like',
            body: `${p.title}（${lang === 'zh' ? interest.reasonZh : interest.reasonEn}）`,
            tag: interestEventId,
            data: { tab: 'tasks', taskId: p.id },
          },
          { uid: currentUser.id, eventId: interestEventId }
        );
      }
    });
  }, [posts, tasksReady, isFirebaseVerified, isOnboarded, currentUser, orders, lang]);

  // PWA Push Scenario #4 (Upcoming Active Order — 30-Minute Reminder)
  useEffect(() => {
    if (!isOnboarded) return;
    const storageKey = `nccu_loop_upcoming_pushed_${currentUser.id}`;
    let pushedIds: string[] = [];
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) pushedIds = JSON.parse(raw) as string[];
    } catch {
      pushedIds = [];
    }
    const pushedSet = new Set(pushedIds);
    let updated = false;

    orders.forEach((o) => {
      if (o.status !== 'in_progress') return;
      if (o.creatorUid !== currentUser.id && o.accepterUid !== currentUser.id) return;
      if (typeof o.taskExpireAt !== 'number') return;
      const diffMs = o.taskExpireAt - nowTick;
      if (diffMs > 0 && diffMs <= 30 * 60 * 1000 && !pushedSet.has(o.id)) {
        pushedSet.add(o.id);
        updated = true;
        const minsLeft = Math.max(1, Math.round(diffMs / 60000));
        const upcomingEventId = `upcoming_${o.id}`;
        void dispatchPwaNotification(
          {
            title: lang === 'zh' ? '即將到來的任務提醒' : 'Upcoming Task Reminder',
            body:
              lang === 'zh'
                ? `「${o.taskTitle}」將於 ${minsLeft} 分鐘後到期（${o.taskLocation}）`
                : `"${o.taskTitle}" expires in ${minsLeft} mins at ${o.taskLocationEn || o.taskLocation}`,
            tag: upcomingEventId,
            data: { tab: 'chats', orderId: o.id },
          },
          { uid: currentUser.id, eventId: upcomingEventId }
        );
      }
    });

    if (updated) {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(Array.from(pushedSet).slice(-100)));
      } catch {
        // ignore
      }
    }
  }, [nowTick, orders, isOnboarded, currentUser.id, lang]);

  // PWA Push Scenarios #6 & #7 (Admin-Only: New Reports & New Support Tickets)
  useEffect(() => {
    if (!isOnboarded || !isAdminUser) {
      adminReportsPushInitRef.current = false;
      return;
    }
    if (isFirebaseVerified && !adminReportsSynced) return;

    if (!adminReportsPushInitRef.current) {
      knownAdminReportIdsRef.current = new Set(adminReports.map((r) => r.id));
      adminReportsPushInitRef.current = true;
      return;
    }

    adminReports.forEach((rep) => {
      if (knownAdminReportIdsRef.current.has(rep.id)) return;
      knownAdminReportIdsRef.current.add(rep.id);
      if (
        rep.status === 'pending' ||
        rep.status === 'pending_review' ||
        rep.status === 'submitted' ||
        rep.status === 'frozen_escrow'
      ) {
        const repEventId = `admin_rep_${rep.id}`;
        void dispatchPwaNotification(
          {
            title: lang === 'zh' ? '管理員通知：收到新的檢舉案件' : 'Admin: New Safety Report',
            body: `${rep.taskTitle || (lang === 'zh' ? '校園互助' : 'Campus Order')} · ${rep.description}`,
            tag: repEventId,
            data: { openAdmin: true },
          },
          { uid: currentUser.id, eventId: repEventId }
        );
      }
    });
  }, [adminReports, adminReportsSynced, isFirebaseVerified, isOnboarded, isAdminUser, currentUser.id, lang]);

  useEffect(() => {
    if (!isOnboarded || !isAdminUser) {
      adminFeedbacksPushInitRef.current = false;
      return;
    }
    if (isFirebaseVerified && !adminFeedbacksSynced) return;

    if (!adminFeedbacksPushInitRef.current) {
      knownAdminFeedbackIdsRef.current = new Set(adminFeedbacks.map((f) => f.id));
      adminFeedbacksPushInitRef.current = true;
      return;
    }

    adminFeedbacks.forEach((fb) => {
      if (knownAdminFeedbackIdsRef.current.has(fb.id)) return;
      knownAdminFeedbackIdsRef.current.add(fb.id);
      if (fb.status === 'pending') {
        const fbEventId = `admin_fb_${fb.id}`;
        void dispatchPwaNotification(
          {
            title:
              lang === 'zh' ? '管理員通知：收到新的問題／轉接留言' : 'Admin: New Support Ticket',
            body: `${fb.nickname}：${fb.content}`,
            tag: fbEventId,
            data: { openAdmin: true },
          },
          { uid: currentUser.id, eventId: fbEventId }
        );
      }
    });
  }, [adminFeedbacks, adminFeedbacksSynced, isFirebaseVerified, isOnboarded, isAdminUser, currentUser.id, lang]);

  // Persistent Deduplication for Formal System/Violation Notifications (skip read, pushedAt, or localStorage pushed eventId)
  useEffect(() => {
    if (!isOnboarded) {
      pushedNotifEventsRef.current.clear();
      return;
    }
    if (isFirebaseVerified && !notificationsReady) return;

    rawNotifications.forEach((n) => {
      const evId = n.eventId || `notif_${n.id}`;
      if (n.read) return;
      if (typeof n.pushedAt === 'number') {
        markEventPushed(currentUser.id, evId);
        return;
      }
      if (pushedNotifEventsRef.current.has(evId)) return;
      if (hasPushedEvent(currentUser.id, evId)) return;

      pushedNotifEventsRef.current.add(evId);
      void dispatchPwaNotification(
        {
          title: n.title,
          body: n.message,
          tag: evId,
          data:
            n.type === 'admin_report'
              ? { openAdmin: true }
              : n.orderId
                ? { tab: 'chats', orderId: n.orderId }
                : n.taskId
                  ? { tab: 'tasks', taskId: n.taskId }
                  : { openNotifications: true },
        },
        { uid: currentUser.id, eventId: evId }
      ).then((sent) => {
        if (!sent) return;
        const nowMs = Date.now();
        if (isFirebaseVerified && firebaseUser) {
          updateDoc(doc(db, 'notifications', n.id), {
            pushedAt: nowMs,
          }).catch(() => undefined);
        } else {
          setLocalNotifications((prev) =>
            prev.map((item) => (item.id === n.id ? { ...item, pushedAt: nowMs } : item))
          );
        }
      });
    });
  }, [
    rawNotifications,
    notificationsReady,
    isFirebaseVerified,
    firebaseUser,
    isOnboarded,
    currentUser.id,
  ]);

  const handleToggleLang = () => {
    setLang((prev) => (prev === 'zh' ? 'en' : 'zh'));
  };

  // Sync verified NCCU user profile to Firestore (`users` + `public_profiles`) with immutable identity locks
  const syncUserToFirestore = async (
    profile: UserProfile,
    options?: { markSetupComplete?: boolean }
  ) => {
    const fbUser = auth.currentUser;
    if (!fbUser || !isAllowedNccuEmail(fbUser.email)) return;

    const userPath = `users/${fbUser.uid}`;
    const userRef = doc(db, 'users', fbUser.uid);
    const nick = (profile.nickname || profile.name).slice(0, 64);
    const real = (profile.realName || nick).slice(0, 64);
    const bioSex: BiologicalSex =
      profile.biologicalSex === 'male' || profile.biologicalSex === 'female'
        ? profile.biologicalSex
        : 'female';

    try {
      const existingSnap = await getDoc(userRef);
      if (existingSnap.exists()) {
        const existingData = existingSnap.data();
        const immutableSex: BiologicalSex =
          existingData.biologicalSex === 'male' || existingData.biologicalSex === 'female'
            ? existingData.biologicalSex
            : bioSex;
        const existingRealName =
          typeof existingData.realName === 'string' && existingData.realName.trim()
            ? existingData.realName.trim()
            : '';
        const immutableRealName = existingRealName || real;
        const nextSetupDone = Boolean(
          existingData.isProfileSetup ||
            options?.markSetupComplete ||
            (Boolean(profile.majorGrade || profile.department) && Boolean(immutableSex))
        );

        await updateDoc(userRef, {
          nickname: nick,
          realName: immutableRealName,
          biologicalSex: immutableSex,
          isProfileSetup: nextSetupDone,
          department: (profile.department || '').slice(0, 64),
          year: (profile.year || '').slice(0, 32),
          majorGrade: (profile.majorGrade || '').slice(0, 64),
          doubleMajors: (profile.doubleMajors || []).slice(0, 10),
          minors: (profile.minors || []).slice(0, 10),
          programs: (profile.programs || []).slice(0, 10),
          dormLocation: (profile.dormLocation || '').slice(0, 64),
          bio: (profile.bio || '').slice(0, 300),
          ...(profile.avatar && profile.avatar.length <= 240000 ? { avatar: profile.avatar } : {}),
          gender: immutableSex,
          zone: profile.zone || 'downhill',
          canTutorSubjects: (profile.canTutorSubjects || []).slice(0, 30),
          subscribedTags: (profile.subscribedTags || []).slice(0, 30),
          boundPaymentGateways: (profile.boundPaymentGateways || ['cash_meetup']).slice(0, 20),
          bookmarkedTaskIds: (profile.bookmarkedTaskIds || []).slice(0, 200),
          blockedUsers: (profile.blockedUsers || []).slice(0, 200),
          moderationPenaltyPoints: profile.moderationPenaltyPoints ?? 0,
          autoCalendarSync: Boolean(profile.autoCalendarSync),
          updatedAt: serverTimestamp(),
        });
        setUserDocExists(true);
        await syncPublicProfileToFirestore(
          fbUser.uid,
          { ...profile, biologicalSex: immutableSex },
          profile.trustScore ?? 90,
          profile.helpCount ?? 0
        );
      } else {
        await setDoc(userRef, {
          uid: fbUser.uid,
          nccuEmail: fbUser.email,
          studentId: (profile.studentId || (fbUser.email || '').split('@')[0]).slice(0, 64),
          nickname: nick,
          realName: real,
          biologicalSex: bioSex,
          department: (profile.department || '').slice(0, 64),
          year: (profile.year || '').slice(0, 32),
          majorGrade: (profile.majorGrade || '').slice(0, 64),
          doubleMajors: (profile.doubleMajors || []).slice(0, 10),
          minors: (profile.minors || []).slice(0, 10),
          programs: (profile.programs || []).slice(0, 10),
          dormLocation: (profile.dormLocation || '').slice(0, 64),
          bio: (profile.bio || '').slice(0, 300),
          ...(profile.avatar && profile.avatar.length <= 240000 ? { avatar: profile.avatar } : {}),
          gender: bioSex,
          zone: profile.zone || 'downhill',
          canTutorSubjects: (profile.canTutorSubjects || []).slice(0, 30),
          subscribedTags: (profile.subscribedTags || []).slice(0, 30),
          boundPaymentGateways: (profile.boundPaymentGateways || ['cash_meetup']).slice(0, 20),
          bookmarkedTaskIds: (profile.bookmarkedTaskIds || []).slice(0, 200),
          blockedUsers: (profile.blockedUsers || []).slice(0, 200),
          trustScore: 90,
          helpCount: 0,
          completedTasks: 0,
          moderationPenaltyPoints: 0,
          isVerifiedStudent: true,
          isProfileSetup: true,
          seenTips: mergeSeenTips(DEFAULT_SEEN_TIPS, profile.seenTips),
          autoCalendarSync: Boolean(profile.autoCalendarSync),
          updatedAt: serverTimestamp(),
        });
        setUserDocExists(true);
        await syncPublicProfileToFirestore(
          fbUser.uid,
          { ...profile, biologicalSex: bioSex },
          profile.trustScore ?? 90,
          profile.helpCount ?? 0
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  };

  // Fan-out unread notifications when an 'open' task matches other users' subscribed keywords
  const notifySubscribedKeywordPeers = async (publishedPost: PostItem) => {
    if (publishedPost.status !== 'open') return;
    const extraCatText = `${getCategoryLabel(publishedPost.category, 'zh')} ${getCategoryLabel(
      publishedPost.category,
      'en'
    )}`;
    const effSex: SexRestriction =
      publishedPost.sexRestriction ?? (publishedPost.isFemaleDormOnly ? 'female' : 'none');

    const matchesSexAndBlocks = (peerUid: string, peerSex?: string): boolean => {
      if (!peerUid || peerUid === publishedPost.creatorId || peerUid === currentUser.id) {
        return false;
      }
      if (blockedPeerUids.has(peerUid)) return false;
      if (effSex === 'female' && peerSex !== 'female') return false;
      if (effSex === 'male' && peerSex !== 'male') return false;
      return true;
    };

    const remoteWrittenUids = new Set<string>();
    const hasValidPostId = /^[a-zA-Z0-9_\-]+$/.test(publishedPost.id);

    if (isFirebaseVerified && firebaseUser && hasValidPostId) {
      try {
        const snap = await getDocs(query(collection(db, 'public_profiles'), limit(50)));
        const tasks: Promise<unknown>[] = [];
        snap.docs.forEach((profDoc) => {
          const d = profDoc.data();
          const peerUid = String(d.uid || profDoc.id);
          const peerSex = typeof d.biologicalSex === 'string' ? d.biologicalSex : undefined;
          if (!matchesSexAndBlocks(peerUid, peerSex)) return;
          const peerTags = Array.isArray(d.subscribedTags) ? d.subscribedTags.map(String) : [];
          if (peerTags.length === 0) return;

          const matchedTag = findMatchingSubscribedTag(publishedPost, peerTags, extraCatText);
          if (!matchedTag) return;

          remoteWrittenUids.add(peerUid);
          const notifTitle = `你追蹤的關鍵字『${matchedTag}』有新任務：${publishedPost.title}`.slice(
            0,
            120
          );
          const notifMsg = `${publishedPost.locationName} · ${
            publishedPost.rewardAmount === 0 ? '免費互助' : `NT$ ${publishedPost.rewardAmount}`
          }`.slice(0, 1000);
          const eventId = `kw_${publishedPost.id}_${peerUid}`.slice(0, 128);

          tasks.push(
            addDoc(collection(db, 'notifications'), {
              recipientUid: peerUid,
              type: 'keyword_match',
              title: notifTitle,
              message: notifMsg,
              taskId: publishedPost.id,
              eventId,
              read: false,
              createdAt: serverTimestamp(),
            }).catch(() => undefined)
          );
        });
        if (tasks.length > 0) {
          await Promise.all(tasks);
        }
      } catch {
        // Silent best-effort fan-out; feed & local notifications still remain intact
      }
    }

    const localProfiles = readLocalProfileDirectory();
    const localKeywordNotifs: NotificationItem[] = [];
    const nowMs = Date.now();

    Object.values(localProfiles).forEach((peer) => {
      if (remoteWrittenUids.has(peer.uid)) return;
      if (isFirebaseVerified && firebaseUser && !peer.uid.startsWith('user_')) return;
      if (!matchesSexAndBlocks(peer.uid, peer.biologicalSex)) return;
      const peerTags = peer.subscribedTags || [];
      if (peerTags.length === 0) return;

      const matchedTag = findMatchingSubscribedTag(publishedPost, peerTags, extraCatText);
      if (!matchedTag) return;

      const eventId = `kw_${publishedPost.id}_${peer.uid}`.slice(0, 128);
      localKeywordNotifs.push({
        id: `notif_kw_${nowMs}_${peer.uid}`,
        eventId,
        recipientUid: peer.uid,
        type: 'keyword_match',
        categoryTab: 'received',
        subCategory: 'reviews_tasks',
        title: `你追蹤的關鍵字『${matchedTag}』有新任務：${publishedPost.title}`.slice(0, 120),
        message: `${publishedPost.locationName} · ${
          publishedPost.rewardAmount === 0 ? '免費互助' : `NT$ ${publishedPost.rewardAmount}`
        }`.slice(0, 1000),
        taskId: publishedPost.id,
        read: false,
        createdAtMs: nowMs,
      });
    });

    if (localKeywordNotifs.length > 0) {
      setLocalNotifications((prev) => {
        const existingEventIds = new Set(prev.map((n) => n.eventId || n.id));
        const fresh = localKeywordNotifs.filter((n) => !existingEventIds.has(n.eventId || n.id));
        return fresh.length > 0 ? [...fresh, ...prev] : prev;
      });
    }
  };

  // Publish new task (or save as draft)
  const handleCreatePost = async (newPostData: Partial<PostItem>): Promise<boolean> => {
    const targetStatus: PostStatus = newPostData.status === 'draft' ? 'draft' : 'open';
    if (targetStatus === 'open' && currentUser.trustScore < 60) {
      showToast(
        lang === 'zh'
          ? '信任指數低於 60 分，暫停發佈新任務功能。如需申訴請至客服中心。'
          : 'Trust Score below 60: creating new tasks is restricted.'
      );
      return false;
    }
    const rawMins =
      newPostData.remainingMinutes !== undefined ? newPostData.remainingMinutes : 120;
    const mins = Math.max(0, Math.min(10080, Math.round(Number(rawMins) || 120)));
    const expireAtMs =
      typeof newPostData.expireAtMs === 'number' && Number.isFinite(newPostData.expireAtMs)
        ? newPostData.expireAtMs
        : Date.now() + mins * 60000;
    const title = (newPostData.title?.trim() || '無標題任務').slice(0, 160);
    const description = (newPostData.description || '').trim().slice(0, 2000);
    const allowedCategories: PostCategory[] = [
      'leftovers',
      'emergency',
      'lost_found',
      'traffic',
      'marketplace',
      'rental',
      'tutor',
      'skill',
      'group_buy',
      'online_survey',
      'other',
    ];
    const rawCategory = (newPostData.category || 'marketplace') as PostCategory;
    const category: PostCategory = allowedCategories.includes(rawCategory) ? rawCategory : 'other';
    const isOnlineTask = category === 'online_survey' || Boolean(newPostData.isOnline);
    const location = isOnlineTask
      ? '線上進行'
      : (newPostData.locationName?.trim() || '總圖書館').slice(0, 100);
    const rawPrice = newPostData.rewardAmount !== undefined ? Number(newPostData.rewardAmount) : 0;
    const price = Math.max(0, Math.min(100000, Number.isFinite(rawPrice) ? rawPrice : 0));
    const paymentMethod = normalizeFirestorePaymentMethod(
      price === 0 ? 'free_aid' : newPostData.paymentMethod
    );
    const paymentDirection = normalizePaymentDirection(
      price,
      newPostData.paymentDirection,
      newPostData.payerRole
    );
    const qty = Math.max(1, Math.min(999, Math.round(newPostData.remainingQuota ?? 1)));
    const totalQty = Math.max(qty, Math.min(999, Math.round(newPostData.totalQuota ?? qty)));

    const sexRestriction: SexRestriction =
      newPostData.sexRestriction ??
      (newPostData.isFemaleDormOnly || isFemaleDormLocationName(location)
        ? 'female'
        : isMaleDormLocationName(location)
          ? 'male'
          : 'none');
    const isSexRestricted = sexRestriction === 'female' || sexRestriction === 'male';
    const isFemaleDormTask = sexRestriction === 'female';
    const isAnonymous = isSexRestricted ? false : Boolean(newPostData.isCreatorAnonymous);
    const effectiveMutualDirection = getEffectiveMutualDirection({
      category,
      paymentDirection,
      mutualDirection: newPostData.mutualDirection,
    });
    const resolvedCoordinates = isOnlineTask
      ? { lat: 24.9875, lng: 121.5761 }
      : pickValidMeetingCoordinates(newPostData.meetingCoordinates) ||
        pickValidMeetingCoordinates(newPostData.locationCoordinates) ||
        resolveLandmarkCoordinates(location);
    const validZones: CampusZone[] = ['downhill', 'uphill', 'dorms', 'off_campus'];
    const rawZone = newPostData.locationZone || currentZone;
    const locationZone: CampusZone = validZones.includes(rawZone) ? rawZone : 'downhill';
    const myNick = (currentUser.nickname?.trim() || currentUser.name?.trim() || '政大同學').slice(0, 64);
    const myReal = (currentUser.realName?.trim() || myNick).slice(0, 64);
    const cleanThreshold = newPostData.tutorThreshold?.trim().slice(0, 200);
    const cleanImageUrl =
      newPostData.imageUrl && newPostData.imageUrl.length <= 240000
        ? newPostData.imageUrl
        : undefined;
    const safeTags = (newPostData.tags || ['#政大互助'])
      .map((tag) => String(tag).trim())
      .filter(Boolean)
      .slice(0, 10);
    const safeTrustScore = Math.max(
      0,
      Math.min(100, Number.isFinite(currentUser.trustScore) ? currentUser.trustScore : 90)
    );

    if (isFirebaseVerified && firebaseUser) {
      const payload: Record<string, unknown> = {
        title,
        description,
        category,
        mutualDirection: effectiveMutualDirection,
        isOnline: isOnlineTask,
        location,
        locationZone,
        locationLat: Number.isFinite(resolvedCoordinates.lat) ? resolvedCoordinates.lat : 24.9875,
        locationLng: Number.isFinite(resolvedCoordinates.lng) ? resolvedCoordinates.lng : 121.5761,
        price,
        paymentMethod,
        paymentDirection,
        quantity: qty,
        remainingQuantity: qty,
        totalQuota: totalQty,
        isAnonymous,
        isFemaleDormOnly: isFemaleDormTask,
        sexRestriction,
        femaleOnlyRecommended: isFemaleDormTask || Boolean(newPostData.femaleOnlyRecommended),
        tags: safeTags.length > 0 ? safeTags : ['#政大互助'],
        creatorUid: firebaseUser.uid,
        creatorName: myNick,
        creatorEmail: firebaseUser.email || currentUser.nccuEmail,
        creatorTrustScore: safeTrustScore,
        status: targetStatus,
        timeOption: String(newPostData.timeOption || '2h').slice(0, 32),
        remainingMinutes: mins,
        expireAt: expireAtMs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (cleanImageUrl) {
        payload.imageUrl = cleanImageUrl;
      }
      if (cleanThreshold) {
        payload.tutorThreshold = cleanThreshold;
      }
      if (isSexRestricted || !isAnonymous) {
        payload.creatorRealName = myReal;
      }
      if (newPostData.titleEn?.trim()) payload.titleEn = newPostData.titleEn.trim().slice(0, 160);
      if (newPostData.descriptionEn?.trim()) payload.descriptionEn = newPostData.descriptionEn.trim().slice(0, 2000);
      if (price > 0 && newPostData.paymentNote?.trim()) {
        payload.paymentNote = newPostData.paymentNote.trim().slice(0, 200);
      }
      if (price > 0 && paymentDirection !== 'free') {
        payload.payerRole = paymentDirection === 'creator_pays' ? 'creator' : 'fulfiller';
      }

      try {
        const docRef = await addDoc(collection(db, 'tasks'), payload);
        const nowMs = Date.now();
        const optimisticPost: PostItem = {
          id: docRef.id,
          creatorId: firebaseUser.uid,
          creatorName: myNick,
          creatorRealName: isSexRestricted || !isAnonymous ? myReal : undefined,
          creatorGender: currentUser.gender,
          creatorTrustScore: safeTrustScore,
          isCreatorAnonymous: isAnonymous,
          creatorAnonAlias: isAnonymous ? '匿名同學' : undefined,
          isFemaleDormOnly: isFemaleDormTask,
          sexRestriction,
          category,
          isOnline: isOnlineTask,
          imageUrl: cleanImageUrl,
          mutualDirection: effectiveMutualDirection,
          subcategory: newPostData.subcategory,
          tutorThreshold: cleanThreshold || undefined,
          title,
          titleEn: newPostData.titleEn?.trim() || title,
          description,
          descriptionEn: newPostData.descriptionEn?.trim() || description,
          tags: safeTags.length > 0 ? safeTags : ['#政大互助'],
          rewardAmount: price,
          escrowDeposit: price,
          paymentMethod,
          paymentDirection,
          paymentNote: price > 0 ? newPostData.paymentNote?.trim() || undefined : undefined,
          payerRole:
            price > 0 && paymentDirection === 'creator_pays'
              ? 'creator'
              : price > 0 && paymentDirection === 'accepter_pays'
                ? 'fulfiller'
                : undefined,
          totalQuota: totalQty,
          remainingQuota: qty,
          timeOption: (newPostData.timeOption || '2h') as TimeOption,
          remainingMinutes: mins,
          timeRemainingText: formatRemainingMinutes(mins, lang),
          status: targetStatus,
          locationName: location,
          locationNameEn: localizeLocationName(location, 'en', newPostData.locationNameEn),
          locationCoordinates: resolvedCoordinates,
          meetingCoordinates: resolvedCoordinates,
          locationZone,
          femaleOnlyRecommended: isFemaleDormTask || Boolean(newPostData.femaleOnlyRecommended),
          minTrustScoreRequired: 60,
          createdAt: lang === 'zh' ? '剛剛' : 'Just now',
          expiresAt: formatRemainingMinutes(mins, lang),
          createdAtMs: nowMs,
          expireAtMs,
        };
        setFirestorePosts((prev) => [
          optimisticPost,
          ...prev.filter((p) => p.id !== optimisticPost.id),
        ]);
        if (targetStatus === 'draft') {
          setLocalDrafts((prev) => [
            optimisticPost,
            ...prev.filter((d) => d.id !== optimisticPost.id),
          ]);
        } else if (targetStatus === 'open') {
          void notifySubscribedKeywordPeers(optimisticPost);
        }
        showToast(
          targetStatus === 'draft'
            ? lang === 'zh'
              ? `「${title.slice(0, 16)}」已儲存至草稿箱！`
              : 'Task saved to drafts!'
            : lang === 'zh'
              ? `「${title.slice(0, 16)}」已發布至大廳！`
              : 'Task published to the campus feed!'
        );
        if (targetStatus === 'open') {
          triggerHaptic('success');
        }
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'tasks');
      }
    }

    // Dev demo fallback
    const newId = `post_${Date.now()}`;
    const newPost: PostItem = {
      id: newId,
      creatorId: currentUser.id,
      creatorName: myNick,
      creatorRealName: isSexRestricted || !isAnonymous ? myReal : undefined,
      creatorGender: currentUser.gender,
      creatorTrustScore: currentUser.trustScore,
      isCreatorAnonymous: isAnonymous,
      creatorAnonAlias: isAnonymous ? '匿名同學' : undefined,
      isFemaleDormOnly: isFemaleDormTask,
      sexRestriction,
      category,
      isOnline: isOnlineTask,
      imageUrl: cleanImageUrl,
      mutualDirection: effectiveMutualDirection,
      subcategory: newPostData.subcategory,
      tutorThreshold: cleanThreshold || undefined,
      title,
      titleEn: newPostData.titleEn || title,
      description,
      descriptionEn: newPostData.descriptionEn || description,
      tags: newPostData.tags || ['#政大互助'],
      rewardAmount: price,
      escrowDeposit: price,
      paymentMethod,
      paymentDirection,
      paymentNote: newPostData.paymentNote,
      payerRole:
        paymentDirection === 'creator_pays'
          ? 'creator'
          : paymentDirection === 'accepter_pays'
            ? 'fulfiller'
            : undefined,
      totalQuota: totalQty,
      remainingQuota: qty,
      timeOption: newPostData.timeOption || '2h',
      remainingMinutes: mins,
      timeRemainingText: formatRemainingMinutes(mins, lang),
      status: targetStatus,
      locationName: location,
      locationNameEn: localizeLocationName(location, 'en', newPostData.locationNameEn),
      locationCoordinates: resolvedCoordinates,
      meetingCoordinates: resolvedCoordinates,
      locationZone: newPostData.locationZone || currentZone,
      femaleOnlyRecommended: isFemaleDormTask || Boolean(newPostData.femaleOnlyRecommended),
      minTrustScoreRequired: 60,
      createdAt: '剛剛',
      expiresAt: formatRemainingMinutes(mins, lang),
      createdAtMs: Date.now(),
      expireAtMs,
    };
    setLocalPosts((prev) => [newPost, ...prev]);
    if (targetStatus === 'draft') {
      setLocalDrafts((prev) => [newPost, ...prev.filter((d) => d.id !== newPost.id)]);
    } else if (targetStatus === 'open') {
      void notifySubscribedKeywordPeers(newPost);
    }
    showToast(
      targetStatus === 'draft'
        ? lang === 'zh'
          ? `「${newPost.title.slice(0, 16)}」已儲存至草稿箱！`
          : 'Saved to drafts!'
        : lang === 'zh'
          ? `「${newPost.title.slice(0, 16)}」發布成功！`
          : 'Task published to campus feed!'
    );
    if (targetStatus === 'open') {
      triggerHaptic('success');
    }
    return true;
  };

  // Helper: check if a task has active (non-cancelled, non-completed, non-terminated) orders
  const hasActiveOrdersForPost = (postId: string): boolean => {
    return orders.some(
      (o) =>
        o.taskId === postId &&
        o.status !== 'cancelled' &&
        o.status !== 'completed' &&
        o.status !== 'terminated_violation'
    );
  };

  const upsertLocalPost = (postId: string, updater: (p: PostItem) => PostItem) => {
    setLocalPosts((prev) => {
      const idx = prev.findIndex((p) => p.id === postId);
      if (idx >= 0) {
        return prev.map((p) => (p.id === postId ? updater(p) : p));
      }
      const base =
        INITIAL_POSTS.find((p) => p.id === postId) ||
        firestorePosts.find((p) => p.id === postId);
      if (!base) return prev;
      return [updater(base), ...prev];
    });
  };

  const isFirestoreOrder = (order: OrderItem): boolean =>
    isFirebaseVerified && Boolean(firebaseUser) && !order.id.startsWith('order_');

  // Edit existing task
  const handleUpdatePost = async (postId: string, updates: Partial<PostItem>): Promise<boolean> => {
    const existingPost = posts.find((p) => p.id === postId);
    if (!existingPost) return false;
    const hasActive = hasActiveOrdersForPost(postId);
    const useRemoteTask = isFirebaseVerified && Boolean(firebaseUser) && firestoreTaskIdSet.has(postId);

    if (hasActive) {
      const cleanDesc = (updates.description || existingPost.description).trim().slice(0, 2000);
      const canEditQuota =
        existingPost.category !== 'emergency' && existingPost.category !== 'lost_found';
      const hasQuotaUpdate = canEditQuota && updates.remainingQuota !== undefined;
      const nextRemaining = hasQuotaUpdate
        ? Math.max(0, Math.min(999, Math.round(updates.remainingQuota!)))
        : existingPost.remainingQuota ?? 1;
      const nextTotal = hasQuotaUpdate
        ? Math.max(existingPost.totalQuota ?? 1, updates.totalQuota ?? 1, nextRemaining)
        : existingPost.totalQuota ?? 1;
      const isNotExpired = !existingPost.expireAtMs || existingPost.expireAtMs > Date.now();
      const nextStatus: PostStatus = hasQuotaUpdate
        ? nextRemaining === 0
          ? 'closed'
          : existingPost.status === 'closed' && isNotExpired
            ? 'open'
            : existingPost.status
        : existingPost.status;

      if (useRemoteTask) {
        try {
          const lockPatch: Record<string, unknown> = {
            description: cleanDesc,
            updatedAt: serverTimestamp(),
          };
          if (hasQuotaUpdate) {
            lockPatch.quantity = nextRemaining;
            lockPatch.remainingQuantity = nextRemaining;
            lockPatch.totalQuota = nextTotal;
            lockPatch.status = nextStatus;
          }
          await updateDoc(doc(db, 'tasks', postId), lockPatch);
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `tasks/${postId}`);
          return false;
        }
      } else {
        upsertLocalPost(postId, (p) => ({
          ...p,
          description: cleanDesc,
          ...(hasQuotaUpdate
            ? {
                remainingQuota: nextRemaining,
                totalQuota: nextTotal,
                status: nextStatus,
              }
            : {}),
        }));
      }
      showToast(
        lang === 'zh' ? '已更新補充說明與名額設定！' : 'Updated description and quota!'
      );
      return true;
    }

    const title = (updates.title || existingPost.title).trim().slice(0, 160);
    const description = (updates.description || existingPost.description).trim().slice(0, 2000);
    const location = (updates.locationName || existingPost.locationName).trim().slice(0, 100);
    const price =
      updates.rewardAmount !== undefined ? Number(updates.rewardAmount) : existingPost.rewardAmount;
    const paymentMethod = normalizeFirestorePaymentMethod(
      price === 0 ? 'free_aid' : updates.paymentMethod || existingPost.paymentMethod
    );
    const paymentDirection = normalizePaymentDirection(
      price,
      updates.paymentDirection || existingPost.paymentDirection,
      updates.payerRole || existingPost.payerRole
    );
    const nextCategory: PostCategory = updates.category || existingPost.category;
    const isOnlineTask =
      nextCategory === 'online_survey' ||
      (updates.isOnline !== undefined ? Boolean(updates.isOnline) : Boolean(existingPost.isOnline));
    const effectiveLocation = isOnlineTask ? '線上進行' : location;
    const effectiveMutualDirection = getEffectiveMutualDirection({
      category: nextCategory,
      paymentDirection,
      mutualDirection: updates.mutualDirection ?? existingPost.mutualDirection,
    });
    const sexRestriction: SexRestriction =
      updates.sexRestriction !== undefined
        ? updates.sexRestriction
        : existingPost.sexRestriction !== undefined
          ? existingPost.sexRestriction
          : isFemaleDormLocationName(effectiveLocation)
            ? 'female'
            : isMaleDormLocationName(effectiveLocation)
              ? 'male'
              : 'none';
    const isSexRestricted = sexRestriction === 'female' || sexRestriction === 'male';
    const isFemaleDormTask = sexRestriction === 'female';
    const isAnonymous = isSexRestricted
      ? false
      : Boolean(updates.isCreatorAnonymous ?? existingPost.isCreatorAnonymous);
    const rawMins =
      updates.remainingMinutes !== undefined
        ? updates.remainingMinutes
        : existingPost.remainingMinutes ?? 120;
    const mins = Math.max(0, Math.min(10080, Math.round(rawMins)));
    const expireAtMs = updates.expireAtMs ?? existingPost.expireAtMs ?? Date.now() + mins * 60000;
    const nextRemaining =
      updates.remainingQuota !== undefined
        ? Math.max(0, Math.min(999, Math.round(updates.remainingQuota)))
        : existingPost.remainingQuota ?? 1;
    const nextTotal = Math.max(
      existingPost.totalQuota ?? 1,
      updates.totalQuota ?? 1,
      nextRemaining
    );
    const nextStatus: PostStatus =
      existingPost.status === 'completed' || existingPost.status === 'cancelled'
        ? existingPost.status
        : updates.status === 'draft'
          ? 'draft'
          : updates.status === 'open'
            ? nextRemaining === 0
              ? 'closed'
              : 'open'
            : existingPost.status === 'draft'
              ? 'draft'
              : nextRemaining === 0
                ? 'closed'
                : expireAtMs > Date.now()
                  ? 'open'
                  : existingPost.status;
    const resolvedCoords = isOnlineTask
      ? { lat: 24.9875, lng: 121.5761 }
      : pickValidMeetingCoordinates(updates.meetingCoordinates) ||
        pickValidMeetingCoordinates(updates.locationCoordinates) ||
        resolveLandmarkCoordinates(
          effectiveLocation,
          effectiveLocation === existingPost.locationName
            ? existingPost.meetingCoordinates ?? existingPost.locationCoordinates
            : undefined
        );
    const myNick = (currentUser.nickname || currentUser.name).slice(0, 64);
    const myReal = (currentUser.realName || myNick).slice(0, 64);
    const hasImageUpdate = 'imageUrl' in updates;
    const cleanUpdatedImage =
      updates.imageUrl && updates.imageUrl.length <= 240000 ? updates.imageUrl : undefined;

    const validZones: CampusZone[] = ['downhill', 'uphill', 'dorms', 'off_campus'];
    const rawZone = updates.locationZone || existingPost.locationZone;
    const locationZone: CampusZone = validZones.includes(rawZone) ? rawZone : 'downhill';

    // Promote local-only draft directly into Firestore when published by a verified Firebase user
    if (
      !useRemoteTask &&
      isFirebaseVerified &&
      firebaseUser &&
      existingPost.status === 'draft' &&
      updates.status === 'open'
    ) {
      const published = await handleCreatePost({
        ...existingPost,
        ...updates,
        status: 'open',
      });
      if (published) {
        setLocalPosts((prev) => prev.filter((p) => p.id !== postId));
        setLocalDrafts((prev) => prev.filter((p) => p.id !== postId));
        setDeletedPostIds((prev) => (prev.includes(postId) ? prev : [...prev, postId]));
      }
      return published;
    }

    if (useRemoteTask) {
      const safePatchTags = (updates.tags || existingPost.tags || ['#政大互助'])
        .map((tag) => String(tag).trim())
        .filter(Boolean)
        .slice(0, 10);
      const patch: Record<string, unknown> = {
        title: title || '無標題任務',
        description,
        category: nextCategory,
        isOnline: isOnlineTask,
        mutualDirection: effectiveMutualDirection,
        location: effectiveLocation || '政大校園',
        locationZone,
        locationLat: Number.isFinite(resolvedCoords.lat) ? resolvedCoords.lat : 24.9875,
        locationLng: Number.isFinite(resolvedCoords.lng) ? resolvedCoords.lng : 121.5761,
        price: Math.max(0, Math.min(100000, Number.isFinite(price) ? price : 0)),
        paymentMethod,
        paymentDirection,
        quantity: nextRemaining,
        remainingQuantity: nextRemaining,
        totalQuota: nextTotal,
        isFemaleDormOnly: isFemaleDormTask,
        sexRestriction,
        femaleOnlyRecommended: isFemaleDormTask || Boolean(updates.femaleOnlyRecommended),
        isAnonymous,
        tags: safePatchTags.length > 0 ? safePatchTags : ['#政大互助'],
        status: nextStatus,
        timeOption: String(updates.timeOption || existingPost.timeOption || '2h').slice(0, 32),
        remainingMinutes: mins,
        expireAt: expireAtMs,
        updatedAt: serverTimestamp(),
      };
      if (hasImageUpdate) {
        patch.imageUrl = cleanUpdatedImage ? cleanUpdatedImage : deleteField();
      }
      if (updates.tutorThreshold !== undefined && updates.tutorThreshold.trim()) {
        patch.tutorThreshold = updates.tutorThreshold.trim().slice(0, 200);
      }
      if (isSexRestricted || !isAnonymous) {
        patch.creatorRealName = myReal;
      }
      if (price > 0 && updates.paymentNote?.trim()) {
        patch.paymentNote = updates.paymentNote.trim().slice(0, 200);
      }
      if (price > 0 && paymentDirection !== 'free') {
        patch.payerRole = paymentDirection === 'creator_pays' ? 'creator' : 'fulfiller';
      }

      try {
        await updateDoc(doc(db, 'tasks', postId), patch);
        setFirestorePosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? {
                  ...p,
                  ...updates,
                  category: nextCategory,
                  isOnline: isOnlineTask,
                  imageUrl: hasImageUpdate ? cleanUpdatedImage : p.imageUrl,
                  title: title || p.title,
                  description,
                  mutualDirection: effectiveMutualDirection,
                  locationName: effectiveLocation || p.locationName,
                  locationNameEn: localizeLocationName(effectiveLocation || p.locationName, 'en'),
                  locationCoordinates: resolvedCoords,
                  meetingCoordinates: resolvedCoords,
                  locationZone,
                  rewardAmount: price,
                  escrowDeposit: price,
                  paymentMethod,
                  paymentDirection,
                  remainingQuota: nextRemaining,
                  totalQuota: nextTotal,
                  isFemaleDormOnly: isFemaleDormTask,
                  sexRestriction,
                  isCreatorAnonymous: isAnonymous,
                  creatorRealName: isSexRestricted || !isAnonymous ? myReal : p.creatorRealName,
                  status: nextStatus,
                  remainingMinutes: mins,
                  expireAtMs,
                  timeRemainingText: formatRemainingMinutes(mins, lang),
                  expiresAt: formatRemainingMinutes(mins, lang),
                }
              : p
          )
        );
        if (nextStatus === 'draft') {
          const updatedRemoteDraft = firestorePosts.find((p) => p.id === postId) || {
            ...existingPost,
            ...updates,
            title: title || existingPost.title,
            description,
            status: 'draft' as const,
          };
          setLocalDrafts((prev) => [
            updatedRemoteDraft,
            ...prev.filter((d) => d.id !== postId),
          ]);
        } else if (existingPost.status === 'draft' && nextStatus === 'open') {
          setLocalDrafts((prev) => prev.filter((d) => d.id !== postId));
          void notifySubscribedKeywordPeers({
            ...existingPost,
            ...updates,
            category: nextCategory,
            isOnline: isOnlineTask,
            title: title || existingPost.title,
            description,
            locationName: effectiveLocation || existingPost.locationName,
            locationCoordinates: resolvedCoords,
            meetingCoordinates: resolvedCoords,
            locationZone,
            rewardAmount: price,
            sexRestriction,
            isFemaleDormOnly: isFemaleDormTask,
            status: 'open',
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `tasks/${postId}`);
        return false;
      }
    } else {
      const updatedLocalPost: PostItem = {
        ...existingPost,
        ...updates,
        category: nextCategory,
        isOnline: isOnlineTask,
        imageUrl: hasImageUpdate ? cleanUpdatedImage : existingPost.imageUrl,
        title,
        description,
        mutualDirection: effectiveMutualDirection,
        locationName: effectiveLocation,
        locationNameEn: localizeLocationName(effectiveLocation, 'en'),
        locationCoordinates: resolvedCoords,
        meetingCoordinates: resolvedCoords,
        rewardAmount: price,
        escrowDeposit: price,
        paymentMethod,
        paymentDirection,
        remainingQuota: nextRemaining,
        totalQuota: nextTotal,
        isFemaleDormOnly: isFemaleDormTask,
        sexRestriction,
        isCreatorAnonymous: isAnonymous,
        creatorRealName: isSexRestricted || !isAnonymous ? myReal : existingPost.creatorRealName,
        status: nextStatus,
        remainingMinutes: mins,
        expireAtMs,
        timeRemainingText: formatRemainingMinutes(mins, lang),
        expiresAt: formatRemainingMinutes(mins, lang),
      };
      upsertLocalPost(postId, () => updatedLocalPost);
      if (nextStatus === 'draft') {
        setLocalDrafts((prev) => [
          updatedLocalPost,
          ...prev.filter((d) => d.id !== postId),
        ]);
      } else if (existingPost.status === 'draft' && nextStatus === 'open') {
        setLocalDrafts((prev) => prev.filter((d) => d.id !== postId));
        void notifySubscribedKeywordPeers(updatedLocalPost);
      }
    }

    showToast(
      nextStatus === 'draft'
        ? lang === 'zh'
          ? '草稿內容已更新並儲存！'
          : 'Draft updated and saved!'
        : updates.status === 'open' && existingPost.status === 'draft'
          ? lang === 'zh'
            ? `「${title.slice(0, 16)}」已發佈至大廳！`
            : 'Draft published to the campus feed!'
          : lang === 'zh'
            ? '任務內容已更新！'
            : 'Task updated!'
    );
    return true;
  };

  // Publish an existing draft task after AI safety moderation
  const handlePublishDraft = async (post: PostItem) => {
    if (currentUser.trustScore < 60) {
      showToast(
        lang === 'zh'
          ? '信任指數低於 60 分，暫停發佈新任務功能。如需申訴請至客服中心。'
          : 'Trust Score below 60: publishing tasks is restricted.'
      );
      return;
    }
    const modRes = await moderateTaskContent({
      title: post.title,
      category: post.category,
      tutorThreshold: post.tutorThreshold,
      description: post.description,
      paymentNote: post.paymentNote,
      imageUrl: post.imageUrl,
      location: post.locationName,
      sexRestriction: post.sexRestriction || 'none',
      userBiologicalSex: currentUser.biologicalSex,
    });
    if (modRes.flagged) {
      await handleRecordAiModerationPenalty(
        (lang === 'zh' ? modRes.reasonZh : modRes.reasonEn) ||
          modRes.reasonZh ||
          (lang === 'zh' ? '任務內容或圖片違反安全規範' : 'Safety violation detected'),
        lang === 'zh' ? '草稿任務發佈審核' : 'Draft Publish Moderation'
      );
      return;
    }
    const mins = Math.max(30, Math.min(10080, post.remainingMinutes || 120));
    await handleUpdatePost(post.id, {
      status: 'open',
      remainingMinutes: mins,
      expireAtMs: Date.now() + mins * 60000,
    });
  };

  // Delete existing task (triggered from in-app confirmation modal)
  const handleRequestDeletePost = (post: PostItem) => {
    if (hasActiveOrdersForPost(post.id)) {
      showToast(
        lang === 'zh'
          ? '已有進行中或待審核的訂單，請先於聊天室處理完畢，不可直接刪除任務。'
          : 'Cannot delete a task while active orders exist.'
      );
      return;
    }
    setPendingDeletePost(post);
  };

  const handleConfirmDeletePost = async () => {
    if (!pendingDeletePost) return;
    const target = pendingDeletePost;
    setPendingDeletePost(null);

    if (hasActiveOrdersForPost(target.id)) {
      showToast(
        lang === 'zh'
          ? '已有進行中或待審核的訂單，不可刪除任務。'
          : 'Cannot delete a task while active orders exist.'
      );
      return;
    }

    if (isFirebaseVerified && firebaseUser && firestoreTaskIdSet.has(target.id)) {
      try {
        await deleteDoc(doc(db, 'tasks', target.id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `tasks/${target.id}`);
        return;
      }
    }

    setLocalPosts((prev) => prev.filter((p) => p.id !== target.id));
    setLocalDrafts((prev) => prev.filter((p) => p.id !== target.id));
    setDeletedPostIds((prev) => (prev.includes(target.id) ? prev : [...prev, target.id]));

    if (selectedDetailPostId === target.id) {
      setSelectedDetailPostId(null);
    }
    showToast(lang === 'zh' ? '已刪除任務！' : 'Task deleted!');
  };

  // Delete single draft directly from Drafts Box inside PostCreateModal
  const handleDeleteDraft = async (draftId: string) => {
    if (isFirebaseVerified && firebaseUser && firestoreTaskIdSet.has(draftId)) {
      try {
        await deleteDoc(doc(db, 'tasks', draftId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `tasks/${draftId}`);
        return;
      }
    }
    setLocalPosts((prev) => prev.filter((p) => p.id !== draftId));
    setLocalDrafts((prev) => prev.filter((p) => p.id !== draftId));
    setDeletedPostIds((prev) => (prev.includes(draftId) ? prev : [...prev, draftId]));
    if (editingPost?.id === draftId) {
      setEditingPost(null);
    }
    showToast(lang === 'zh' ? '已刪除草稿' : 'Draft deleted');
  };

  // Claim / Apply for Post: sets initial order status to `pending_approval`
  const handleApplyAcceptPost = async (
    postId: string
  ): Promise<{ success: boolean; message: string; order?: OrderItem }> => {
    const post = posts.find((p) => p.id === postId);
    if (!post) {
      return { success: false, message: lang === 'zh' ? '找不到此任務。' : 'Task not found.' };
    }

    if (post.creatorId === currentUser.id) {
      return {
        success: false,
        message: lang === 'zh' ? '不能接自己發布的任務。' : 'Cannot claim your own task.',
      };
    }

    if (blockedPeerUids.has(post.creatorId)) {
      return {
        success: false,
        message:
          lang === 'zh'
            ? '雙方已處於封鎖狀態，無法申請接單。'
            : 'Cannot apply because a user block exists.',
      };
    }

    if (currentUser.trustScore < 60) {
      return {
        success: false,
        message:
          lang === 'zh'
            ? '信任指數低於 60 分，暫停接單功能。請完成既有任務或透過客服申訴。'
            : 'Trust Score below 60: claiming new tasks is restricted.',
      };
    }

    const effSex: SexRestriction =
      post.sexRestriction ??
      (post.isFemaleDormOnly || isFemaleDormLocationName(post.locationName)
        ? 'female'
        : isMaleDormLocationName(post.locationName)
          ? 'male'
          : 'none');
    const isSexRestricted = effSex === 'female' || effSex === 'male';
    const isFemaleDormTask = effSex === 'female';

    if (effSex === 'female' && currentUser.biologicalSex !== 'female') {
      return {
        success: false,
        message:
          lang === 'zh'
            ? '此為女宿／生理女性專屬實名任務，僅限生理女性帳號接單。'
            : 'Restricted task: only biological female accounts can apply.',
      };
    }
    if (effSex === 'male' && currentUser.biologicalSex !== 'male') {
      return {
        success: false,
        message:
          lang === 'zh'
            ? '此為男宿／生理男性專屬實名任務，僅限生理男性帳號接單。'
            : 'Restricted task: only biological male accounts can apply.',
      };
    }

    // Reuse existing non-cancelled order if this exact student already claimed it
    const existingOrder = orders.find(
      (o) =>
        o.taskId === postId &&
        o.accepterUid === currentUser.id &&
        o.status !== 'cancelled'
    );
    if (existingOrder) {
      return {
        success: true,
        message: lang === 'zh' ? '已為您開啟專屬 1-on-1 聊天室！' : 'Opened existing order chat!',
        order: existingOrder,
      };
    }

    const currentRemaining = post.remainingQuota ?? 1;
    if (currentRemaining <= 0 || post.status !== 'open') {
      return {
        success: false,
        message: lang === 'zh' ? '此項目名額已額滿或結束！' : 'Sold out or closed!',
      };
    }

    const myNick = (currentUser.nickname || currentUser.name).slice(0, 64);
    const myReal = (currentUser.realName || myNick).slice(0, 64);
    const paymentMethod = normalizeFirestorePaymentMethod(
      post.rewardAmount === 0 ? 'free_aid' : post.paymentMethod
    );
    const paymentDirection = normalizePaymentDirection(
      post.rewardAmount,
      post.paymentDirection,
      post.payerRole
    );

    if (isFirebaseVerified && firebaseUser && firestoreTaskIdSet.has(post.id)) {
      try {
        // #22 Pending Approval Quota Rule: verify task is open & has remaining spots WITHOUT deducting yet
        const taskSnap = await getDoc(doc(db, 'tasks', post.id));
        if (taskSnap.exists()) {
          const td = taskSnap.data();
          if (td.status !== 'open') {
            throw new Error('TASK_NOT_OPEN');
          }
          const liveRemaining =
            typeof td.remainingQuantity === 'number'
              ? td.remainingQuantity
              : typeof td.quantity === 'number'
                ? td.quantity
                : 1;
          if (liveRemaining <= 0) {
            throw new Error('SOLD_OUT');
          }

          const isNonAnonTask = !post.isCreatorAnonymous;
          const initialRevealed = isSexRestricted || isNonAnonTask;
          const initialNoticeText = isSexRestricted
            ? '［接單通知］我已實名申請接單，請雙方確認資料後點擊確認接單！'
            : isNonAnonTask
              ? '［接單通知］我已申請接單，請發布者點擊我的個人檔案與評價審核確認！'
              : '［接單通知］我已申請接單，請先於聊天室解除匿名並檢視資料後確認接單！';

          const initialNoticeAtMs = Date.now();

          // Create independent child Order in `pending_approval`
          const orderPayload: Record<string, unknown> = {
            taskId: post.id,
            taskCategory: post.category,
            taskTitle: post.title.slice(0, 160),
            taskLocation: post.locationName.slice(0, 100),
            taskPrice: post.rewardAmount,
            paymentMethod,
            paymentDirection,
            isFemaleDormOnly: isFemaleDormTask,
            sexRestriction: effSex,
            creatorUid: post.creatorId,
            creatorName: post.creatorName.slice(0, 64),
            creatorAnonymous: !initialRevealed,
            accepterUid: firebaseUser.uid,
            accepterName: myNick,
            accepterAnonymous: !initialRevealed,
            status: 'pending_approval',
            creatorPaidConfirmed: false,
            accepterPaidConfirmed: false,
            creatorDoneConfirmed: false,
            accepterDoneConfirmed: false,
            revealCreator: initialRevealed,
            revealAccepter: initialRevealed,
            lastMessageText: initialNoticeText.slice(0, 200),
            lastMessageSenderUid: firebaseUser.uid,
            lastMessageAtMs: initialNoticeAtMs,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };

          if (initialRevealed) {
            orderPayload.creatorRealName = (post.creatorRealName || post.creatorName).slice(0, 64);
            orderPayload.accepterRealName = myReal;
          }
          if (post.titleEn) orderPayload.taskTitleEn = post.titleEn.slice(0, 160);
          if (post.locationNameEn) orderPayload.taskLocationEn = post.locationNameEn.slice(0, 100);
          if (post.paymentNote) orderPayload.paymentNote = post.paymentNote.slice(0, 200);
          if (paymentDirection !== 'free') {
            orderPayload.payerRole = paymentDirection === 'creator_pays' ? 'creator' : 'fulfiller';
          }
          if (post.expireAtMs) orderPayload.taskExpireAt = post.expireAtMs;

          const orderRef = await addDoc(collection(db, 'orders'), orderPayload);

          // Initial claim message
          await addDoc(collection(db, 'orders', orderRef.id, 'messages'), {
            text: initialNoticeText,
            senderUid: firebaseUser.uid,
            senderName: myNick,
            createdAt: serverTimestamp(),
          });

          const createdOrder: OrderItem = {
            id: orderRef.id,
            taskId: post.id,
            taskCategory: post.category,
            taskTitle: post.title,
            taskTitleEn: post.titleEn,
            taskLocation: post.locationName,
            taskLocationEn: post.locationNameEn,
            taskPrice: post.rewardAmount,
            paymentMethod,
            paymentDirection,
            paymentNote: post.paymentNote,
            payerRole:
              paymentDirection === 'creator_pays'
                ? 'creator'
                : paymentDirection === 'accepter_pays'
                  ? 'fulfiller'
                  : undefined,
            taskExpireAt: post.expireAtMs,
            isFemaleDormOnly: isFemaleDormTask,
            sexRestriction: effSex,
            creatorUid: post.creatorId,
            creatorName: post.creatorName,
            creatorRealName: initialRevealed ? post.creatorRealName || post.creatorName : undefined,
            creatorAnonymous: !initialRevealed,
            accepterUid: firebaseUser.uid,
            accepterName: myNick,
            accepterRealName: initialRevealed ? myReal : undefined,
            accepterAnonymous: !initialRevealed,
            status: 'pending_approval',
            creatorPaidConfirmed: false,
            accepterPaidConfirmed: false,
            creatorDoneConfirmed: false,
            accepterDoneConfirmed: false,
            revealCreator: initialRevealed,
            revealAccepter: initialRevealed,
            lastMessageText: initialNoticeText.slice(0, 200),
            lastMessageSenderUid: firebaseUser.uid,
            lastMessageAtMs: initialNoticeAtMs,
            createdAtMs: initialNoticeAtMs,
            updatedAtMs: initialNoticeAtMs,
          };

          return {
            success: true,
            message:
              lang === 'zh'
                ? '已送出接單申請並建立 1-on-1 聊天室！'
                : 'Application sent & 1-on-1 chat opened!',
            order: createdOrder,
          };
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : '';
        if (msg === 'SOLD_OUT' || msg === 'TASK_NOT_OPEN') {
          return {
            success: false,
            message: lang === 'zh' ? '手慢了一步，此項目名額已領完！' : 'All spots claimed!',
          };
        }
        handleFirestoreError(error, OperationType.CREATE, 'orders');
        return {
          success: false,
          message: lang === 'zh' ? '建立訂單失敗，請稍後再試。' : 'Failed to create order.',
        };
      }
    }

    // Dev demo fallback (#22: do NOT deduct quota until creator approves)
    const isNonAnonTask = !post.isCreatorAnonymous;
    const initialRevealed = isSexRestricted || isNonAnonTask;
    const initialNoticeText = isSexRestricted
      ? '［接單通知］我已實名申請接單，請雙方確認資料後點擊確認接單！'
      : isNonAnonTask
        ? '［接單通知］我已申請接單，請發布者點擊我的個人檔案與評價審核確認！'
        : '［接單通知］我已申請接單，請先於聊天室解除匿名並檢視資料後確認接單！';

    const demoOrderId = `order_${Date.now()}`;
    const demoNowMs = Date.now();
    const demoOrder: OrderItem = {
      id: demoOrderId,
      taskId: post.id,
      taskCategory: post.category,
      taskTitle: post.title,
      taskTitleEn: post.titleEn,
      taskLocation: post.locationName,
      taskLocationEn: post.locationNameEn,
      taskPrice: post.rewardAmount,
      paymentMethod,
      paymentDirection,
      paymentNote: post.paymentNote,
      payerRole:
        paymentDirection === 'creator_pays'
          ? 'creator'
          : paymentDirection === 'accepter_pays'
            ? 'fulfiller'
            : undefined,
      taskExpireAt: post.expireAtMs,
      isFemaleDormOnly: isFemaleDormTask,
      sexRestriction: effSex,
      creatorUid: post.creatorId,
      creatorName: post.creatorName,
      creatorRealName: initialRevealed ? post.creatorRealName || post.creatorName : undefined,
      creatorAnonymous: !initialRevealed,
      accepterUid: currentUser.id,
      accepterName: myNick,
      accepterRealName: initialRevealed ? myReal : undefined,
      accepterAnonymous: !initialRevealed,
      status: 'pending_approval',
      creatorPaidConfirmed: false,
      accepterPaidConfirmed: false,
      creatorDoneConfirmed: false,
      accepterDoneConfirmed: false,
      revealCreator: initialRevealed,
      revealAccepter: initialRevealed,
      lastMessageText: initialNoticeText.slice(0, 200),
      lastMessageSenderUid: currentUser.id,
      lastMessageAtMs: demoNowMs,
      createdAtMs: demoNowMs,
      updatedAtMs: demoNowMs,
    };
    setLocalOrders((prev) => [demoOrder, ...prev]);
    setLocalOrderMessagesMap((prev) => ({
      ...prev,
      [demoOrderId]: [
        {
          id: `msg_${demoNowMs}`,
          text: initialNoticeText,
          senderUid: currentUser.id,
          senderName: myNick,
          createdAtMs: demoNowMs,
          timestampText: new Date(demoNowMs).toLocaleTimeString('zh-TW', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ],
    }));

    return {
      success: true,
      message:
        lang === 'zh'
          ? '已送出接單申請並建立專屬 1-on-1 聊天室！'
          : 'Application sent & 1-on-1 chat opened!',
      order: demoOrder,
    };
  };

  // Creator declines applicant -> cancel order; only restore +1 spot if order was previously approved (in_progress)
  const handleDeclineOrder = async (order: OrderItem) => {
    if (order.creatorUid !== currentUser.id) return;
    const declineText = '［系統通知］發布者已婉拒此申請，任務仍維持開放狀態。';
    const wasApprovedSpotDeducted = order.status === 'in_progress';
    const nowMs = Date.now();

    if (isFirestoreOrder(order) && firebaseUser) {
      try {
        await addDoc(collection(db, 'orders', order.id, 'messages'), {
          text: declineText,
          senderUid: firebaseUser.uid,
          senderName: currentUser.nickname || currentUser.name,
          createdAt: serverTimestamp(),
        });

        await updateDoc(doc(db, 'orders', order.id), {
          status: 'cancelled',
          lastMessageText: declineText.slice(0, 200),
          lastMessageSenderUid: firebaseUser.uid,
          lastMessageAtMs: nowMs,
          updatedAt: serverTimestamp(),
        });

        if (wasApprovedSpotDeducted) {
          if (firestoreTaskIdSet.has(order.taskId)) {
            await runTransaction(db, async (tx) => {
              const taskRef = doc(db, 'tasks', order.taskId);
              const taskSnap = await tx.get(taskRef);
              if (!taskSnap.exists()) return;
              const d = taskSnap.data();
              if (d.status === 'completed' || d.status === 'cancelled') return;
              const maxQuota = typeof d.totalQuota === 'number' ? d.totalQuota : 999;
              const curQty =
                typeof d.remainingQuantity === 'number'
                  ? d.remainingQuantity
                  : typeof d.quantity === 'number'
                    ? d.quantity
                    : 0;
              const nextQty = Math.min(maxQuota, curQty + 1);
              tx.update(taskRef, {
                quantity: nextQty,
                remainingQuantity: nextQty,
                status: d.status === 'closed' ? 'open' : d.status,
                updatedAt: serverTimestamp(),
              });
            });
          } else {
            upsertLocalPost(order.taskId, (p) => {
              const maxQ = p.totalQuota ?? 1;
              const nextQ = Math.min(maxQ, (p.remainingQuota ?? 0) + 1);
              return {
                ...p,
                remainingQuota: nextQ,
                status: p.status === 'closed' ? 'open' : p.status,
              };
            });
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
        return;
      }
    } else {
      handleLocalSendMessage(order.id, declineText);
      handleLocalUpdateOrder(order.id, { status: 'cancelled' });
      if (wasApprovedSpotDeducted) {
        upsertLocalPost(order.taskId, (p) => {
          const maxQ = p.totalQuota ?? 1;
          const nextQ = Math.min(maxQ, (p.remainingQuota ?? 0) + 1);
          return {
            ...p,
            remainingQuota: nextQ,
            status: p.status === 'closed' ? 'open' : p.status,
          };
        });
      }
    }

    if (reviewModalOrderId === order.id) {
      setReviewModalOrderId(null);
    }
    if (activeChatOrderId === order.id) {
      setActiveChatOrderId(null);
    }

    showToast(
      lang === 'zh'
        ? '已婉拒此接單申請，任務仍維持大廳開放。'
        : 'Application declined.'
    );
  };

  // #22 Creator confirms applicant -> atomically deduct 1 spot from parent task & transition order to in_progress
  const handleApproveOrder = async (order: OrderItem) => {
    if (order.creatorUid !== currentUser.id) return;
    if (order.status !== 'pending_approval' && order.status !== 'pending_confirm') return;
    const approveText = '［系統通知］發布者已正式確認由您接單，訂單成立進行中！';
    const nowMs = Date.now();

    if (isFirestoreOrder(order) && firebaseUser && firestoreTaskIdSet.has(order.taskId)) {
      try {
        await runTransaction(db, async (tx) => {
          const taskRef = doc(db, 'tasks', order.taskId);
          const orderRef = doc(db, 'orders', order.id);
          const taskSnap = await tx.get(taskRef);
          if (!taskSnap.exists()) {
            throw new Error('TASK_NOT_FOUND');
          }
          const td = taskSnap.data();
          if (td.status !== 'open') {
            throw new Error('TASK_NOT_OPEN');
          }
          const liveRemaining =
            typeof td.remainingQuantity === 'number'
              ? td.remainingQuantity
              : typeof td.quantity === 'number'
                ? td.quantity
                : 1;
          if (liveRemaining <= 0) {
            throw new Error('SOLD_OUT');
          }
          const nextRemaining = Math.max(0, liveRemaining - 1);
          const taskUpdate: Record<string, unknown> = {
            quantity: nextRemaining,
            remainingQuantity: nextRemaining,
            updatedAt: serverTimestamp(),
          };
          if (nextRemaining === 0) {
            taskUpdate.status = 'closed';
          }
          tx.update(taskRef, taskUpdate);
          tx.update(orderRef, {
            status: 'in_progress',
            lastMessageText: approveText.slice(0, 200),
            lastMessageSenderUid: firebaseUser.uid,
            lastMessageAtMs: nowMs,
            updatedAt: serverTimestamp(),
          });
        });

        await addDoc(collection(db, 'orders', order.id, 'messages'), {
          text: approveText,
          senderUid: firebaseUser.uid,
          senderName: currentUser.nickname || currentUser.name,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        const msg = error instanceof Error ? error.message : '';
        if (msg === 'SOLD_OUT' || msg === 'TASK_NOT_OPEN') {
          showToast(
            lang === 'zh'
              ? '此任務開放名額已額滿或已結束，無法再確認接單！'
              : 'Task quota is already full or closed.'
          );
          return;
        }
        handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
        return;
      }
    } else {
      const targetPost = posts.find((p) => p.id === order.taskId);
      if (targetPost && ((targetPost.remainingQuota ?? 1) <= 0 || targetPost.status !== 'open')) {
        showToast(
          lang === 'zh'
            ? '此任務開放名額已額滿或已結束，無法再確認接單！'
            : 'Task quota is already full or closed.'
        );
        return;
      }
      upsertLocalPost(order.taskId, (p) => {
        const nextQ = Math.max(0, (p.remainingQuota ?? 1) - 1);
        return {
          ...p,
          remainingQuota: nextQ,
          status: nextQ === 0 ? 'closed' : p.status,
        };
      });
      handleLocalUpdateOrder(order.id, { status: 'in_progress' });
      handleLocalSendMessage(order.id, approveText);
    }

    setReviewModalOrderId(null);
    setActiveChatOrderId(order.id);
    if (currentUser.autoCalendarSync) {
      try {
        const payLabel =
          order.paymentMethod === 'free_aid' || order.taskPrice === 0
            ? lang === 'zh'
              ? '免費互助'
              : 'Free Aid'
            : order.paymentMethod === 'pre_transfer'
              ? lang === 'zh'
                ? '事前轉帳'
                : 'Pre-Transfer'
              : lang === 'zh'
                ? '現金面交'
                : 'Cash Meetup';
        downloadOrderIcsFile(order, lang, order.taskPrice === 0, payLabel);
      } catch {
        // Ignore calendar download failure on restrictive mobile webviews
      }
    }
    showToast(
      lang === 'zh'
        ? currentUser.autoCalendarSync
          ? '已正式確認接單，並已自動同步任務行程至本機行事曆！'
          : '已正式確認接單（已扣減 1 個開放名額），進入 1-on-1 聊天室！'
        : currentUser.autoCalendarSync
          ? 'Applicant approved & event synced to your local calendar!'
          : 'Applicant approved! Chat room opened.'
    );
  };

  // #20 Cancel Application BEFORE Confirmation (Creator or Accepter) — post-confirmation requires Mutual Negotiated Cancel
  const handleCancelOrder = async (order: OrderItem) => {
    const isCreator = currentUser.id === order.creatorUid;
    const isAccepter = currentUser.id === order.accepterUid;
    if (!isCreator && !isAccepter) return;
    if (order.status !== 'pending_approval' && order.status !== 'pending_confirm') {
      showToast(
        lang === 'zh'
          ? '訂單成立後不可單方面取消，請於右上「•••」使用「申請協商取消」。'
          : 'Orders cannot be unilaterally cancelled after confirmation. Use Negotiated Cancel in •••.'
      );
      return;
    }

    const cancelText = isCreator
      ? '［系統通知］發布者已取消此申請。'
      : '［系統通知］接單者已撤回接單申請。';
    const nowMs = Date.now();

    if (isFirestoreOrder(order) && firebaseUser) {
      try {
        await addDoc(collection(db, 'orders', order.id, 'messages'), {
          text: cancelText,
          senderUid: firebaseUser.uid,
          senderName: currentUser.nickname || currentUser.name,
          createdAt: serverTimestamp(),
        });

        await updateDoc(doc(db, 'orders', order.id), {
          status: 'cancelled',
          lastMessageText: cancelText.slice(0, 200),
          lastMessageSenderUid: firebaseUser.uid,
          lastMessageAtMs: nowMs,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
        return;
      }
    } else {
      handleLocalSendMessage(order.id, cancelText);
      handleLocalUpdateOrder(order.id, { status: 'cancelled' });
    }

    if (reviewModalOrderId === order.id) {
      setReviewModalOrderId(null);
    }
    if (activeChatOrderId === order.id) {
      setActiveChatOrderId(null);
    }
    showToast(lang === 'zh' ? '已撤回接單申請。' : 'Application withdrawn.');
  };

  // Mutual Negotiated Cancel Request (allowed ONLY during in_progress before any payment confirmation)
  const handleRequestMutualCancel = async (order: OrderItem) => {
    const isCreator = currentUser.id === order.creatorUid;
    const isAccepter = currentUser.id === order.accepterUid;
    if (!isCreator && !isAccepter) return;
    if (order.status !== 'in_progress') return;
    if (order.creatorPaidConfirmed || order.accepterPaidConfirmed) {
      showToast(
        lang === 'zh'
          ? '已進入付款／履約階段，無法申請取消；若有爭議請使用檢舉功能。'
          : 'Cancellation is locked after payment confirmation. Please use Report if needed.'
      );
      return;
    }
    if (order.creatorDoneConfirmed || order.accepterDoneConfirmed || order.cancelRequestedByUid) {
      return;
    }

    const reqText = '我已提出「協商取消訂單」申請，需對方點擊同意後才解除並釋出名額（雙方不扣分）。';
    const nowMs = Date.now();

    if (isFirestoreOrder(order) && firebaseUser) {
      try {
        await addDoc(collection(db, 'orders', order.id, 'messages'), {
          text: reqText,
          senderUid: firebaseUser.uid,
          senderName: currentUser.nickname || currentUser.name,
          createdAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'orders', order.id), {
          cancelRequestedByUid: firebaseUser.uid,
          cancelRequestedAtMs: nowMs,
          lastMessageText: reqText.slice(0, 200),
          lastMessageSenderUid: firebaseUser.uid,
          lastMessageAtMs: nowMs,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
        return;
      }
    } else {
      handleLocalSendMessage(order.id, reqText);
      handleLocalUpdateOrder(order.id, {
        cancelRequestedByUid: currentUser.id,
        cancelRequestedAtMs: nowMs,
      });
    }

    showToast(
      lang === 'zh'
        ? '已提出協商取消申請，待對方確認同意後生效。'
        : 'Negotiated cancel requested. Waiting for peer confirmation.'
    );
  };

  // Peer Responds to Mutual Negotiated Cancel (or Requester Withdraws)
  const handleRespondMutualCancel = async (order: OrderItem, accept: boolean) => {
    const isCreator = currentUser.id === order.creatorUid;
    const isAccepter = currentUser.id === order.accepterUid;
    if (!isCreator && !isAccepter) return;
    if (order.status !== 'in_progress' || !order.cancelRequestedByUid) return;

    const isRequester = order.cancelRequestedByUid === currentUser.id;
    if (accept && isRequester) return;

    if (order.creatorPaidConfirmed || order.accepterPaidConfirmed) {
      showToast(
        lang === 'zh'
          ? '已確認付款，訂單無法再取消；若有爭議請使用檢舉功能。'
          : 'Order cannot be cancelled after payment confirmation.'
      );
      return;
    }

    const nowMs = Date.now();
    if (accept) {
      const isCreatorInitiated = order.cancelRequestedByUid === order.creatorUid;
      const agreedText = isCreatorInitiated
        ? '雙方已達成協商取消共識（由發佈者提出），訂單與原任務皆已關閉結案（雙方皆不扣信任指數）。'
        : '雙方已達成協商取消共識，訂單已解除且雙方皆不扣信任指數，任務名額已釋出回大廳。';
      if (isFirestoreOrder(order) && firebaseUser) {
        try {
          // 1. Write system chat message BEFORE cancelling order
          await addDoc(collection(db, 'orders', order.id, 'messages'), {
            text: agreedText,
            senderUid: firebaseUser.uid,
            senderName: currentUser.nickname || currentUser.name,
            createdAt: serverTimestamp(),
          });

          // 2. Differentiated task handling BEFORE cancelling order (firestore.rules checks order.cancelRequestedByUid)
          if (isCreatorInitiated) {
            if (firestoreTaskIdSet.has(order.taskId)) {
              await updateDoc(doc(db, 'tasks', order.taskId), {
                status: 'cancelled',
                cancelledByOrderId: order.id,
                updatedAt: serverTimestamp(),
              });
            } else {
              upsertLocalPost(order.taskId, (p) => ({
                ...p,
                status: 'cancelled',
                cancelledByOrderId: order.id,
              }));
            }
          } else if (firestoreTaskIdSet.has(order.taskId)) {
            await runTransaction(db, async (tx) => {
              const taskRef = doc(db, 'tasks', order.taskId);
              const taskSnap = await tx.get(taskRef);
              if (!taskSnap.exists()) return;
              const d = taskSnap.data();
              if (d.status === 'completed' || d.status === 'cancelled') return;
              const maxQuota = typeof d.totalQuota === 'number' ? d.totalQuota : 999;
              const curQty =
                typeof d.remainingQuantity === 'number'
                  ? d.remainingQuantity
                  : typeof d.quantity === 'number'
                    ? d.quantity
                    : 0;
              const nextQty = Math.min(maxQuota, curQty + 1);
              tx.update(taskRef, {
                quantity: nextQty,
                remainingQuantity: nextQty,
                status: d.status === 'closed' ? 'open' : d.status,
                updatedAt: serverTimestamp(),
              });
            });
          } else {
            upsertLocalPost(order.taskId, (p) => {
              const maxQ = p.totalQuota ?? 1;
              const nextQ = Math.min(maxQ, (p.remainingQuota ?? 0) + 1);
              return {
                ...p,
                remainingQuota: nextQ,
                status: p.status === 'closed' ? 'open' : p.status,
              };
            });
          }

          // 3. Finally cancel the order
          await updateDoc(doc(db, 'orders', order.id), {
            status: 'cancelled',
            cancelRequestedByUid: deleteField(),
            cancelRequestedAtMs: deleteField(),
            lastMessageText: agreedText.slice(0, 200),
            lastMessageSenderUid: firebaseUser.uid,
            lastMessageAtMs: nowMs,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
          return;
        }
      } else {
        handleLocalSendMessage(order.id, agreedText);
        handleLocalUpdateOrder(order.id, {
          status: 'cancelled',
          cancelRequestedByUid: undefined,
          cancelRequestedAtMs: undefined,
        });
        if (isCreatorInitiated) {
          upsertLocalPost(order.taskId, (p) => ({
            ...p,
            status: 'cancelled',
            cancelledByOrderId: order.id,
          }));
        } else {
          upsertLocalPost(order.taskId, (p) => {
            const maxQ = p.totalQuota ?? 1;
            const nextQ = Math.min(maxQ, (p.remainingQuota ?? 0) + 1);
            return {
              ...p,
              remainingQuota: nextQ,
              status: p.status === 'closed' ? 'open' : p.status,
            };
          });
        }
      }
      showToast(
        isCreatorInitiated
          ? lang === 'zh'
            ? '雙方已同意協商取消（不扣分），發佈者取消之任務已同步關閉。'
            : 'Negotiated cancellation confirmed; creator task has been closed.'
          : lang === 'zh'
            ? '雙方已同意協商取消（不扣分），任務名額已釋出回大廳！'
            : 'Negotiated cancellation confirmed; task spot released!'
      );
      return;
    }

    const declineText = isRequester
      ? '已撤回協商取消申請，任務繼續進行。'
      : '對方未同意協商取消，任務將繼續進行（若有糾紛可使用檢舉機制）。';

    if (isFirestoreOrder(order) && firebaseUser) {
      try {
        await addDoc(collection(db, 'orders', order.id, 'messages'), {
          text: declineText,
          senderUid: firebaseUser.uid,
          senderName: currentUser.nickname || currentUser.name,
          createdAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'orders', order.id), {
          cancelRequestedByUid: deleteField(),
          cancelRequestedAtMs: deleteField(),
          lastMessageText: declineText.slice(0, 200),
          lastMessageSenderUid: firebaseUser.uid,
          lastMessageAtMs: nowMs,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
        return;
      }
    } else {
      handleLocalSendMessage(order.id, declineText);
      handleLocalUpdateOrder(order.id, {
        cancelRequestedByUid: undefined,
        cancelRequestedAtMs: undefined,
      });
    }
    showToast(
      isRequester
        ? lang === 'zh'
          ? '已撤回協商取消申請'
          : 'Cancel request withdrawn'
        : lang === 'zh'
          ? '已婉拒取消申請，任務繼續進行'
          : 'Cancel request declined'
    );
  };

  // Explicit "Continue Task" lock after dismissed report: permanently disables no-fault cancel
  const handleContinueTaskAfterResume = async (order: OrderItem) => {
    if (order.status !== 'in_progress' || !order.canNoFaultCancel) return;
    const noticeText = '已選擇「繼續任務」，無責取消選項已鎖定關閉，祝合作順利！';
    const nowMs = Date.now();

    if (isFirestoreOrder(order) && firebaseUser) {
      try {
        await addDoc(collection(db, 'orders', order.id, 'messages'), {
          text: noticeText,
          senderUid: firebaseUser.uid,
          senderName: currentUser.nickname || currentUser.name,
          createdAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'orders', order.id), {
          canNoFaultCancel: false,
          safetyCheckResumed: true,
          lastMessageText: noticeText.slice(0, 200),
          lastMessageSenderUid: firebaseUser.uid,
          lastMessageAtMs: nowMs,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
        return;
      }
    } else {
      handleLocalSendMessage(order.id, noticeText);
      handleLocalUpdateOrder(order.id, {
        canNoFaultCancel: false,
        safetyCheckResumed: true,
      });
    }
    showToast(
      lang === 'zh'
        ? '已選擇繼續任務，無責取消已關閉！'
        : 'Task continued; no-fault cancel disabled.'
    );
  };

  // Request or consent to mutual reveal from PeerProfileModal
  const handleRequestMutualReveal = async (order: OrderItem) => {
    const isCreator = currentUser.id === order.creatorUid;
    const myNick = (currentUser.nickname || currentUser.name).slice(0, 64);
    const myReal = (currentUser.realName || myNick).slice(0, 64);
    const revealText = '［身分揭曉］我已同意解除匿名（雙方皆同意後將顯示暱稱與本名）。';
    const nowMs = Date.now();
    const patch: Partial<OrderItem> = isCreator
      ? {
          revealCreator: true,
          creatorName: myNick,
          creatorRealName: myReal,
        }
      : {
          revealAccepter: true,
          accepterName: myNick,
          accepterRealName: myReal,
        };

    if (isFirestoreOrder(order) && firebaseUser) {
      try {
        await updateDoc(doc(db, 'orders', order.id), {
          ...patch,
          lastMessageText: revealText.slice(0, 200),
          lastMessageSenderUid: firebaseUser.uid,
          lastMessageAtMs: nowMs,
          updatedAt: serverTimestamp(),
        });
        await addDoc(collection(db, 'orders', order.id, 'messages'), {
          text: revealText,
          senderUid: firebaseUser.uid,
          senderName: myNick,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
        return;
      }
    } else {
      handleLocalUpdateOrder(order.id, patch);
      handleLocalSendMessage(order.id, revealText);
    }

    showToast(
      lang === 'zh'
        ? '已同意解除匿名！雙方皆同意後將解鎖對方資料與歷史評價。'
        : 'Agreed to reveal identity!'
    );
  };

  // Dev demo fallback local message & order update
  const handleLocalSendMessage = (orderId: string, text: string, imageUrl?: string) => {
    const nowMs = Date.now();
    const safeText = text.trim() || (imageUrl ? '[圖片]' : '');
    const newMsg: OrderMessage = {
      id: `msg_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
      text: safeText,
      ...(imageUrl ? { imageUrl } : {}),
      senderUid: currentUser.id,
      senderName: currentUser.nickname || currentUser.name,
      createdAtMs: nowMs,
      timestampText: new Date(nowMs).toLocaleTimeString('zh-TW', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setLocalOrderMessagesMap((prev) => ({
      ...prev,
      [orderId]: [...(prev[orderId] || []), newMsg],
    }));
    setLocalOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              lastMessageText: safeText.slice(0, 200),
              lastMessageSenderUid: currentUser.id,
              lastMessageAtMs: nowMs,
              updatedAtMs: nowMs,
            }
          : o
      )
    );
    handleMarkOrderRead(orderId, nowMs);
  };

  const handleLocalUpdateOrder = (orderId: string, patch: Partial<OrderItem>) => {
    setLocalOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, ...patch, updatedAtMs: Date.now() } : o))
    );
  };

  // Post-Completion Mutual Rating & Review Submission (with optional photo)
  const handleSubmitReview = async ({
    order,
    rating,
    tags,
    comment,
    photoUrl,
  }: {
    order: OrderItem;
    rating: number;
    tags: string[];
    comment: string;
    photoUrl?: string;
  }) => {
    const isCreator = currentUser.id === order.creatorUid;
    const revieweeUid = isCreator ? order.accepterUid : order.creatorUid;
    const category = order.taskCategory || 'marketplace';
    const scoreDelta = calculateScoreDelta(rating, category, order.paymentDirection);
    const myNick = (currentUser.nickname || currentUser.name).slice(0, 64);
    const reviewId = `${order.id}_${currentUser.id}`;
    const cleanPhoto = photoUrl && photoUrl.length <= 240000 ? photoUrl : undefined;

    if (isFirestoreOrder(order) && firebaseUser) {
      const payload: Record<string, unknown> = {
        orderId: order.id,
        taskId: order.taskId,
        taskTitle: order.taskTitle.slice(0, 160),
        taskCategory: category,
        reviewerUid: firebaseUser.uid,
        reviewerName: myNick,
        revieweeUid,
        rating,
        tags: tags.slice(0, 6),
        comment: comment.slice(0, 500),
        scoreDelta,
        createdAt: serverTimestamp(),
      };
      if (order.paymentDirection) {
        payload.paymentDirection = order.paymentDirection;
      }
      if (cleanPhoto) {
        payload.photoUrl = cleanPhoto;
      }

      try {
        await setDoc(doc(db, 'reviews', reviewId), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `reviews/${reviewId}`);
        return;
      }
    } else {
      const demoReview: ReviewItem = {
        id: reviewId,
        orderId: order.id,
        taskId: order.taskId,
        taskTitle: order.taskTitle,
        taskCategory: category,
        paymentDirection: order.paymentDirection,
        reviewerUid: currentUser.id,
        reviewerName: myNick,
        revieweeUid,
        rating,
        tags: tags.slice(0, 6),
        comment: comment.slice(0, 500),
        ...(cleanPhoto ? { photoUrl: cleanPhoto } : {}),
        scoreDelta,
        createdAtMs: Date.now(),
      };
      setLocalReviews((prev) => [demoReview, ...prev.filter((r) => r.id !== reviewId)]);
    }

    showToast(
      lang === 'zh'
        ? `感謝留下 ${rating} 顆星互助評價！`
        : `Thank you for your ${rating}-star review!`
    );
  };

  // Guarded report opener: blocks suspended reporters and blocks re-reporting orders whose report was already dismissed
  const handleOpenDisputeTarget = (target: {
    order?: OrderItem | null;
    post?: PostItem | null;
  }) => {
    if (target.order) {
      const isCreator = target.order.creatorUid === currentUser.id;
      const alreadyDismissed = isCreator
        ? Boolean(target.order.creatorReportDismissed)
        : Boolean(target.order.accepterReportDismissed);
      if (alreadyDismissed) {
        showToast(
          lang === 'zh'
            ? '此訂單的檢舉案件先前已審核結案，無法再次提出凍結檢舉。'
            : 'Your previous report on this order was already resolved; re-freezing is disabled.'
        );
        return;
      }
    }

    if (currentUser.reportSuspendedUntil && currentUser.reportSuspendedUntil > Date.now()) {
      showToast(
        lang === 'zh'
          ? '因多次提出惡意檢舉，檢舉功能暫時停用 7 天'
          : 'Reporting is temporarily suspended for 7 days due to repeated malicious reports.'
      );
      return;
    }

    setActiveDisputeTarget(target);
  };

  // Structured Report Submission (core: write `reports` + freeze order; auxiliary notifications isolated)
  const handleSubmitReport = async ({
    order,
    post,
    category,
    description,
    evidenceUrl,
  }: {
    order?: OrderItem | null;
    post?: PostItem | null;
    category: DisputeCategory;
    description: string;
    evidenceUrl?: string;
  }): Promise<boolean> => {
    if (currentUser.reportSuspendedUntil && currentUser.reportSuspendedUntil > Date.now()) {
      showToast(
        lang === 'zh'
          ? '因多次提出惡意檢舉，檢舉功能暫時停用 7 天'
          : 'Reporting is temporarily suspended for 7 days due to repeated malicious reports.'
      );
      return false;
    }
    if (order) {
      const isCreator = order.creatorUid === currentUser.id;
      const alreadyDismissed = isCreator
        ? Boolean(order.creatorReportDismissed)
        : Boolean(order.accepterReportDismissed);
      if (alreadyDismissed) {
        showToast(
          lang === 'zh'
            ? '此訂單的檢舉案件先前已審核結案，無法再次提出凍結檢舉。'
            : 'Your previous report on this order was already resolved; re-freezing is disabled.'
        );
        return false;
      }
    }

    const cleanDesc = description.trim().slice(0, 1000) || '校園安全檢舉提交';
    const taskId = order?.taskId || post?.id || '';
    if (!taskId) return false;

    const taskTitle = (order?.taskTitle || post?.title || '').slice(0, 160);
    const reportedUid = order
      ? order.creatorUid === currentUser.id
        ? order.accepterUid
        : order.creatorUid
      : post?.creatorId;
    const reportedName = order
      ? order.creatorUid === currentUser.id
        ? order.accepterName
        : order.creatorName
      : post?.creatorName;
    const frozenAtMs = Date.now();
    const useRemoteReport =
      isFirebaseVerified &&
      Boolean(firebaseUser) &&
      (!order || !order.id.startsWith('order_'));

    if (useRemoteReport && firebaseUser) {
      // Core Step 1: Write main report document into `reports`
      let reportDocId = '';
      try {
        const reportPayload: Record<string, unknown> = {
          taskId,
          reporterUid: firebaseUser.uid,
          reporterEmail: (firebaseUser.email || currentUser.nccuEmail).slice(0, 128),
          reasonCategory: category,
          description: cleanDesc,
          status: 'pending_review',
          createdAt: serverTimestamp(),
        };
        if (taskTitle) reportPayload.taskTitle = taskTitle;
        if (order?.id) reportPayload.orderId = order.id;
        if (reportedUid && /^[a-zA-Z0-9_\-]+$/.test(reportedUid)) {
          reportPayload.reportedUid = reportedUid;
        }
        if (reportedName) reportPayload.reportedName = reportedName.slice(0, 64);
        if (evidenceUrl && evidenceUrl.length <= 250000) {
          reportPayload.evidenceUrl = evidenceUrl;
        }

        const reportDocRef = await addDoc(collection(db, 'reports'), reportPayload);
        reportDocId = reportDocRef.id;
      } catch (error) {
        console.warn('Core report write failed:', error);
        return false;
      }

      // Core Step 2: Freeze order / chat status if this report targets an active order
      if (order && reportedUid && /^[a-zA-Z0-9_\-]+$/.test(reportedUid)) {
        const preStatus =
          order.status === 'pending_approval' ||
          order.status === 'pending_confirm' ||
          order.status === 'in_progress' ||
          order.status === 'completed'
            ? order.status
            : 'in_progress';
        const isAlreadyFrozenOrClosed =
          order.status === 'reported' ||
          order.status === 'under_review' ||
          order.status === 'terminated_violation' ||
          order.status === 'cancelled';

        handleLocalUpdateOrder(order.id, {
          status: 'reported',
          preReportStatus: preStatus,
          reportedByUid: firebaseUser.uid,
          reportedTargetUid: reportedUid,
          frozenAtMs,
          disputeReason: `${category}: ${cleanDesc}`,
          disputedByUid: firebaseUser.uid,
        });

        if (!isAlreadyFrozenOrClosed) {
          try {
            await updateDoc(doc(db, 'orders', order.id), {
              status: 'reported',
              preReportStatus: preStatus,
              reportedByUid: firebaseUser.uid,
              reportedTargetUid: reportedUid,
              frozenAtMs,
              disputeReason: `${category}: ${cleanDesc}`.slice(0, 1000),
              disputedByUid: firebaseUser.uid,
              updatedAt: serverTimestamp(),
            });
          } catch (orderFreezeError) {
            // Report is already persisted; log non-fatal freeze warning without masking success
            console.warn('Order freeze update warning (report already created):', orderFreezeError);
          }
        }
      }

      // Auxiliary Step 3: Isolated internal try-catch for admin inbox notification
      try {
        const adminNotifTitle = (
          order
            ? `新檢舉案件：${taskTitle || '校園互助'}`
            : `新任務檢舉：${taskTitle || '校園互助'}`
        ).slice(0, 120);
        const adminNotifMsg = `${currentUser.nickname || currentUser.name} 檢舉「${getDisputeCategoryLabel(category)}」：${cleanDesc}`.slice(
          0,
          1000
        );
        const adminNotifPayload: Record<string, unknown> = {
          recipientUid: 'admin_inbox',
          type: 'admin_report',
          title: adminNotifTitle,
          message: adminNotifMsg,
          reportId: reportDocId,
          eventId: `admin_rep_${reportDocId}`.slice(0, 128),
          read: false,
          createdAt: serverTimestamp(),
        };
        if (order?.id && /^[a-zA-Z0-9_\-]+$/.test(order.id)) {
          adminNotifPayload.orderId = order.id;
        }
        if (taskId && /^[a-zA-Z0-9_\-]+$/.test(taskId)) {
          adminNotifPayload.taskId = taskId;
        }
        await addDoc(collection(db, 'notifications'), adminNotifPayload);
      } catch (notifError) {
        console.warn('Secondary admin notification write warning (non-fatal):', notifError);
      }
    } else {
      const localRepId = `rep_${Date.now()}`;
      const localRep: ReportItem = {
        id: localRepId,
        orderId: order?.id,
        taskId,
        taskTitle,
        reporterId: currentUser.id,
        reporterEmail: currentUser.nccuEmail,
        reportedUserId: reportedUid,
        reportedUserName: reportedName,
        reasonCategory: category,
        description: cleanDesc,
        evidenceUrl,
        status: 'pending_review',
        createdAt: new Date().toLocaleDateString('zh-TW'),
        createdAtMs: Date.now(),
      };
      setLocalReports((prev) => [localRep, ...prev]);

      if (order && reportedUid) {
        const preStatus =
          order.status === 'pending_approval' ||
          order.status === 'pending_confirm' ||
          order.status === 'in_progress' ||
          order.status === 'completed'
            ? order.status
            : 'in_progress';
        handleLocalUpdateOrder(order.id, {
          status: 'reported',
          preReportStatus: preStatus,
          reportedByUid: currentUser.id,
          reportedTargetUid: reportedUid,
          frozenAtMs,
          disputeReason: `${category}: ${cleanDesc}`,
          disputedByUid: currentUser.id,
        });
      }

      try {
        const adminInboxNotif: NotificationItem = {
          id: `notif_admin_${localRepId}`,
          eventId: `admin_rep_${localRepId}`.slice(0, 128),
          recipientUid: 'admin_inbox',
          type: 'admin_report',
          categoryTab: 'received',
          subCategory: 'reports_feedback',
          title: (
            order
              ? `新檢舉案件：${taskTitle || '校園互助'}`
              : `新任務檢舉：${taskTitle || '校園互助'}`
          ).slice(0, 120),
          message: `${currentUser.nickname || currentUser.name} 檢舉「${getDisputeCategoryLabel(category)}」：${cleanDesc}`.slice(
            0,
            1000
          ),
          reportId: localRepId,
          orderId: order?.id,
          taskId,
          read: false,
          createdAtMs: Date.now(),
        };
        setLocalNotifications((prev) => [adminInboxNotif, ...prev]);
      } catch (notifError) {
        console.warn('Local admin notification warning (non-fatal):', notifError);
      }
    }

    showToast(
      order
        ? lang === 'zh'
          ? '已收到您的檢舉，對話已暫時凍結，管理員將儘速審核'
          : 'Report received. Chat is temporarily frozen pending admin review.'
        : lang === 'zh'
          ? '已收到您的檢舉，管理員將儘速審核該則任務內容。'
          : 'Report received. Admins will review this task shortly.'
    );
    triggerHaptic('warning');
    return true;
  };

  // Biological Sex Change Request (submitted from ProfileView -> AdminReviewModal)
  const handleRequestSexChange = async (requestedSex: BiologicalSex, reason: string) => {
    const cleanReason = reason.trim().slice(0, 800);
    const description = `[申請變更為:${requestedSex}] ${cleanReason}`;
    const myNick = (currentUser.nickname || currentUser.name).slice(0, 64);

    if (isFirebaseVerified && firebaseUser) {
      try {
        const repRef = await addDoc(collection(db, 'reports'), {
          taskId: 'profile_sex_change',
          taskTitle: '生理性別鎖定異動申請',
          reporterUid: firebaseUser.uid,
          reporterEmail: (firebaseUser.email || currentUser.nccuEmail).slice(0, 128),
          reportedUid: firebaseUser.uid,
          reportedName: myNick,
          reasonCategory: 'sex_change_request',
          description,
          status: 'pending_review',
          createdAt: serverTimestamp(),
        });
        await addDoc(collection(db, 'notifications'), {
          recipientUid: 'admin_inbox',
          type: 'admin_report',
          title: '新審核案件：生理性別異動申請',
          message: `${myNick} 送出生理性別鎖定異動申請：${cleanReason}`.slice(0, 1000),
          reportId: repRef.id,
          eventId: `admin_rep_${repRef.id}`.slice(0, 128),
          read: false,
          createdAt: serverTimestamp(),
        }).catch(() => undefined);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'reports');
        return;
      }
    } else {
      const localReqId = `rep_${Date.now()}`;
      const localReq: ReportItem = {
        id: localReqId,
        taskId: 'profile_sex_change',
        taskTitle: '生理性別鎖定異動申請',
        reporterId: currentUser.id,
        reporterEmail: currentUser.nccuEmail,
        reportedUserId: currentUser.id,
        reportedUserName: myNick,
        reasonCategory: 'sex_change_request',
        description,
        status: 'pending_review',
        createdAt: new Date().toLocaleDateString('zh-TW'),
        createdAtMs: Date.now(),
      };
      setLocalReports((prev) => [localReq, ...prev]);
      setLocalNotifications((prev) => [
        {
          id: `notif_admin_${localReqId}`,
          eventId: `admin_rep_${localReqId}`.slice(0, 128),
          recipientUid: 'admin_inbox',
          type: 'admin_report',
          categoryTab: 'received',
          subCategory: 'reports_feedback',
          title: '新審核案件：生理性別異動申請',
          message: `${myNick} 送出生理性別鎖定異動申請：${cleanReason}`.slice(0, 1000),
          reportId: localReqId,
          read: false,
          createdAtMs: Date.now(),
        },
        ...prev,
      ]);
    }

    showToast(
      lang === 'zh'
        ? '已送出生理性別異動申請，管理員審核後將為您更新。'
        : 'Biological sex change request submitted for admin review.'
    );
  };

  // Admin Console Decision Handler (confirmed_violation | dismissed | malicious_report)
  const handleAdminDecideReport = async (
    report: ReportItem,
    decision: 'dismissed' | 'confirmed_violation' | 'malicious_report',
    aiSummary: string,
    adminNote: string
  ) => {
    if (!isAdminUser) return;

    const isSexChangeReq = report.reasonCategory === 'sex_change_request';
    const requestedSexMatch = report.description.match(/\[申請變更為:(male|female)\]/);
    const parsedTargetSex: BiologicalSex | null = requestedSexMatch
      ? (requestedSexMatch[1] as BiologicalSex)
      : null;

    const useRemoteReport =
      isFirebaseVerified && Boolean(firebaseUser) && !report.id.startsWith('rep_');
    if (useRemoteReport && firebaseUser) {
      try {
        await updateDoc(doc(db, 'reports', report.id), {
          status: decision,
          aiSummary: aiSummary.slice(0, 1000),
          adminNote: adminNote.slice(0, 500),
          reviewedBy: (firebaseUser.email || currentUser.nccuEmail).slice(0, 128),
          reviewedAtMs: Date.now(),
        });

        if (isSexChangeReq) {
          if (
            decision === 'confirmed_violation' &&
            parsedTargetSex &&
            report.reportedUserId &&
            /^[a-zA-Z0-9_\-]+$/.test(report.reportedUserId)
          ) {
            await updateDoc(doc(db, 'users', report.reportedUserId), {
              biologicalSex: parsedTargetSex,
              updatedAt: serverTimestamp(),
            }).catch(() => undefined);

            const pubRef = doc(db, 'public_profiles', report.reportedUserId);
            const pubSnap = await getDoc(pubRef).catch(() => null);
            if (pubSnap && pubSnap.exists()) {
              await updateDoc(pubRef, {
                biologicalSex: parsedTargetSex,
                updatedAt: serverTimestamp(),
              }).catch(() => undefined);
            }

            if (report.reportedUserId === currentUser.id) {
              setCurrentUser((prev) => ({
                ...prev,
                biologicalSex: parsedTargetSex,
                gender: parsedTargetSex,
              }));
            }
          }
        } else {
          let orderData: DocumentData | null = null;
          if (report.orderId && /^[a-zA-Z0-9_\-]+$/.test(report.orderId)) {
            const ordSnap = await getDoc(doc(db, 'orders', report.orderId)).catch(() => null);
            if (ordSnap && ordSnap.exists()) {
              orderData = ordSnap.data();
            }
          }

          const pausedMs =
            typeof orderData?.frozenAtMs === 'number'
              ? Math.max(0, Date.now() - orderData.frozenAtMs)
              : 0;
          const targetUid =
            report.reportedUserId ||
            (orderData?.reportedTargetUid ? String(orderData.reportedTargetUid) : undefined);

          const isOrderReport = Boolean(report.orderId);
          if (decision === 'confirmed_violation') {
            // Branch A: Terminate order (if order report) or delist task (if pre-claim task report), deduct -10 trustScore, send formal notifications
            if (report.orderId && orderData) {
              await updateDoc(doc(db, 'orders', report.orderId), {
                status: 'terminated_violation',
                canNoFaultCancel: false,
                updatedAt: serverTimestamp(),
              }).catch(() => undefined);

              if (
                orderData.taskId &&
                targetUid &&
                targetUid === orderData.accepterUid &&
                orderData.preReportStatus !== 'pending_approval' &&
                orderData.preReportStatus !== 'pending_confirm' &&
                orderData.preReportStatus !== 'completed' &&
                /^[a-zA-Z0-9_\-]+$/.test(String(orderData.taskId))
              ) {
                await runTransaction(db, async (tx) => {
                  const taskRef = doc(db, 'tasks', String(orderData!.taskId));
                  const taskSnap = await tx.get(taskRef);
                  if (!taskSnap.exists()) return;
                  const d = taskSnap.data();
                  if (d.status === 'completed' || d.status === 'cancelled') return;
                  const maxQuota = typeof d.totalQuota === 'number' ? d.totalQuota : 20;
                  const curQty =
                    typeof d.remainingQuantity === 'number'
                      ? d.remainingQuantity
                      : typeof d.quantity === 'number'
                        ? d.quantity
                        : 0;
                  const nextQty = Math.min(maxQuota, curQty + 1);
                  const nextExpireAt =
                    typeof d.expireAt === 'number' && pausedMs > 0
                      ? d.expireAt + pausedMs
                      : d.expireAt;
                  const taskPatch: Record<string, unknown> = {
                    quantity: nextQty,
                    remainingQuantity: nextQty,
                    status: d.status === 'closed' ? 'open' : d.status,
                    updatedAt: serverTimestamp(),
                  };
                  if (typeof nextExpireAt === 'number' && pausedMs > 0) {
                    taskPatch.expireAt = nextExpireAt;
                    taskPatch.remainingMinutes = Math.max(
                      1,
                      Math.min(10080, Math.round((nextExpireAt - Date.now()) / 60000))
                    );
                  }
                  tx.update(taskRef, taskPatch);
                }).catch(() => undefined);
              }
            } else if (!report.orderId && report.taskId && /^[a-zA-Z0-9_\-]+$/.test(report.taskId)) {
              await updateDoc(doc(db, 'tasks', report.taskId), {
                status: 'cancelled',
                updatedAt: serverTimestamp(),
              }).catch(() => undefined);
            }

            if (targetUid && /^[a-zA-Z0-9_\-]+$/.test(targetUid)) {
              const targetUserRef = doc(db, 'users', targetUid);
              const targetSnap = await getDoc(targetUserRef).catch(() => null);
              if (targetSnap && targetSnap.exists()) {
                const currentScore =
                  typeof targetSnap.data().trustScore === 'number'
                    ? targetSnap.data().trustScore
                    : 90;
                const nextScore = Math.max(0, currentScore - 10);
                await updateDoc(targetUserRef, {
                  trustScore: nextScore,
                  updatedAt: serverTimestamp(),
                }).catch(() => undefined);

                const pubRef = doc(db, 'public_profiles', targetUid);
                const pubSnap = await getDoc(pubRef).catch(() => null);
                if (pubSnap && pubSnap.exists()) {
                  await updateDoc(pubRef, {
                    trustScore: nextScore,
                    updatedAt: serverTimestamp(),
                  }).catch(() => undefined);
                }
              }

              const targetMsg = isOrderReport
                ? `您在任務「${report.taskTitle || '校園互助'}」中因「${getDisputeCategoryLabel(
                    report.reasonCategory
                  )}」經管理員核對對話與佐證後確認違規，系統已終止該訂單並扣除 10 分信任指數。${
                    adminNote ? `\n管理員備註：${adminNote}` : ''
                  }`
                : `您發佈的任務「${report.taskTitle || '校園互助'}」因「${getDisputeCategoryLabel(
                    report.reasonCategory
                  )}」經管理員審查確認違規，系統已下架該則任務並扣除 10 分信任指數。${
                    adminNote ? `\n管理員備註：${adminNote}` : ''
                  }`;
              const targetNotifPayload: Record<string, unknown> = {
                recipientUid: targetUid,
                type: 'violation_confirmed',
                title: '違規裁決與懲戒通知',
                message: targetMsg.slice(0, 1000),
                eventId: `notif_${report.id}_target`.slice(0, 128),
                read: false,
                createdAt: serverTimestamp(),
              };
              if (report.orderId && /^[a-zA-Z0-9_\-]+$/.test(report.orderId)) {
                targetNotifPayload.orderId = report.orderId;
              }
              if (report.taskId && /^[a-zA-Z0-9_\-]+$/.test(report.taskId)) {
                targetNotifPayload.taskId = report.taskId;
              }
              if (/^[a-zA-Z0-9_\-]+$/.test(report.id)) {
                targetNotifPayload.reportId = report.id;
              }
              await addDoc(collection(db, 'notifications'), targetNotifPayload).catch(
                () => undefined
              );
            }

            if (report.reporterId && /^[a-zA-Z0-9_\-]+$/.test(report.reporterId)) {
              const reporterMsg = isOrderReport
                ? `您針對「${report.taskTitle || '校園互助'}」提交的檢舉經管理員審核後已確認違規，該訂單已正式終止並對違規方扣除 10 分信任指數。`
                : `您針對任務「${report.taskTitle || '校園互助'}」提交的檢舉經管理員審核後已確認違規，系統已下架該任務並對違規方扣除 10 分信任指數。`;
              const reporterNotifPayload: Record<string, unknown> = {
                recipientUid: report.reporterId,
                type: 'report_resolved',
                title: '檢舉案件已裁決成立',
                message: reporterMsg.slice(0, 1000),
                eventId: `notif_${report.id}_reporter`.slice(0, 128),
                read: false,
                createdAt: serverTimestamp(),
              };
              if (report.orderId && /^[a-zA-Z0-9_\-]+$/.test(report.orderId)) {
                reporterNotifPayload.orderId = report.orderId;
              }
              if (report.taskId && /^[a-zA-Z0-9_\-]+$/.test(report.taskId)) {
                reporterNotifPayload.taskId = report.taskId;
              }
              if (/^[a-zA-Z0-9_\-]+$/.test(report.id)) {
                reporterNotifPayload.reportId = report.id;
              }
              await addDoc(collection(db, 'notifications'), reporterNotifPayload).catch(
                () => undefined
              );
            }
          } else {
            // Branch B & C: Dismissed OR Malicious Report -> Restore previous status (only for order reports)
            if (report.orderId && orderData) {
              const dismissedFlagKey =
                report.reporterId === orderData.creatorUid
                  ? 'creatorReportDismissed'
                  : 'accepterReportDismissed';
              const restoredStatus: OrderItem['status'] =
                orderData.preReportStatus === 'completed' ||
                orderData.preReportStatus === 'pending_approval' ||
                orderData.preReportStatus === 'pending_confirm'
                  ? orderData.preReportStatus
                  : 'in_progress';
              const hasPaidConfirmed = Boolean(
                orderData.creatorPaidConfirmed || orderData.accepterPaidConfirmed
              );
              const allowNoFault = restoredStatus === 'in_progress' && !hasPaidConfirmed;
              const orderResumePatch: Record<string, unknown> = {
                status: restoredStatus,
                canNoFaultCancel: allowNoFault,
                safetyCheckResumed: true,
                [dismissedFlagKey]: true,
                updatedAt: serverTimestamp(),
              };
              if (typeof orderData.taskExpireAt === 'number' && pausedMs > 0) {
                orderResumePatch.taskExpireAt = orderData.taskExpireAt + pausedMs;
              }
              await updateDoc(doc(db, 'orders', report.orderId), orderResumePatch).catch(
                () => undefined
              );

              if (
                orderData.taskId &&
                pausedMs > 0 &&
                /^[a-zA-Z0-9_\-]+$/.test(String(orderData.taskId))
              ) {
                await runTransaction(db, async (tx) => {
                  const taskRef = doc(db, 'tasks', String(orderData!.taskId));
                  const taskSnap = await tx.get(taskRef);
                  if (!taskSnap.exists()) return;
                  const d = taskSnap.data();
                  if (d.status === 'completed' || d.status === 'cancelled') return;
                  if (typeof d.expireAt === 'number') {
                    const nextExpireAt = d.expireAt + pausedMs;
                    tx.update(taskRef, {
                      expireAt: nextExpireAt,
                      remainingMinutes: Math.max(
                        1,
                        Math.min(10080, Math.round((nextExpireAt - Date.now()) / 60000))
                      ),
                      updatedAt: serverTimestamp(),
                    });
                  }
                }).catch(() => undefined);
              }

              await addDoc(collection(db, 'orders', report.orderId, 'messages'), {
                text: '✅ 系統確認完畢，對話已恢復',
                senderUid: 'system',
                senderName: '系統通知',
                createdAt: serverTimestamp(),
              }).catch(() => undefined);
            }

            if (decision === 'malicious_report') {
              // Retaliatory deduction (-10) & maliciousReportCount (+1, >= 2 => 7-day suspension) on reporter; NEVER leak to target
              if (report.reporterId && /^[a-zA-Z0-9_\-]+$/.test(report.reporterId)) {
                const reporterUserRef = doc(db, 'users', report.reporterId);
                const reporterSnap = await getDoc(reporterUserRef).catch(() => null);
                let nextMaliciousCount = 1;
                let suspendedUntilMs: number | undefined;

                if (reporterSnap && reporterSnap.exists()) {
                  const repData = reporterSnap.data();
                  const curScore =
                    typeof repData.trustScore === 'number' ? repData.trustScore : 90;
                  const nextScore = Math.max(0, curScore - 10);
                  const curMalicious =
                    typeof repData.maliciousReportCount === 'number'
                      ? repData.maliciousReportCount
                      : 0;
                  nextMaliciousCount = curMalicious + 1;
                  const userPatch: Record<string, unknown> = {
                    trustScore: nextScore,
                    maliciousReportCount: nextMaliciousCount,
                    updatedAt: serverTimestamp(),
                  };
                  if (nextMaliciousCount >= 2) {
                    suspendedUntilMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
                    userPatch.reportSuspendedUntil = suspendedUntilMs;
                  }
                  await updateDoc(reporterUserRef, userPatch).catch(() => undefined);

                  const pubRef = doc(db, 'public_profiles', report.reporterId);
                  const pubSnap = await getDoc(pubRef).catch(() => null);
                  if (pubSnap && pubSnap.exists()) {
                    await updateDoc(pubRef, {
                      trustScore: nextScore,
                      updatedAt: serverTimestamp(),
                    }).catch(() => undefined);
                  }
                }

                const maliciousMsg = isOrderReport
                  ? `您針對「${report.taskTitle || '校園互助'}」提交的檢舉經管理員審核後判定為惡意／不實檢舉，系統已恢復該訂單對話並扣除您 10 分信任指數。${
                      nextMaliciousCount >= 2
                        ? '\n因累計達 2 次以上惡意檢舉，您的檢舉功能已暫停使用 7 天。'
                        : ''
                    }${adminNote ? `\n管理員備註：${adminNote}` : ''}`
                  : `您針對任務「${report.taskTitle || '校園互助'}」提交的檢舉經管理員審核後判定為惡意／不實檢舉，系統已扣除您 10 分信任指數。${
                      nextMaliciousCount >= 2
                        ? '\n因累計達 2 次以上惡意檢舉，您的檢舉功能已暫停使用 7 天。'
                        : ''
                    }${adminNote ? `\n管理員備註：${adminNote}` : ''}`;
                const reporterWarnPayload: Record<string, unknown> = {
                  recipientUid: report.reporterId,
                  type: 'malicious_report_warning',
                  title: '惡意檢舉裁決與懲戒通知',
                  message: maliciousMsg.slice(0, 1000),
                  eventId: `notif_${report.id}_malicious`.slice(0, 128),
                  read: false,
                  createdAt: serverTimestamp(),
                };
                if (report.orderId && /^[a-zA-Z0-9_\-]+$/.test(report.orderId)) {
                  reporterWarnPayload.orderId = report.orderId;
                }
                if (report.taskId && /^[a-zA-Z0-9_\-]+$/.test(report.taskId)) {
                  reporterWarnPayload.taskId = report.taskId;
                }
                if (/^[a-zA-Z0-9_\-]+$/.test(report.id)) {
                  reporterWarnPayload.reportId = report.id;
                }
                await addDoc(collection(db, 'notifications'), reporterWarnPayload).catch(
                  () => undefined
                );
              }
            } else {
              // Standard dismissal: Only notify reporter privately; NEVER notify reported target on dismissal
              if (report.reporterId && /^[a-zA-Z0-9_\-]+$/.test(report.reporterId)) {
                const dismissMsg = isOrderReport
                  ? `您針對「${report.taskTitle || '校園互助'}」提交的案件經管理員檢視後未構成明確違規，系統已恢復雙方對話並開放「無責取消訂單」選項（雙方皆不扣分）。`
                  : `您針對任務「${report.taskTitle || '校園互助'}」提交的檢舉經管理員檢視後未構成明確違規，感謝您協助維護政大校園互助環境。`;
                const reporterNotifPayload: Record<string, unknown> = {
                  recipientUid: report.reporterId,
                  type: 'report_resolved',
                  title: '案件審核結案通知',
                  message: dismissMsg.slice(0, 1000),
                  eventId: `notif_${report.id}_reporter`.slice(0, 128),
                  read: false,
                  createdAt: serverTimestamp(),
                };
                if (report.orderId && /^[a-zA-Z0-9_\-]+$/.test(report.orderId)) {
                  reporterNotifPayload.orderId = report.orderId;
                }
                if (report.taskId && /^[a-zA-Z0-9_\-]+$/.test(report.taskId)) {
                  reporterNotifPayload.taskId = report.taskId;
                }
                if (/^[a-zA-Z0-9_\-]+$/.test(report.id)) {
                  reporterNotifPayload.reportId = report.id;
                }
                await addDoc(collection(db, 'notifications'), reporterNotifPayload).catch(
                  () => undefined
                );
              }
            }
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `reports/${report.id}`);
        return;
      }
    } else {
      // Dev demo fallback
      setLocalReports((prev) =>
        prev.map((r) =>
          r.id === report.id
            ? {
                ...r,
                status: decision,
                aiSummary,
                adminNote,
                reviewedBy: currentUser.nccuEmail,
                reviewedAtMs: Date.now(),
              }
            : r
        )
      );

      if (isSexChangeReq) {
        if (decision === 'confirmed_violation' && parsedTargetSex) {
          if (report.reportedUserId === currentUser.id) {
            setCurrentUser((prev) => ({
              ...prev,
              biologicalSex: parsedTargetSex,
              gender: parsedTargetSex,
            }));
          }
        }
      } else {
        const localOrd = report.orderId
          ? localOrders.find((o) => o.id === report.orderId)
          : undefined;
        const isOrderReport = Boolean(report.orderId);
        const pausedMs =
          typeof localOrd?.frozenAtMs === 'number'
            ? Math.max(0, Date.now() - localOrd.frozenAtMs)
            : 0;

        if (decision === 'confirmed_violation') {
          if (localOrd) {
            handleLocalUpdateOrder(localOrd.id, {
              status: 'terminated_violation',
              canNoFaultCancel: false,
            });
            if (report.reportedUserId === localOrd.accepterUid) {
              setLocalPosts((prev) =>
                prev.map((p) => {
                  if (p.id !== localOrd.taskId) return p;
                  const maxQ = p.totalQuota ?? 1;
                  const nextQ = Math.min(maxQ, (p.remainingQuota ?? 0) + 1);
                  return {
                    ...p,
                    remainingQuota: nextQ,
                    status: p.status === 'closed' ? 'open' : p.status,
                    expireAtMs:
                      p.expireAtMs && pausedMs > 0 ? p.expireAtMs + pausedMs : p.expireAtMs,
                  };
                })
              );
            }
          } else if (!report.orderId && report.taskId) {
            setLocalPosts((prev) =>
              prev.map((p) => (p.id === report.taskId ? { ...p, status: 'cancelled' } : p))
            );
          }

          const newNotifs: NotificationItem[] = [];
          if (report.reportedUserId) {
            newNotifs.push({
              id: `notif_${report.id}_target`,
              eventId: `notif_${report.id}_target`,
              recipientUid: report.reportedUserId,
              type: 'violation_confirmed',
              title: '違規裁決與懲戒通知',
              message: isOrderReport
                ? `您在任務「${report.taskTitle || '校園互助'}」中因「${getDisputeCategoryLabel(
                    report.reasonCategory
                  )}」確認違規，系統已終止該訂單並扣除 10 分信任指數。`
                : `您發佈的任務「${report.taskTitle || '校園互助'}」因「${getDisputeCategoryLabel(
                    report.reasonCategory
                  )}」確認違規，系統已下架該則任務並扣除 10 分信任指數。`,
              orderId: report.orderId,
              taskId: report.taskId,
              reportId: report.id,
              read: false,
              createdAtMs: Date.now(),
            });
          }
          if (report.reporterId) {
            newNotifs.push({
              id: `notif_${report.id}_reporter`,
              eventId: `notif_${report.id}_reporter`,
              recipientUid: report.reporterId,
              type: 'report_resolved',
              title: '檢舉案件已裁決成立',
              message: isOrderReport
                ? `您針對「${report.taskTitle || '校園互助'}」提交的檢舉已裁決違規，訂單已終止。`
                : `您針對任務「${report.taskTitle || '校園互助'}」提交的檢舉已確認違規，系統已下架該則任務。`,
              orderId: report.orderId,
              taskId: report.taskId,
              reportId: report.id,
              read: false,
              createdAtMs: Date.now(),
            });
          }
          if (newNotifs.length > 0) {
            setLocalNotifications((prev) => [...newNotifs, ...prev]);
          }
        } else {
          if (localOrd) {
            const dismissedField =
              report.reporterId === localOrd.creatorUid
                ? { creatorReportDismissed: true }
                : { accepterReportDismissed: true };
            const restoredStatus: OrderItem['status'] =
              localOrd.preReportStatus === 'completed' ||
              localOrd.preReportStatus === 'pending_approval' ||
              localOrd.preReportStatus === 'pending_confirm'
                ? localOrd.preReportStatus
                : 'in_progress';
            const hasPaidConfirmed = Boolean(
              localOrd.creatorPaidConfirmed || localOrd.accepterPaidConfirmed
            );
            handleLocalUpdateOrder(localOrd.id, {
              status: restoredStatus,
              canNoFaultCancel: restoredStatus === 'in_progress' && !hasPaidConfirmed,
              safetyCheckResumed: true,
              ...dismissedField,
              taskExpireAt:
                localOrd.taskExpireAt && pausedMs > 0
                  ? localOrd.taskExpireAt + pausedMs
                  : localOrd.taskExpireAt,
            });
            if (pausedMs > 0) {
              setLocalPosts((prev) =>
                prev.map((p) =>
                  p.id === localOrd.taskId && p.expireAtMs
                    ? { ...p, expireAtMs: p.expireAtMs + pausedMs }
                    : p
                )
              );
            }
            const sysMsg: OrderMessage = {
              id: `msg_${Date.now()}_sys`,
              text: '✅ 系統確認完畢，對話已恢復',
              senderUid: 'system',
              senderName: '系統通知',
              createdAtMs: Date.now(),
              timestampText: new Date().toLocaleTimeString('zh-TW', {
                hour: '2-digit',
                minute: '2-digit',
              }),
            };
            setLocalOrderMessagesMap((prev) => ({
              ...prev,
              [localOrd.id]: [...(prev[localOrd.id] || []), sysMsg],
            }));
          }

          if (decision === 'malicious_report') {
            const nextMaliciousCount = (currentUser.maliciousReportCount ?? 0) + 1;
            const suspendedUntil =
              nextMaliciousCount >= 2 ? Date.now() + 7 * 24 * 60 * 60 * 1000 : undefined;
            if (report.reporterId === currentUser.id) {
              setCurrentUser((prev) => ({
                ...prev,
                maliciousReportCount: nextMaliciousCount,
                reportSuspendedUntil: suspendedUntil ?? prev.reportSuspendedUntil,
                trustScore: Math.max(0, prev.trustScore - 10),
              }));
            }
            if (report.reporterId) {
              setLocalNotifications((prev) => [
                {
                  id: `notif_${report.id}_malicious`,
                  eventId: `notif_${report.id}_malicious`,
                  recipientUid: report.reporterId,
                  type: 'malicious_report_warning',
                  title: '惡意檢舉裁決與懲戒通知',
                  message: (isOrderReport
                    ? `您針對「${report.taskTitle || '校園互助'}」提交的檢舉經審核判定為惡意檢舉，對話已恢復並扣除您 10 分信任指數。`
                    : `您針對任務「${report.taskTitle || '校園互助'}」提交的檢舉經審核判定為惡意／不實檢舉，系統已扣除您 10 分信任指數。`) +
                    (nextMaliciousCount >= 2
                      ? '\n因累計達 2 次以上惡意檢舉，您的檢舉功能已暫停使用 7 天。'
                      : ''),
                  orderId: report.orderId,
                  taskId: report.taskId,
                  reportId: report.id,
                  read: false,
                  createdAtMs: Date.now(),
                },
                ...prev,
              ]);
            }
          } else if (report.reporterId) {
            setLocalNotifications((prev) => [
              {
                id: `notif_${report.id}_reporter`,
                eventId: `notif_${report.id}_reporter`,
                recipientUid: report.reporterId,
                type: 'report_resolved',
                title: 'ℹ️ 案件審核結案通知',
                message: isOrderReport
                  ? `您針對「${report.taskTitle || '校園互助'}」提交的案件經審核未構成明確違規，對話已恢復並開放「無責取消訂單」。`
                  : `您針對任務「${report.taskTitle || '校園互助'}」提交的檢舉經管理員檢視後未構成明確違規，感謝您協助維護政大校園互助環境。`,
                orderId: report.orderId,
                taskId: report.taskId,
                reportId: report.id,
                read: false,
                createdAtMs: Date.now(),
              },
              ...prev,
            ]);
          }
        }
      }
    }

    if (isSexChangeReq) {
      showToast(
        decision === 'confirmed_violation'
          ? lang === 'zh'
            ? '已核准生理性別變更申請並更新該帳號資料。'
            : 'Biological sex change approved.'
          : lang === 'zh'
            ? '已駁回該筆生理性別變更申請。'
            : 'Biological sex change request rejected.'
      );
      return;
    }

    const hasOrder = Boolean(report.orderId);
    showToast(
      decision === 'confirmed_violation'
        ? hasOrder
          ? lang === 'zh'
            ? '已確認違規：扣除 10 分信任指數、終止訂單並發送裁決通知。'
            : 'Violation confirmed: -10 trust pts, order terminated & notices sent.'
          : lang === 'zh'
            ? '已確認違規：已下架違規任務、扣除發布者 10 分信任指數並發送通知。'
            : 'Violation confirmed: task delisted, -10 trust pts & notices sent.'
        : decision === 'malicious_report'
          ? hasOrder
            ? lang === 'zh'
              ? '已判定為惡意檢舉：恢復對話、扣除檢舉者 10 分並累計違規次數。'
              : 'Flagged as malicious report: chat resumed & -10 trust pts applied to reporter.'
            : lang === 'zh'
              ? '已判定為惡意檢舉：扣除檢舉者 10 分信任指數並累計違規次數。'
              : 'Flagged as malicious report: -10 trust pts applied to reporter.'
          : hasOrder
            ? lang === 'zh'
              ? '已駁回檢舉：對話已恢復並開放雙方「無責取消訂單」。'
              : 'Report dismissed: chat resumed with no-fault cancel enabled.'
            : lang === 'zh'
              ? '已駁回檢舉：已結案並發送審核結果通知。'
              : 'Task report dismissed and closed.'
    );
  };

  // Submit Direct Feedback / Support Ticket to Firestore `feedbacks`
  const handleSubmitFeedback = async (
    category: FeedbackCategory,
    content: string
  ): Promise<boolean> => {
    const cleanContent = content.trim().slice(0, 2000);
    if (!cleanContent) return false;
    const myNick = (currentUser.nickname || currentUser.name).slice(0, 64);

    if (isFirebaseVerified && firebaseUser) {
      try {
        await addDoc(collection(db, 'feedbacks'), {
          uid: firebaseUser.uid,
          email: (firebaseUser.email || currentUser.nccuEmail).slice(0, 128),
          nickname: myNick,
          category,
          content: cleanContent,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'feedbacks');
        return false;
      }
    } else {
      const localItem: FeedbackItem = {
        id: `fb_${Date.now()}`,
        uid: currentUser.id,
        email: currentUser.nccuEmail,
        nickname: myNick,
        category,
        content: cleanContent,
        status: 'pending',
        createdAt: new Date().toLocaleDateString('zh-TW'),
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
      setLocalFeedbacks((prev) => [localItem, ...prev]);
    }

    showToast(
      lang === 'zh'
        ? '意見回饋已送出至管理員後台，感謝您的協助！'
        : 'Feedback submitted to admin console!'
    );
    return true;
  };

  // Admin Reply / Status Update on Feedback Ticket
  const handleAdminReplyFeedback = async (
    feedback: FeedbackItem,
    status: FeedbackStatus,
    adminReply: string
  ) => {
    if (!isAdminUser) return;
    const cleanReply = adminReply.trim().slice(0, 1000);

    if (isFirebaseVerified && firebaseUser) {
      try {
        const patch: Record<string, unknown> = {
          status,
          reviewedBy: (firebaseUser.email || currentUser.nccuEmail).slice(0, 128),
          reviewedAtMs: Date.now(),
          updatedAt: serverTimestamp(),
        };
        if (cleanReply) {
          patch.adminReply = cleanReply;
        }
        await updateDoc(doc(db, 'feedbacks', feedback.id), patch);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `feedbacks/${feedback.id}`);
        return;
      }
    } else {
      setLocalFeedbacks((prev) =>
        prev.map((f) =>
          f.id === feedback.id
            ? {
                ...f,
                status,
                adminReply: cleanReply || f.adminReply,
                reviewedBy: currentUser.nccuEmail,
                reviewedAtMs: Date.now(),
                updatedAtMs: Date.now(),
              }
            : f
        )
      );
    }

    showToast(
      lang === 'zh'
        ? status === 'resolved'
          ? '已回覆並結案該筆意見回饋。'
          : '已將該筆回饋標記為處理中。'
        : 'Feedback ticket updated.'
    );
  };

  // Site-wide AI Moderation Penalty (-5 Trust Score) + Per-Event Timestamped Record + Warning Modal
  const handleRecordAiModerationPenalty = async (reason: string, contextLabel: string) => {
    triggerHaptic('warning');
    const prevTrust = currentUser.trustScore ?? 90;
    const actualDeducted = Math.min(5, Math.max(0, prevTrust));
    const nextPenalty = Math.min(1000, (currentUser.moderationPenaltyPoints ?? 0) + actualDeducted);
    const nextTrust = Math.max(0, prevTrust - actualDeducted);
    const nowMs = Date.now();
    const cleanReason = (reason || '內容違反校園安全規範').slice(0, 500);
    const cleanContext = (contextLabel || '安全審查').slice(0, 100);
    let createdPenaltyId: string | undefined;

    setCurrentUser((prev) => ({
      ...prev,
      moderationPenaltyPoints: nextPenalty,
      trustScore: nextTrust,
    }));

    if (actualDeducted >= 1) {
      if (isFirebaseVerified && firebaseUser) {
        try {
          const penRef = await addDoc(collection(db, 'moderation_penalties'), {
            uid: firebaseUser.uid,
            reason: cleanReason,
            contextLabel: cleanContext,
            points: actualDeducted,
            appealed: false,
            restored: false,
            createdAtMs: nowMs,
            createdAt: serverTimestamp(),
          });
          createdPenaltyId = penRef.id;
        } catch {
          // non-fatal; local record still tracks fallback if needed
        }
      } else {
        createdPenaltyId = `modpen_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;
        setLocalModerationPenalties((prev) => [
          {
            id: createdPenaltyId!,
            uid: currentUser.id,
            reason: cleanReason,
            contextLabel: cleanContext,
            points: actualDeducted,
            appealed: false,
            restored: false,
            createdAtMs: nowMs,
          },
          ...prev,
        ]);
      }
    }

    if (isFirebaseVerified && firebaseUser && userDocExists) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          moderationPenaltyPoints: nextPenalty,
          trustScore: nextTrust,
          updatedAt: serverTimestamp(),
        });
        firestoreUserPenaltyRef.current = nextPenalty;
        await updateDoc(doc(db, 'public_profiles', firebaseUser.uid), {
          trustScore: nextTrust,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      } catch {
        // fallback sync handled by effect
      }
    }

    setAiModerationAlert({
      isOpen: true,
      reason: cleanReason,
      contextLabel: cleanContext,
      deductedPoints: actualDeducted,
      penaltyEventId: createdPenaltyId,
    });
  };

  // Submit AI Moderation Appeal to Admin Feedback Queue
  const handleSubmitAiAppeal = async (appealMessage: string, originalReason: string) => {
    const myNick = (currentUser.nickname || currentUser.name).slice(0, 64);
    const penaltyPts =
      typeof aiModerationAlert.deductedPoints === 'number' && aiModerationAlert.deductedPoints >= 0
        ? aiModerationAlert.deductedPoints
        : 5;
    const penaltyEventId = aiModerationAlert.penaltyEventId;
    const composedContent = `[安全審查違規上訴 - ${aiModerationAlert.contextLabel || '內容審核'}]\n違規原因：${originalReason}\n上訴說明：${appealMessage}`.slice(
      0,
      2000
    );

    if (isFirebaseVerified && firebaseUser) {
      try {
        const fbRef = await addDoc(collection(db, 'feedbacks'), {
          uid: firebaseUser.uid,
          email: (firebaseUser.email || currentUser.nccuEmail).slice(0, 128),
          nickname: myNick,
          category: 'appeal',
          content: composedContent,
          penaltyPoints: penaltyPts,
          appealRestored: false,
          ...(penaltyEventId ? { penaltyEventId } : {}),
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (penaltyEventId) {
          await updateDoc(doc(db, 'moderation_penalties', penaltyEventId), {
            appealed: true,
            appealFeedbackId: fbRef.id,
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'feedbacks');
        return;
      }
    } else {
      const fbId = `appeal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const localItem: FeedbackItem = {
        id: fbId,
        uid: currentUser.id,
        email: currentUser.nccuEmail,
        nickname: myNick,
        category: 'appeal',
        content: composedContent,
        penaltyPoints: penaltyPts,
        appealRestored: false,
        ...(penaltyEventId ? { penaltyEventId } : {}),
        status: 'pending',
        createdAt: new Date().toLocaleString('zh-TW', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }),
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
      setLocalFeedbacks((prev) => [localItem, ...prev]);
      if (penaltyEventId) {
        setLocalModerationPenalties((prev) =>
          prev.map((p) =>
            p.id === penaltyEventId ? { ...p, appealed: true, appealFeedbackId: fbId } : p
          )
        );
      }
    }

    showToast(
      lang === 'zh'
        ? '上訴案件已送交管理員人工覆核！'
        : 'Appeal submitted to Admins for review!'
    );
  };

  // Submit Individual Violation Penalty Appeal from Score History (-5 AI / -10 Violation)
  const handleSubmitPenaltyAppeal = async ({
    penaltyEventId,
    reportId,
    points,
    title,
    explanation,
    evidenceUrl,
  }: {
    penaltyEventId?: string;
    reportId?: string;
    points: number;
    title: string;
    explanation: string;
    evidenceUrl?: string;
  }): Promise<boolean> => {
    const cleanExp = explanation.trim();
    if (!cleanExp) return false;
    const myNick = (currentUser.nickname || currentUser.name).slice(0, 64);
    const cleanEvidence =
      evidenceUrl && evidenceUrl.length <= 240000 ? evidenceUrl : undefined;
    const composedContent = `[信任分數扣分上訴 - ${title} (-${points} 分)]\n上訴說明：${cleanExp}`.slice(
      0,
      2000
    );

    if (isFirebaseVerified && firebaseUser) {
      try {
        const fbRef = await addDoc(collection(db, 'feedbacks'), {
          uid: firebaseUser.uid,
          email: (firebaseUser.email || currentUser.nccuEmail).slice(0, 128),
          nickname: myNick,
          category: 'appeal',
          content: composedContent,
          penaltyPoints: Math.max(1, Math.min(100, points)),
          appealRestored: false,
          ...(penaltyEventId ? { penaltyEventId } : {}),
          ...(reportId ? { reportId } : {}),
          ...(cleanEvidence ? { evidenceUrl: cleanEvidence } : {}),
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (penaltyEventId) {
          await updateDoc(doc(db, 'moderation_penalties', penaltyEventId), {
            appealed: true,
            appealFeedbackId: fbRef.id,
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'feedbacks');
        return false;
      }
    } else {
      const fbId = `appeal_pen_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const localItem: FeedbackItem = {
        id: fbId,
        uid: currentUser.id,
        email: currentUser.nccuEmail,
        nickname: myNick,
        category: 'appeal',
        content: composedContent,
        penaltyPoints: Math.max(1, Math.min(100, points)),
        appealRestored: false,
        ...(penaltyEventId ? { penaltyEventId } : {}),
        ...(reportId ? { reportId } : {}),
        ...(cleanEvidence ? { evidenceUrl: cleanEvidence } : {}),
        status: 'pending',
        createdAt: new Date().toLocaleString('zh-TW', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }),
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
      setLocalFeedbacks((prev) => [localItem, ...prev]);
      if (penaltyEventId) {
        setLocalModerationPenalties((prev) =>
          prev.map((p) =>
            p.id === penaltyEventId ? { ...p, appealed: true, appealFeedbackId: fbId } : p
          )
        );
      }
    }

    showToast(
      lang === 'zh'
        ? '扣分上訴已送交管理員人工審核！'
        : 'Penalty appeal submitted to Admins!'
    );
    return true;
  };

  // Submit 1–3★ Low-Rating Review Appeal (with optional screenshot evidence)
  const handleSubmitReviewAppeal = async ({
    review,
    explanation,
    evidenceUrl,
  }: {
    review: ReviewItem;
    explanation: string;
    evidenceUrl?: string;
  }): Promise<boolean> => {
    const cleanExp = explanation.trim();
    if (!cleanExp) return false;
    const myNick = (currentUser.nickname || currentUser.name).slice(0, 64);
    const restorePts = Math.max(1, Math.abs(review.scoreDelta || 1));
    const cleanEvidence =
      evidenceUrl && evidenceUrl.length <= 240000 ? evidenceUrl : undefined;
    const composedContent = `[低星評價上訴 - ★${review.rating} (${review.taskTitle || '校園互助'})]\n評價者：${review.reviewerName}\n原評價內容：${review.comment || '（無文字評論）'}\n扣分幅度：-${restorePts} 分\n上訴說明：${cleanExp}`.slice(
      0,
      2000
    );

    if (isFirebaseVerified && firebaseUser) {
      try {
        await addDoc(collection(db, 'feedbacks'), {
          uid: firebaseUser.uid,
          email: (firebaseUser.email || currentUser.nccuEmail).slice(0, 128),
          nickname: myNick,
          category: 'review_appeal',
          content: composedContent,
          penaltyPoints: restorePts,
          appealRestored: false,
          reviewId: review.id,
          ...(review.orderId ? { orderId: review.orderId } : {}),
          ...(cleanEvidence ? { evidenceUrl: cleanEvidence } : {}),
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'feedbacks');
        return false;
      }
    } else {
      const localItem: FeedbackItem = {
        id: `rev_appeal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        uid: currentUser.id,
        email: currentUser.nccuEmail,
        nickname: myNick,
        category: 'review_appeal',
        content: composedContent,
        penaltyPoints: restorePts,
        appealRestored: false,
        reviewId: review.id,
        orderId: review.orderId,
        ...(cleanEvidence ? { evidenceUrl: cleanEvidence } : {}),
        status: 'pending',
        createdAt: new Date().toLocaleString('zh-TW', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }),
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
      setLocalFeedbacks((prev) => [localItem, ...prev]);
    }

    showToast(
      lang === 'zh'
        ? '評價上訴已送交管理員審核！'
        : 'Review appeal submitted to Admins!'
    );
    return true;
  };

  // Admin Approves AI / Violation / Review Appeal & Restores Deducted Trust Score + Unlocks < 60 Restrictions
  const handleAdminApproveAppeal = async (feedback: FeedbackItem, adminReply: string) => {
    if (!isAdminUser || feedback.appealRestored) return;
    const isReviewAppeal = feedback.category === 'review_appeal';
    const isReportAppeal = Boolean(feedback.reportId);
    const restorePoints =
      typeof feedback.penaltyPoints === 'number' && feedback.penaltyPoints >= 0
        ? feedback.penaltyPoints
        : isReviewAppeal
          ? 1
          : 5;
    const cleanReply = (
      adminReply.trim() ||
      (isReviewAppeal
        ? lang === 'zh'
          ? `管理員核准評價上訴，已撤銷該筆低星評價扣分並恢復 +${restorePoints} 分信任指數。`
          : `Review appeal approved by Admin. Restored +${restorePoints} Trust Score.`
        : lang === 'zh'
          ? `管理員核准上訴，已恢復信任分數（+${restorePoints} 分）。`
          : `Approved by Admin. Restored +${restorePoints} Trust Score.`)
    ).slice(0, 1000);
    const reviewerEmail = (firebaseUser?.email || currentUser.nccuEmail).slice(0, 128);
    const notifTitle = isReviewAppeal
      ? lang === 'zh'
        ? '管理員核准評價上訴，已恢復信任分數'
        : 'Review Appeal Approved — Trust Score Restored'
      : lang === 'zh'
        ? '管理員核准上訴，已恢復信任分數'
        : 'Appeal Approved — Trust Score Restored';

    if (isFirebaseVerified && firebaseUser) {
      try {
        await updateDoc(doc(db, 'feedbacks', feedback.id), {
          status: 'resolved',
          appealRestored: true,
          adminReply: cleanReply,
          reviewedBy: reviewerEmail,
          reviewedAtMs: Date.now(),
          updatedAt: serverTimestamp(),
        });

        if (feedback.penaltyEventId) {
          await updateDoc(doc(db, 'moderation_penalties', feedback.penaltyEventId), {
            appealed: true,
            restored: true,
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        }

        const targetUserRef = doc(db, 'users', feedback.uid);
        const targetSnap = await getDoc(targetUserRef);
        if (targetSnap.exists()) {
          const ud = targetSnap.data();
          const curPenalty =
            typeof ud.moderationPenaltyPoints === 'number' ? ud.moderationPenaltyPoints : 0;
          const shouldReduceModPenalty = !isReviewAppeal && !isReportAppeal;
          const nextPenalty = shouldReduceModPenalty
            ? Math.max(0, curPenalty - restorePoints)
            : curPenalty;
          const curTrust = typeof ud.trustScore === 'number' ? ud.trustScore : 90;
          const nextTrust = Math.min(100, curTrust + restorePoints);

          const userUpdatePayload: Record<string, unknown> = {
            trustScore: nextTrust,
            updatedAt: serverTimestamp(),
          };
          if (shouldReduceModPenalty) {
            userUpdatePayload.moderationPenaltyPoints = nextPenalty;
          }
          await updateDoc(targetUserRef, userUpdatePayload);

          if (feedback.uid === firebaseUser.uid || feedback.uid === currentUser.id) {
            if (shouldReduceModPenalty) {
              firestoreUserPenaltyRef.current = nextPenalty;
            }
            setCurrentUser((prev) => ({
              ...prev,
              ...(shouldReduceModPenalty ? { moderationPenaltyPoints: nextPenalty } : {}),
              trustScore: nextTrust,
            }));
          }

          try {
            await updateDoc(doc(db, 'public_profiles', feedback.uid), {
              trustScore: nextTrust,
              updatedAt: serverTimestamp(),
            });
          } catch {
            // ignore if public_profiles doc does not exist yet
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `feedbacks/${feedback.id}`);
        return;
      }

      try {
        await addDoc(collection(db, 'notifications'), {
          recipientUid: feedback.uid,
          type: 'system',
          title: notifTitle.slice(0, 120),
          message: cleanReply,
          eventId: `appeal_restored_${feedback.id}`.slice(0, 128),
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // non-fatal notification write; derived notification in local inbox ensures delivery
      }
    } else {
      setLocalFeedbacks((prev) =>
        prev.map((f) =>
          f.id === feedback.id
            ? {
                ...f,
                status: 'resolved',
                appealRestored: true,
                adminReply: cleanReply,
                reviewedBy: reviewerEmail,
                reviewedAtMs: Date.now(),
                updatedAtMs: Date.now(),
              }
            : f
        )
      );
      if (feedback.penaltyEventId) {
        setLocalModerationPenalties((prev) =>
          prev.map((p) =>
            p.id === feedback.penaltyEventId
              ? { ...p, appealed: true, restored: true, updatedAtMs: Date.now() }
              : p
          )
        );
      }
      if (feedback.uid === currentUser.id) {
        const shouldReduceModPenalty = !isReviewAppeal && !isReportAppeal;
        setCurrentUser((prev) => ({
          ...prev,
          ...(shouldReduceModPenalty
            ? {
                moderationPenaltyPoints: Math.max(
                  0,
                  (prev.moderationPenaltyPoints ?? 0) - restorePoints
                ),
              }
            : {}),
          trustScore: Math.min(100, prev.trustScore + restorePoints),
        }));
      }
      setLocalNotifications((prev) => [
        {
          id: `notif_appeal_${feedback.id}_${Date.now()}`,
          eventId: `appeal_restored_${feedback.id}`.slice(0, 128),
          recipientUid: feedback.uid,
          type: 'system',
          categoryTab: 'system',
          subCategory: 'credit_score',
          title: notifTitle,
          message: cleanReply,
          read: false,
          createdAtMs: Date.now(),
        },
        ...prev,
      ]);
    }

    showToast(
      lang === 'zh'
        ? `已核准上訴並恢復該用戶 +${restorePoints} 分信任指數！`
        : `Appeal approved! Restored +${restorePoints} Trust Score.`
    );
  };

  // No-Fault Cancellation after dismissed review (blocked once payment confirmed or task continued)
  const handleNoFaultCancelOrder = async (order: OrderItem) => {
    if (order.status !== 'in_progress' || !order.canNoFaultCancel) return;
    if (order.creatorPaidConfirmed || order.accepterPaidConfirmed) {
      showToast(
        lang === 'zh'
          ? '已進入付款／履約階段，嚴禁使用無責取消；若有爭議請直接檢舉！'
          : 'No-fault cancellation is strictly disabled after payment confirmation.'
      );
      return;
    }
    const cancelNoticeText =
      '訂單已透過「無責取消」結束（雙方皆不扣信任指數），任務名額已自動釋出回大廳。';
    const nowMs = Date.now();

    if (isFirestoreOrder(order) && firebaseUser) {
      try {
        // Post message BEFORE marking order cancelled (firestore.rules locks messages once cancelled)
        await addDoc(collection(db, 'orders', order.id, 'messages'), {
          text: cancelNoticeText,
          senderUid: firebaseUser.uid,
          senderName: currentUser.nickname || currentUser.name,
          createdAt: serverTimestamp(),
        });

        await updateDoc(doc(db, 'orders', order.id), {
          status: 'cancelled',
          canNoFaultCancel: false,
          noFaultCancelledByUid: firebaseUser.uid,
          lastMessageText: cancelNoticeText.slice(0, 200),
          lastMessageSenderUid: firebaseUser.uid,
          lastMessageAtMs: nowMs,
          updatedAt: serverTimestamp(),
        });

        if (firestoreTaskIdSet.has(order.taskId)) {
          await runTransaction(db, async (tx) => {
            const taskRef = doc(db, 'tasks', order.taskId);
            const taskSnap = await tx.get(taskRef);
            if (!taskSnap.exists()) return;
            const d = taskSnap.data();
            if (d.status === 'completed' || d.status === 'cancelled') return;
            const maxQuota = typeof d.totalQuota === 'number' ? d.totalQuota : 20;
            const curQty =
              typeof d.remainingQuantity === 'number'
                ? d.remainingQuantity
                : typeof d.quantity === 'number'
                  ? d.quantity
                  : 0;
            const nextQty = Math.min(maxQuota, curQty + 1);
            tx.update(taskRef, {
              quantity: nextQty,
              remainingQuantity: nextQty,
              status: d.status === 'closed' ? 'open' : d.status,
              updatedAt: serverTimestamp(),
            });
          });
        } else {
          upsertLocalPost(order.taskId, (p) => {
            const maxQ = p.totalQuota ?? 1;
            const nextQ = Math.min(maxQ, (p.remainingQuota ?? 0) + 1);
            return {
              ...p,
              remainingQuota: nextQ,
              status: p.status === 'closed' ? 'open' : p.status,
            };
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
        return;
      }
    } else {
      handleLocalSendMessage(order.id, cancelNoticeText);
      handleLocalUpdateOrder(order.id, {
        status: 'cancelled',
        canNoFaultCancel: false,
        noFaultCancelledByUid: currentUser.id,
      });
      upsertLocalPost(order.taskId, (p) => {
        const maxQ = p.totalQuota ?? 1;
        const nextQ = Math.min(maxQ, (p.remainingQuota ?? 0) + 1);
        return {
          ...p,
          remainingQuota: nextQ,
          status: p.status === 'closed' ? 'open' : p.status,
        };
      });
    }

    showToast(
      lang === 'zh'
        ? '已完成無責取消（雙方皆不扣分），原任務名額已自動釋出回大廳！'
        : 'Order cancelled with zero trust penalty; task spot released to Feed!'
    );
  };

  // Creator adjusts price or extends deadline from inside ChatRoomModal `•••` sheet
  const handleAdjustOrderDeal = async (
    order: OrderItem,
    nextPriceInput: number,
    extendMinutes: number
  ) => {
    if (order.creatorUid !== currentUser.id) return;
    if (
      order.status === 'completed' ||
      order.status === 'cancelled' ||
      order.status === 'terminated_violation' ||
      order.status === 'under_review' ||
      order.status === 'reported'
    ) {
      return;
    }

    const clampedPrice = Math.max(0, Math.min(100000, Math.round(nextPriceInput)));
    const nextMethod =
      clampedPrice === 0
        ? 'free_aid'
        : order.paymentMethod === 'free_aid'
          ? 'cash_meetup'
          : normalizeFirestorePaymentMethod(order.paymentMethod);
    const nextDirection: PaymentDirection =
      clampedPrice === 0
        ? 'free'
        : order.paymentDirection && order.paymentDirection !== 'free'
          ? order.paymentDirection
          : 'accepter_pays';

    const nowMs = Date.now();
    const hasTimeExt = extendMinutes > 0;
    const baseExpire = order.taskExpireAt && order.taskExpireAt > nowMs ? order.taskExpireAt : nowMs;
    const nextExpireAt = hasTimeExt ? baseExpire + extendMinutes * 60000 : order.taskExpireAt;

    const changes: string[] = [];
    if (clampedPrice !== order.taskPrice) {
      changes.push(
        lang === 'zh'
          ? `金額調整為 ${clampedPrice === 0 ? '免費互助' : `NT$${clampedPrice}`}`
          : `price updated to ${clampedPrice === 0 ? 'Free Aid' : `NT$${clampedPrice}`}`
      );
    }
    if (hasTimeExt) {
      changes.push(
        lang === 'zh' ? `截止時間延長 +${extendMinutes} 分鐘` : `deadline extended +${extendMinutes}m`
      );
    }
    if (changes.length === 0) return;

    const noticeText = `［條件調整］發布者已更新任務條件：${changes.join('、')}。`;

    if (isFirestoreOrder(order) && firebaseUser) {
      try {
        const orderPatch: Record<string, unknown> = {
          taskPrice: clampedPrice,
          paymentMethod: nextMethod,
          paymentDirection: nextDirection,
          lastMessageText: noticeText.slice(0, 200),
          lastMessageSenderUid: firebaseUser.uid,
          lastMessageAtMs: nowMs,
          updatedAt: serverTimestamp(),
        };
        if (nextExpireAt) {
          orderPatch.taskExpireAt = nextExpireAt;
        }
        await updateDoc(doc(db, 'orders', order.id), orderPatch);

        await addDoc(collection(db, 'orders', order.id, 'messages'), {
          text: noticeText,
          senderUid: firebaseUser.uid,
          senderName: currentUser.nickname || currentUser.name,
          createdAt: serverTimestamp(),
        });

        if (firestoreTaskIdSet.has(order.taskId)) {
          const taskRef = doc(db, 'tasks', order.taskId);
          const taskSnap = await getDoc(taskRef);
          if (taskSnap.exists()) {
            const td = taskSnap.data();
            if (td.creatorUid === firebaseUser.uid && td.status !== 'completed' && td.status !== 'cancelled') {
              const taskPatch: Record<string, unknown> = {
                price: clampedPrice,
                paymentMethod: nextMethod,
                paymentDirection: nextDirection,
                updatedAt: serverTimestamp(),
              };
              if (nextDirection !== 'free') {
                taskPatch.payerRole = nextDirection === 'creator_pays' ? 'creator' : 'fulfiller';
              }
              if (hasTimeExt && nextExpireAt) {
                taskPatch.expireAt = nextExpireAt;
                taskPatch.remainingMinutes = Math.max(
                  1,
                  Math.min(10080, Math.round((nextExpireAt - nowMs) / 60000))
                );
              }
              await updateDoc(taskRef, taskPatch);
            }
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
        return;
      }
    } else {
      handleLocalUpdateOrder(order.id, {
        taskPrice: clampedPrice,
        paymentMethod: nextMethod,
        paymentDirection: nextDirection,
        ...(nextExpireAt ? { taskExpireAt: nextExpireAt } : {}),
      });
      handleLocalSendMessage(order.id, noticeText);
      upsertLocalPost(order.taskId, (p) => {
        const extendedRemainingMins =
          hasTimeExt && nextExpireAt
            ? Math.max(1, Math.min(10080, Math.round((nextExpireAt - nowMs) / 60000)))
            : undefined;
        return {
          ...p,
          rewardAmount: clampedPrice,
          escrowDeposit: clampedPrice,
          paymentMethod: nextMethod,
          paymentDirection: nextDirection,
          payerRole:
            nextDirection === 'free'
              ? undefined
              : nextDirection === 'creator_pays'
                ? 'creator'
                : 'fulfiller',
          ...(extendedRemainingMins !== undefined && nextExpireAt
            ? {
                expireAtMs: nextExpireAt,
                remainingMinutes: extendedRemainingMins,
                timeRemainingText: formatRemainingMinutes(extendedRemainingMins, lang),
                expiresAt: formatRemainingMinutes(extendedRemainingMins, lang),
              }
            : {}),
        };
      });
    }

    showToast(
      lang === 'zh'
        ? '已更新任務金額與截止時間，雙方聊天室已同步紀錄！'
        : 'Task price and deadline updated!'
    );
  };

  // Mark notifications read (Firestore docs + local synthesized items)
  const handleMarkNotificationRead = async (notificationId: string) => {
    const isRawDoc = rawNotifications.some((n) => n.id === notificationId);
    if (!isRawDoc) {
      setSeenNotifsByUid((prev) => {
        const cur = prev[currentUser.id] || [];
        if (cur.includes(notificationId)) return prev;
        return { ...prev, [currentUser.id]: [...cur, notificationId] };
      });
      return;
    }

    if (isFirebaseVerified && firebaseUser) {
      try {
        await updateDoc(doc(db, 'notifications', notificationId), { read: true });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
      }
    } else {
      setLocalNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
      );
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    const unreadRaw = rawNotifications.filter((n) => !n.read);
    const derivedIds = notifications
      .filter((n) => !rawNotifications.some((r) => r.id === n.id) && !n.read)
      .map((n) => n.id);

    if (derivedIds.length > 0) {
      setSeenNotifsByUid((prev) => {
        const merged = Array.from(new Set([...(prev[currentUser.id] || []), ...derivedIds]));
        return { ...prev, [currentUser.id]: merged };
      });
    }

    if (unreadRaw.length === 0) return;
    if (isFirebaseVerified && firebaseUser) {
      try {
        await Promise.all(
          unreadRaw.map((n) => updateDoc(doc(db, 'notifications', n.id), { read: true }))
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, 'notifications');
      }
    } else {
      setLocalNotifications((prev) =>
        prev.map((n) =>
          n.recipientUid === currentUser.id || (isAdminUser && n.recipientUid === 'admin_inbox')
            ? { ...n, read: true }
            : n
        )
      );
    }
  };

  // Campus Location update from FeedView / CampusMapView
  const handleUpdateLocation = (
    coords: Coordinates,
    areaLabel: string,
    zone: CampusZone,
    silent: boolean = false
  ) => {
    setCurrentZone(zone);
    setCurrentUser((prev) => ({
      ...prev,
      currentCoordinates: coords,
      zone,
    }));
    if (!silent) {
      showToast(
        lang === 'zh' ? `已更新目前位置：${areaLabel}` : `Location updated: ${areaLabel}`
      );
    }
  };

  // Quick Task Management (ProfileView): +NT$10 Boost
  const handleAddReward = async (postId: string, delta: number) => {
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    const nextReward = post.rewardAmount + delta;
    const nextMethod =
      post.paymentMethod === 'free_aid'
        ? 'cash_meetup'
        : normalizeFirestorePaymentMethod(post.paymentMethod);

    if (isFirebaseVerified && firebaseUser && firestoreTaskIdSet.has(postId)) {
      try {
        await updateDoc(doc(db, 'tasks', postId), {
          price: nextReward,
          paymentMethod: nextMethod,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `tasks/${postId}`);
      }
    } else {
      upsertLocalPost(postId, (p) => ({
        ...p,
        rewardAmount: nextReward,
        escrowDeposit: nextReward,
        paymentMethod: nextMethod,
        payerRole: p.payerRole || 'fulfiller',
      }));
    }

    showToast(
      lang === 'zh'
        ? `已加價 +NT$${delta}！大廳卡片金額已即時更新。`
        : `Boosted reward by +NT$${delta}!`
    );
  };

  // Quick Task Management (ProfileView): +30m Extend
  const handleExtendTime = async (postId: string, minutes: number) => {
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    const now = Date.now();
    const baseMs = post.expireAtMs && post.expireAtMs > now ? post.expireAtMs : now;
    const nextExpireAt = baseMs + minutes * 60000;
    const nextMins = Math.max(1, Math.min(10080, Math.round((nextExpireAt - now) / 60000)));
    const shouldReopen =
      nextExpireAt > now &&
      (post.remainingQuota ?? 1) > 0 &&
      post.status !== 'completed' &&
      post.status !== 'cancelled';
    const nextStatus: PostStatus = shouldReopen ? 'open' : post.status;

    if (isFirebaseVerified && firebaseUser && firestoreTaskIdSet.has(postId)) {
      try {
        await updateDoc(doc(db, 'tasks', postId), {
          status: nextStatus,
          remainingMinutes: nextMins,
          expireAt: nextExpireAt,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `tasks/${postId}`);
      }
    } else {
      upsertLocalPost(postId, (p) => ({
        ...p,
        status: nextStatus,
        remainingMinutes: nextMins,
        expireAtMs: nextExpireAt,
        timeRemainingText: formatRemainingMinutes(nextMins, lang),
        expiresAt: formatRemainingMinutes(nextMins, lang),
      }));
    }

    showToast(
      lang === 'zh'
        ? `已延長有效時間 +${minutes} 分鐘！`
        : `Extended duration by +${minutes}m!`
    );
  };

  // Quick Task Management (ProfileView): One-click Republish
  const handleRepublishPost = async (postId: string) => {
    const nextExpireAt = Date.now() + 120 * 60000;

    if (isFirebaseVerified && firebaseUser && firestoreTaskIdSet.has(postId)) {
      try {
        await updateDoc(doc(db, 'tasks', postId), {
          status: 'open',
          remainingMinutes: 120,
          expireAt: nextExpireAt,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `tasks/${postId}`);
      }
    } else {
      upsertLocalPost(postId, (p) => ({
        ...p,
        status: 'open',
        remainingMinutes: 120,
        expireAtMs: nextExpireAt,
        timeRemainingText: formatRemainingMinutes(120, lang),
        expiresAt: formatRemainingMinutes(120, lang),
        createdAt: '剛剛重新上架',
      }));
    }

    showToast(
      lang === 'zh'
        ? '已一鍵重新上架！倒數計時重設為 2 小時並重新推流至大廳。'
        : 'Republished to Feed with fresh 2h timer!'
    );
  };

  // #12 Manual Remaining Quota Adjustment (ProfileView stepper -> 0 closes/delists, >0 reopens)
  const handleAdjustRemainingQuota = async (postId: string, nextRemainingRaw: number) => {
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    if (post.status === 'completed' || post.status === 'cancelled') return;

    const nextRemaining = Math.max(0, Math.min(999, Math.round(nextRemainingRaw)));
    const nextTotal = Math.max(post.totalQuota ?? 1, nextRemaining);
    const isNotExpired = !post.expireAtMs || post.expireAtMs > Date.now();
    const nextStatus: PostStatus =
      nextRemaining === 0
        ? 'closed'
        : post.status === 'closed' && isNotExpired
          ? 'open'
          : post.status;

    if (isFirebaseVerified && firebaseUser && firestoreTaskIdSet.has(postId)) {
      try {
        await updateDoc(doc(db, 'tasks', postId), {
          quantity: nextRemaining,
          remainingQuantity: nextRemaining,
          totalQuota: nextTotal,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `tasks/${postId}`);
        return;
      }
    } else {
      upsertLocalPost(postId, (p) => ({
        ...p,
        remainingQuota: nextRemaining,
        totalQuota: nextTotal,
        status: nextStatus,
      }));
    }

    if (nextRemaining === 0) {
      showToast(
        lang === 'zh'
          ? '剩餘數量已調整為 0，任務已自動結案並從大廳下架。'
          : 'Remaining quota set to 0. Task closed and delisted from Feed.'
      );
    } else if (post.status === 'closed' && nextStatus === 'open') {
      showToast(
        lang === 'zh'
          ? `剩餘數量已調整為 ${nextRemaining}，任務已重新開放於大廳！`
          : `Quota updated to ${nextRemaining}. Task reopened on Feed!`
      );
    } else {
      showToast(
        lang === 'zh'
          ? `已調整剩餘數量為 ${nextRemaining}`
          : `Remaining quota updated to ${nextRemaining}`
      );
    }
  };

  // Editable Profile Info handler (strictly blocks tampering with locked realName/email/biologicalSex)
  const handleUpdateProfile = (updates: Partial<UserProfile>) => {
    const {
      id: _id,
      nccuEmail: _email,
      realName: _realName,
      biologicalSex: _bioSex,
      gender: _gender,
      ...safeUpdates
    } = updates;
    const nextUser: UserProfile = {
      ...currentUser,
      ...safeUpdates,
    };
    setCurrentUser(nextUser);
    void syncUserToFirestore(nextUser);
    showToast(lang === 'zh' ? '個人資料已儲存並同步更新！' : 'Profile updated!');
  };

  const handleToggleAutoCalendarSync = (enabled: boolean) => {
    const nextUser: UserProfile = {
      ...currentUser,
      autoCalendarSync: enabled,
    };
    setCurrentUser(nextUser);
    void syncUserToFirestore(nextUser);
    showToast(
      enabled
        ? lang === 'zh'
          ? '已開啟本機行事曆同步，成立接單時將自動匯出 .ics 行程！'
          : 'Local calendar auto-sync enabled for confirmed orders!'
        : lang === 'zh'
          ? '已關閉本機行事曆自動同步'
          : 'Local calendar auto-sync disabled.'
    );
  };

  // Free-text Tutoring / Skills handlers
  const handleAddTutorSkill = (rawSkill: string) => {
    const skill = rawSkill.trim();
    if (!skill) return;
    if (currentUser.canTutorSubjects.includes(skill)) {
      showToast(lang === 'zh' ? `「${skill}」已在專長列表中` : `"${skill}" already added.`);
      return;
    }
    const nextUser: UserProfile = {
      ...currentUser,
      canTutorSubjects: [...currentUser.canTutorSubjects, skill],
    };
    setCurrentUser(nextUser);
    void syncUserToFirestore(nextUser);
    showToast(lang === 'zh' ? `已新增專長 / 輔導項目：${skill}` : `Added skill: ${skill}`);
  };

  const handleRemoveTutorSkill = (skill: string) => {
    const nextUser: UserProfile = {
      ...currentUser,
      canTutorSubjects: currentUser.canTutorSubjects.filter((s) => s !== skill),
    };
    setCurrentUser(nextUser);
    void syncUserToFirestore(nextUser);
    showToast(lang === 'zh' ? `已移除項目：${skill}` : `Removed skill: ${skill}`);
  };

  // Editable Followed Tags handlers
  const handleAddFollowedTag = (rawTag: string) => {
    const trimmed = rawTag.trim();
    if (!trimmed) return;
    const formatted = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
    if (currentUser.subscribedTags.includes(formatted)) {
      showToast(lang === 'zh' ? `已追蹤 ${formatted}` : `Already following ${formatted}`);
      return;
    }
    const nextUser: UserProfile = {
      ...currentUser,
      subscribedTags: [...currentUser.subscribedTags, formatted],
    };
    setCurrentUser(nextUser);
    void syncUserToFirestore(nextUser);
    showToast(
      lang === 'zh'
        ? `已追蹤 ${formatted}！首頁「追蹤推薦」已即時同步更新。`
        : `Following ${formatted}! Feed recommendations synced.`
    );
  };

  const handleRemoveFollowedTag = (tag: string) => {
    const nextUser: UserProfile = {
      ...currentUser,
      subscribedTags: currentUser.subscribedTags.filter((t) => t !== tag),
    };
    setCurrentUser(nextUser);
    void syncUserToFirestore(nextUser);
    showToast(lang === 'zh' ? `已移除追蹤標籤 ${tag}` : `Unfollowed ${tag}`);
  };

  // Task Bookmark Toggle (Synced across local state, localStorage, and Firestore users/{uid})
  const handleToggleBookmark = (postId: string) => {
    const existing = currentUser.bookmarkedTaskIds || [];
    const exists = existing.includes(postId);
    const nextBookmarked = exists
      ? existing.filter((id) => id !== postId)
      : [...existing, postId];

    const nextUser: UserProfile = {
      ...currentUser,
      bookmarkedTaskIds: nextBookmarked,
    };
    setCurrentUser(nextUser);

    if (isFirebaseVerified && firebaseUser) {
      updateDoc(doc(db, 'users', firebaseUser.uid), {
        bookmarkedTaskIds: nextBookmarked.slice(0, 200),
        updatedAt: serverTimestamp(),
      }).catch((error) => {
        handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      });
    }

    showToast(
      exists
        ? lang === 'zh'
          ? '已取消收藏任務'
          : 'Removed from bookmarks'
        : lang === 'zh'
          ? '已加入我的收藏'
          : 'Added to bookmarks'
    );
  };

  // Bidirectional User Blocking
  const handleBlockUser = async (targetUid: string, targetName?: string) => {
    if (!targetUid || targetUid === currentUser.id) return;
    const cleanName = (targetName || publicProfilesByUid[targetUid]?.nickname || '').trim().slice(0, 64);
    const nextBlocked = Array.from(new Set([...(currentUser.blockedUsers || []), targetUid])).slice(0, 200);
    setCurrentUser((prev) => ({ ...prev, blockedUsers: nextBlocked }));

    const sanitizedBlockId = `${currentUser.id}_${targetUid}`
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .slice(0, 128);

    setLocalBlocks((prev) => {
      if (prev.some((b) => b.blockerUid === currentUser.id && b.blockedUid === targetUid)) {
        return prev;
      }
      return [
        {
          id: sanitizedBlockId,
          blockerUid: currentUser.id,
          blockedUid: targetUid,
          blockedName: cleanName || undefined,
          createdAtMs: Date.now(),
        },
        ...prev,
      ];
    });

    if (isFirebaseVerified && firebaseUser && /^[a-zA-Z0-9_\-]+$/.test(targetUid)) {
      try {
        const blockDocRef = doc(db, 'user_blocks', sanitizedBlockId);
        await setDoc(blockDocRef, {
          blockerUid: firebaseUser.uid,
          blockedUid: targetUid,
          ...(cleanName ? { blockedName: cleanName } : {}),
          createdAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          blockedUsers: nextBlocked,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `user_blocks/${sanitizedBlockId}`);
      }
    }

    showToast(
      lang === 'zh'
        ? '已封鎖此用戶，雙方將無法互相檢視任務、申請接單或發送訊息。'
        : 'User blocked mutually.'
    );
  };

  const handleUnblockUser = async (targetUid: string) => {
    if (!targetUid) return;
    const nextBlocked = (currentUser.blockedUsers || []).filter((id) => id !== targetUid);
    setCurrentUser((prev) => ({ ...prev, blockedUsers: nextBlocked }));
    setLocalBlocks((prev) =>
      prev.filter((b) => !(b.blockerUid === currentUser.id && b.blockedUid === targetUid))
    );

    if (isFirebaseVerified && firebaseUser) {
      const sanitizedBlockId = `${firebaseUser.uid}_${targetUid}`
        .replace(/[^a-zA-Z0-9_\-]/g, '_')
        .slice(0, 128);
      const matchingIds = Array.from(
        new Set([
          sanitizedBlockId,
          ...firestoreMyBlocks
            .filter((b) => b.blockedUid === targetUid)
            .map((b) => b.id),
        ])
      );
      try {
        await Promise.all(
          matchingIds.map((docId) =>
            deleteDoc(doc(db, 'user_blocks', docId)).catch(() => undefined)
          )
        );
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          blockedUsers: nextBlocked,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    }

    showToast(lang === 'zh' ? '已解除封鎖該用戶。' : 'User unblocked.');
  };

  // Admin Low-Score Warning Notification (< 60 trust score)
  const handleAdminSendLowScoreWarning = async (targetUser: LowScoreUserSummary) => {
    if (!isAdminUser) return;
    const warningMsg =
      '系統提醒：您的校園互助信任指數已低於 60 分，請務必遵守約定、謹言慎行，以免功能受限。';
    const eventId = `low_score_warn_${targetUser.uid}_${Math.floor(Date.now() / 60000)}`.slice(0, 128);

    if (isFirebaseVerified && firebaseUser && /^[a-zA-Z0-9_\-]+$/.test(targetUser.uid)) {
      try {
        await addDoc(collection(db, 'notifications'), {
          recipientUid: targetUser.uid,
          type: 'system',
          title: '信任指數低分預警通知',
          message: warningMsg,
          eventId,
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'notifications');
        return;
      }
    } else {
      setLocalNotifications((prev) => [
        {
          id: `notif_low_${Date.now()}`,
          eventId,
          recipientUid: targetUser.uid,
          type: 'system',
          categoryTab: 'system',
          subCategory: 'credit_score',
          title: '信任指數低分預警通知',
          message: warningMsg,
          read: false,
          createdAtMs: Date.now(),
        },
        ...prev,
      ]);
    }

    showToast(
      lang === 'zh'
        ? `已發送低分提醒通知給「${targetUser.nickname}」`
        : `Sent low-score warning notification to ${targetUser.nickname}`
    );
  };

  // Onboarding Bubble Tags completion
  const handleCompleteTagsBubbleOnboarding = (selectedTags: string[]) => {
    const mergedTags = Array.from(new Set([...(currentUser.subscribedTags || []), ...selectedTags])).slice(0, 30);
    const nextUser: UserProfile = {
      ...currentUser,
      subscribedTags: mergedTags,
    };
    setCurrentUser(nextUser);
    setShowTagsBubbleOnboarding(false);
    void syncUserToFirestore(nextUser);
    if (selectedTags.length > 0) {
      showToast(
        lang === 'zh'
          ? `已追蹤 ${selectedTags.length} 個校園互助話題！`
          : `Following ${selectedTags.length} campus topics!`
      );
    }
  };

  // Transcript verification success
  const handleTranscriptVerifiedSuccess = (_subjectCode: string, subjectName: string) => {
    const nextSubjects = currentUser.canTutorSubjects.includes(subjectName)
      ? currentUser.canTutorSubjects
      : [...currentUser.canTutorSubjects, subjectName];
    const nextUser: UserProfile = {
      ...currentUser,
      canTutorSubjects: nextSubjects,
    };
    setCurrentUser(nextUser);
    void syncUserToFirestore(nextUser);
    setIsTranscriptModalOpen(false);
    showToast(`修課證明截圖已核對：已新增「${subjectName}」專長認證！`);
  };

  // Logout
  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    try {
      window.localStorage.removeItem(STORAGE_KEYS.ONBOARDED);
      window.localStorage.removeItem(STORAGE_KEYS.USER);
    } catch {
      // ignore
    }
    setFirebaseUser(null);
    setUserDocExists(false);
    setActiveChatOrderId(null);
    setReviewModalOrderId(null);
    setSelectedDetailPostId(null);
    setCurrentNavTab('tasks');
    setIsOnboarded(false);
    showToast(
      lang === 'zh'
        ? '已登出帳號，請重新進行政大 Google 帳號驗證。'
        : 'Logged out. Please verify with your NCCU Google account.'
    );
  };

  // Derived live objects for modals
  const selectedDetailPost = selectedDetailPostId
    ? posts.find((p) => p.id === selectedDetailPostId) || null
    : null;

  const existingOrderForDetail = useMemo(() => {
    if (!selectedDetailPost) return null;
    return (
      orders.find(
        (o) =>
          o.taskId === selectedDetailPost.id &&
          (o.creatorUid === currentUser.id || o.accepterUid === currentUser.id) &&
          o.status !== 'cancelled'
      ) || null
    );
  }, [selectedDetailPost, orders, currentUser.id]);

  const activeChatOrder = activeChatOrderId
    ? orders.find((o) => o.id === activeChatOrderId) || null
    : null;

  const reviewModalOrder = reviewModalOrderId
    ? orders.find((o) => o.id === reviewModalOrderId) || null
    : null;

  const existingReviewForActiveOrder = useMemo(() => {
    if (!activeChatOrder) return null;
    return givenReviews.find((r) => r.orderId === activeChatOrder.id) || null;
  }, [activeChatOrder, givenReviews]);

  const myPosts = useMemo(() => {
    const localDraftIdSet = new Set([
      ...localPosts.filter((p) => p.status === 'draft').map((p) => p.id),
      ...localDrafts.filter((p) => p.status === 'draft').map((p) => p.id),
    ]);
    return posts.filter(
      (p) =>
        p.creatorId === currentUser.id ||
        (p.status === 'draft' && localDraftIdSet.has(p.id))
    );
  }, [posts, localPosts, localDrafts, currentUser.id]);

  const myDrafts = useMemo(
    () => myPosts.filter((p) => p.status === 'draft'),
    [myPosts]
  );

  // Active chats count from live orders
  const activeChatsCount = orders.filter((o) => {
    if (o.creatorUid !== currentUser.id && o.accepterUid !== currentUser.id) return false;
    if (
      o.status === 'completed' ||
      o.status === 'cancelled' ||
      o.status === 'terminated_violation'
    ) {
      return false;
    }
    if (
      (o.status === 'reported' ||
        o.status === 'under_review' ||
        o.status === 'disputed') &&
      (o.preReportStatus === 'completed' ||
        Boolean(o.completedAtMs) ||
        (o.creatorDoneConfirmed && o.accepterDoneConfirmed))
    ) {
      return false;
    }
    return true;
  }).length;

  const pendingReportsCount = adminReports.filter(
    (r) =>
      r.status === 'pending' ||
      r.status === 'pending_review' ||
      r.status === 'submitted' ||
      r.status === 'frozen_escrow'
  ).length;
  const activeFeedbacksCount = adminFeedbacks.filter((f) => f.status !== 'resolved').length;
  const pendingAdminTotalCount = pendingReportsCount + activeFeedbacksCount;

  return (
    <MotionConfig reducedMotion="user">
      {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}
      {!showSplash && (authCheckLoading && !isOnboarded ? (
        <div className="min-h-screen ambient-mesh-bg flex flex-col items-center justify-center p-6 text-slate-600 dark:text-neutral-300 font-sans gap-3">
          <div className="mesh-orb mesh-orb-1" aria-hidden="true" />
          <div className="mesh-orb mesh-orb-2" aria-hidden="true" />
          <div className="mesh-orb mesh-orb-3" aria-hidden="true" />
          <Loader2 className="relative z-10 w-7 h-7 animate-spin text-slate-700 dark:text-neutral-200" />
          <p className="relative z-10 text-xs font-semibold">
            {lang === 'zh' ? 'LOOP NCCU 政大圈圈帳號驗證與同步中...' : 'Verifying LOOP NCCU session...'}
          </p>
        </div>
      ) : !isOnboarded ? (
        <div className="relative ambient-mesh-bg min-h-screen">
          {toastMessage && (
            <div className="fixed inset-0 z-[1400] flex items-center justify-center p-6 pointer-events-none">
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={SPRING_PHYSICS}
                className={`pointer-events-auto relative max-w-sm w-auto rounded-2xl px-4 py-3.5 shadow-[0_12px_40px_rgba(15,23,42,0.14)] flex items-center gap-2.5 text-xs font-semibold text-slate-900 dark:text-neutral-50 ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
              >
                <CheckCircle2 className="w-4 h-4 text-slate-700 dark:text-neutral-200 shrink-0" />
                <span className="leading-relaxed">{toastMessage}</span>
                <button
                  type="button"
                  onClick={() => setToastMessage(null)}
                  aria-label={lang === 'zh' ? '關閉提示' : 'Dismiss'}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            </div>
          )}
        <OnboardingGate
          onExistingAccountLogin={(hydrated) => {
            const hydratedTips = mergeSeenTips(
              hydrated.id ? seenTipsByUid[hydrated.id] : undefined,
              hydrated.seenTips
            );
            if (hydrated.id && hydrated.seenTips) {
              setSeenTipsByUid((prev) => ({
                ...prev,
                [hydrated.id as string]: hydratedTips,
              }));
            }
            setCurrentUser((prev) => ({
              ...prev,
              ...hydrated,
              seenTips: hydratedTips,
            }));
            setUserDocExists(true);
            setShowFeatureTour(false);
            setShowPwaGuide(false);
            setIsOnboarded(true);
            showToast(
              lang === 'zh'
                ? '歡迎回來！已直接載入您的 LOOP NCCU 帳號資料。'
                : 'Welcome back! Loaded your LOOP NCCU profile.'
            );
          }}
          onComplete={(profileData) => {
            const baseUser = DEMO_USERS[0];
            const updatedNick = profileData.nickname || profileData.name || baseUser.nickname;
            const updatedReal = profileData.realName || updatedNick;
            const fbUid = auth.currentUser?.uid;
            const fbEmail = auth.currentUser?.email || profileData.nccuEmail;
            const bioSex: BiologicalSex =
              profileData.biologicalSex === 'male' || profileData.biologicalSex === 'female'
                ? profileData.biologicalSex
                : 'female';
            const nextUser: UserProfile = {
              ...baseUser,
              ...profileData,
              id: fbUid || profileData.id || baseUser.id,
              nccuEmail: fbEmail || baseUser.nccuEmail,
              name: updatedNick,
              nickname: updatedNick,
              realName: updatedReal,
              biologicalSex: bioSex,
              gender: bioSex,
              isProfileSetup: true,
              trustScore: 90,
              helpCount: 0,
              completedTasks: 0,
              avatar: profileData.avatar || baseUser.avatar,
              isVerifiedStudent: true,
              subscribedTags: profileData.subscribedTags ?? [],
              canTutorSubjects: profileData.canTutorSubjects ?? [],
              seenTips: mergeSeenTips(DEFAULT_SEEN_TIPS, profileData.seenTips),
            };
            setCurrentUser(nextUser);
            setIsOnboarded(true);
            setShowFeatureTour(true);
            void syncUserToFirestore(nextUser, { markSetupComplete: true });
            showToast(
              lang === 'zh'
                ? '政大 Google 帳號驗證完成！歡迎進入 LOOP NCCU 政大圈圈。'
                : 'NCCU Google account verified! Welcome to LOOP NCCU.'
            );
          }}
          onQuickDemoLogin={
            isDemoEnabled
              ? () => {
                  setCurrentUser(DEMO_USERS[0]);
                  setIsOnboarded(true);
                  setShowFeatureTour(true);
                  showToast(
                    lang === 'zh'
                      ? '已以測試帳號（政大巧芸）快速登入'
                      : 'Dev quick demo login'
                  );
                }
              : undefined
          }
          lang={lang}
          onToggleLang={handleToggleLang}
        />
        </div>
      ) : (
      <div className="min-h-screen ambient-mesh-bg flex flex-col font-sans text-slate-900 dark:text-neutral-50 transition-colors">
        <div className="mesh-orb mesh-orb-1" aria-hidden="true" />
        <div className="mesh-orb mesh-orb-2" aria-hidden="true" />
        <div className="mesh-orb mesh-orb-3" aria-hidden="true" />
        <OfflineIndicator lang={lang} />

        {/* Center-Screen Liquid Glass Floating Toast */}
        {toastMessage && (
          <div className="fixed inset-0 z-[1400] flex items-center justify-center p-6 pointer-events-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={SPRING_PHYSICS}
              className={`pointer-events-auto relative max-w-sm w-auto rounded-2xl px-4 py-3.5 shadow-[0_12px_40px_rgba(15,23,42,0.14)] flex items-center gap-2.5 text-xs font-semibold text-slate-900 dark:text-neutral-50 ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
            >
              <CheckCircle2 className="w-4 h-4 text-slate-700 dark:text-neutral-200 shrink-0" />
              <span className="leading-relaxed">{toastMessage}</span>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                aria-label={lang === 'zh' ? '關閉提示' : 'Dismiss'}
                className="p-1 rounded-lg text-slate-400 dark:text-neutral-400 hover:text-slate-700 dark:hover:text-neutral-200 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          </div>
        )}

      {/* Minimalist Top App Header */}
      <AppHeader
        unreadNotificationsCount={unreadNotificationsCount}
        onOpenNotifications={() => setIsNotificationsModalOpen(true)}
        lang={lang}
      />

      {/* Main App Content Viewport */}
      <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-4 py-4">
        {currentNavTab === 'tasks' && (
          <FeedView
            posts={posts}
            currentUser={currentUser}
            nowMs={nowTick}
            underReviewTaskIds={underReviewTaskIds}
            myActiveOrderTaskIds={myActiveOrderTaskIds}
            blockedPeerUids={blockedPeerUids}
            bookmarkedTaskIds={currentUser.bookmarkedTaskIds || []}
            onToggleBookmark={handleToggleBookmark}
            onSelectPost={(post) => setSelectedDetailPostId(post.id)}
            onUpdateLocation={handleUpdateLocation}
            mode="tasks"
            lang={lang}
          />
        )}

        {currentNavTab === 'locations' && (
          <FeedView
            posts={posts}
            currentUser={currentUser}
            nowMs={nowTick}
            underReviewTaskIds={underReviewTaskIds}
            myActiveOrderTaskIds={myActiveOrderTaskIds}
            blockedPeerUids={blockedPeerUids}
            bookmarkedTaskIds={currentUser.bookmarkedTaskIds || []}
            onToggleBookmark={handleToggleBookmark}
            onSelectPost={(post) => setSelectedDetailPostId(post.id)}
            onUpdateLocation={handleUpdateLocation}
            mode="locations"
            lang={lang}
          />
        )}

        {currentNavTab === 'chats' && (
          <ChatsView
            orders={orders}
            currentUser={currentUser}
            onOpenOrderChat={(order) => {
              const isCreatorPending =
                order.creatorUid === currentUser.id &&
                (order.status === 'pending_approval' || order.status === 'pending_confirm');
              if (isCreatorPending) {
                setReviewModalOrderId(order.id);
              } else {
                handleMarkOrderRead(order.id, order.lastMessageAtMs || order.updatedAtMs || Date.now());
                setActiveChatOrderId(order.id);
              }
            }}
            onOpenPeerProfile={(order) => setReviewModalOrderId(order.id)}
            localOrderMessagesMap={localOrderMessagesMap}
            lastReadAtMap={currentUserChatReadMap}
            lang={lang}
          />
        )}

        {currentNavTab === 'profile' && (
          <ProfileView
            currentUser={currentUser}
            myPosts={myPosts}
            orders={orders}
            receivedReviews={receivedReviews}
            reportsAgainstMe={reportsAgainstMe}
            myFeedbacks={myFeedbacks}
            moderationPenalties={myModerationPenalties}
            onSubmitReviewAppeal={handleSubmitReviewAppeal}
            onSubmitPenaltyAppeal={handleSubmitPenaltyAppeal}
            isAdmin={isAdminUser}
            pendingReportsCount={pendingReportsCount}
            unreadNotificationsCount={unreadNotificationsCount}
            underReviewTaskIds={underReviewTaskIds}
            myFeedbacksCount={myFeedbacks.length}
            themePreference={themePreference}
            onChangeThemePreference={setThemePreference}
            onToggleLang={handleToggleLang}
            onOpenFeedbackSupport={() => setIsFeedbackModalOpen(true)}
            onOpenNotifications={() => setIsNotificationsModalOpen(true)}
            onOpenAdminReview={() => setCurrentNavTab('admin')}
            onGoToLobby={() => setCurrentNavTab('tasks')}
            onOpenCalendar={() => setIsCalendarModalOpen(true)}
            onResetOnboardingExperience={handleResetOnboardingExperience}
            onOpenOrder={(order) => {
              const isCreatorPending =
                order.creatorUid === currentUser.id &&
                (order.status === 'pending_approval' || order.status === 'pending_confirm');
              if (isCreatorPending) {
                setReviewModalOrderId(order.id);
              } else {
                handleMarkOrderRead(order.id, order.lastMessageAtMs || order.updatedAtMs || Date.now());
                setActiveChatOrderId(order.id);
              }
            }}
            onUpdateProfile={handleUpdateProfile}
            onRequestSexChange={handleRequestSexChange}
            onOpenPwaGuide={() => setShowPwaGuide(true)}
            onAddTutorSkill={handleAddTutorSkill}
            onRemoveTutorSkill={handleRemoveTutorSkill}
            onAddFollowedTag={handleAddFollowedTag}
            onRemoveFollowedTag={handleRemoveFollowedTag}
            onAddReward={(id, delta) => {
              void handleAddReward(id, delta);
            }}
            onExtendTime={(id, mins) => {
              void handleExtendTime(id, mins);
            }}
            onRepublishPost={(id) => {
              void handleRepublishPost(id);
            }}
            onSelectPost={(post) => setSelectedDetailPostId(post.id)}
            onEditPost={(post) => {
              setEditingPost(post);
              setIsCreateModalOpen(true);
            }}
            onPublishDraft={handlePublishDraft}
            onModerationFlagged={(reason, contextLabel) => {
              void handleRecordAiModerationPenalty(reason, contextLabel);
            }}
            onDeletePost={handleRequestDeletePost}
            onAdjustRemainingQuota={handleAdjustRemainingQuota}
            onUpdateLocation={handleUpdateLocation}
            onToggleAutoCalendarSync={handleToggleAutoCalendarSync}
            onShowToast={showToast}
            onOpenTranscriptVerify={() => setIsTranscriptModalOpen(true)}
            allPosts={posts}
            onToggleBookmark={handleToggleBookmark}
            blockedUsersList={blockedByMeList}
            onUnblockUser={handleUnblockUser}
            onLogout={handleLogout}
            nowMs={nowTick}
            lang={lang}
          />
        )}

        {currentNavTab === 'admin' && isAdminUser && (
          <AdminReviewModal
            isOpen
            asTabView
            onClose={() => setCurrentNavTab('tasks')}
            reports={adminReports}
            feedbacks={adminFeedbacks}
            lowScoreUsers={lowScoreUsers}
            useFirestoreRealtime={isFirebaseVerified}
            localOrderMessagesMap={localOrderMessagesMap}
            onDecideReport={handleAdminDecideReport}
            onReplyFeedback={handleAdminReplyFeedback}
            onApproveAppeal={handleAdminApproveAppeal}
            onSendLowScoreWarning={handleAdminSendLowScoreWarning}
            lang={lang}
          />
        )}
      </main>

      {/* Bottom Navigation Bar (5 Tabs, or 6 Tabs for Admin) */}
      <BottomNavigation
        activeTab={currentNavTab}
        onChangeTab={(tab) => {
          if (tab === 'post') {
            if (currentUser.trustScore < 60) {
              showToast(
                lang === 'zh'
                  ? '信任指數低於 60 分，暫停發佈新任務功能。如需申訴請至客服中心。'
                  : 'Trust Score below 60: creating new tasks is restricted.'
              );
              return;
            }
            setEditingPost(null);
            setIsCreateModalOpen(true);
          } else {
            setCurrentNavTab(tab);
          }
        }}
        onOpenCreatePost={() => {
          if (currentUser.trustScore < 60) {
            showToast(
              lang === 'zh'
                ? '信任指數低於 60 分，暫停發佈新任務功能。如需申訴請至客服中心。'
                : 'Trust Score below 60: creating new tasks is restricted.'
            );
            return;
          }
          setEditingPost(null);
          setIsCreateModalOpen(true);
        }}
        isCreateRestricted={currentUser.trustScore < 60}
        activeChatsCount={activeChatsCount}
        isAdmin={isAdminUser}
        pendingAdminCount={pendingAdminTotalCount}
        lang={lang}
      />

      {/* Task Detail Modal */}
      {selectedDetailPost && (
        <TaskDetailModal
          isOpen={Boolean(selectedDetailPost)}
          onClose={() => setSelectedDetailPostId(null)}
          post={selectedDetailPost}
          currentUser={currentUser}
          creatorProfile={publicProfilesByUid[selectedDetailPost.creatorId]}
          creatorRating={ratingStatsByUid[selectedDetailPost.creatorId]}
          nowMs={nowTick}
          isPausedByReview={underReviewTaskIds.has(selectedDetailPost.id)}
          isCreatorBlocked={blockedPeerUids.has(selectedDetailPost.creatorId)}
          isBookmarked={(currentUser.bookmarkedTaskIds || []).includes(selectedDetailPost.id)}
          onToggleBookmark={handleToggleBookmark}
          existingOrder={existingOrderForDetail}
          onApplyAcceptPost={async (id) => {
            const res = await handleApplyAcceptPost(id);
            showToast(res.message);
            return res;
          }}
          onOpenOrderChat={(order) => {
            setActiveChatOrderId(order.id);
          }}
          onViewCreatorProfile={(post) => {
            setViewingCreatorPost(post);
          }}
          onReportPost={(post) => {
            handleOpenDisputeTarget({ post });
          }}
          onEditPost={(post) => {
            setEditingPost(post);
            setIsCreateModalOpen(true);
          }}
          onDeletePost={handleRequestDeletePost}
          onRepublishPost={(id) => {
            void handleRepublishPost(id);
          }}
          lang={lang}
        />
      )}

      {/* #21 Creator Public Profile & Reviews Modal */}
      {viewingCreatorPost && (() => {
        const profile = publicProfilesByUid[viewingCreatorPost.creatorId];
        const rating = ratingStatsByUid[viewingCreatorPost.creatorId];
        const effSex: SexRestriction =
          viewingCreatorPost.sexRestriction ??
          (viewingCreatorPost.isFemaleDormOnly ? 'female' : 'none');
        const isAnonMasked =
          viewingCreatorPost.isCreatorAnonymous === true && effSex === 'none';
        const creatorReviews = (
          isFirebaseVerified
            ? firestorePeerReviewsByUid[viewingCreatorPost.creatorId] || []
            : localReviews.filter((r) => r.revieweeUid === viewingCreatorPost.creatorId)
        ).slice(0, 6);

        return (
          <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={SPRING_PHYSICS}
              className={`relative rounded-[28px] max-w-md w-full overflow-hidden text-xs flex flex-col max-h-[85vh] ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
            >
              <div className={`${CHARCOAL_MODAL_HEADER} px-5 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-4 flex items-center justify-between`}>
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-slate-700 dark:text-neutral-200 shrink-0" />
                  <h3 className="text-sm font-bold truncate">
                    {lang === 'zh' ? '發佈者互助檔案' : 'Creator Profile'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingCreatorPost(null)}
                  aria-label={lang === 'zh' ? '關閉' : 'Close'}
                  className="w-8 h-8 rounded-full bg-white/70 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 flex items-center justify-center text-slate-500 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/[0.06] border border-white/70 dark:border-white/12 backdrop-blur-md space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-900 dark:bg-neutral-100 text-white dark:text-neutral-900 flex items-center justify-center font-bold shrink-0">
                        {!isAnonMasked && profile?.avatar ? (
                          <img
                            src={profile.avatar}
                            alt={profile.nickname}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>
                            {(isAnonMasked
                              ? '匿'
                              : profile?.nickname || viewingCreatorPost.creatorName
                            ).slice(0, 1)}
                          </span>
                        )}
                      </div>
                      <h4 className="text-base font-bold text-slate-900 dark:text-neutral-50 truncate">
                        {isAnonMasked
                          ? lang === 'zh'
                            ? '政大匿名同學'
                            : 'Anonymous NCCU Peer'
                          : profile?.nickname || viewingCreatorPost.creatorName}
                      </h4>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-white/60 dark:bg-white/[0.08] border border-white/60 dark:border-white/15 text-slate-800 dark:text-neutral-100 font-mono font-bold tabular-nums shrink-0">
                      {lang === 'zh'
                        ? `信任指數 ${profile?.trustScore ?? viewingCreatorPost.creatorTrustScore}`
                        : `Trust ${profile?.trustScore ?? viewingCreatorPost.creatorTrustScore}`}
                    </span>
                  </div>

                  {!isAnonMasked && (profile?.majorGrade || profile?.department) && (
                    <div className="flex items-center gap-1.5 text-slate-600 dark:text-neutral-300">
                      <GraduationCap className="w-3.5 h-3.5 text-slate-700 dark:text-neutral-200 shrink-0" />
                      <span>
                        {profile.majorGrade || `${profile.department} ${profile.year}`}
                      </span>
                    </div>
                  )}

                  {!isAnonMasked && profile?.bio && (
                    <p className="text-slate-600 dark:text-neutral-300 leading-relaxed pt-1">
                      {profile.bio}
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <div className="p-2.5 rounded-xl bg-white/65 dark:bg-white/[0.06] border border-white/75 dark:border-white/12">
                      <div className="text-[10px] text-slate-400 dark:text-neutral-400">
                        {lang === 'zh' ? '累計互助次數' : 'Completed Helps'}
                      </div>
                      <div className="text-sm font-mono font-bold text-slate-900 dark:text-neutral-50 tabular-nums">
                        {profile?.helpCount ?? 0}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/65 dark:bg-white/[0.06] border border-white/75 dark:border-white/12">
                      <div className="text-[10px] text-slate-400 dark:text-neutral-400">
                        {lang === 'zh' ? '平均評價星等' : 'Avg Rating'}
                      </div>
                      <div className="text-sm font-mono font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        <span>
                          {rating && rating.count > 0 && rating.avgRating !== null
                            ? `${rating.avgRating.toFixed(1)} (${rating.count})`
                            : lang === 'zh'
                              ? '尚無評價'
                              : 'No reviews'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {!isAnonMasked &&
                  profile?.canTutorSubjects &&
                  profile.canTutorSubjects.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-700 dark:text-neutral-200">
                        {lang === 'zh' ? '專長與已認證科目' : 'Skills & Verified Subjects'}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {profile.canTutorSubjects.map((sub) => (
                          <span
                            key={sub}
                            className="px-2 py-0.5 rounded-md bg-white/60 dark:bg-white/[0.08] border border-white/60 dark:border-white/15 text-slate-800 dark:text-neutral-100 text-[11px] font-semibold"
                          >
                            {sub}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-slate-700 dark:text-neutral-200">
                    {lang === 'zh' ? '近期互助評價' : 'Recent Peer Reviews'}
                  </div>
                  {creatorReviews.length === 0 ? (
                    <div className="p-4 rounded-xl bg-white/50 dark:bg-white/[0.05] border border-white/65 dark:border-white/10 text-center text-slate-400 dark:text-neutral-400">
                      {lang === 'zh' ? '目前尚未累積歷史評價' : 'No peer reviews yet'}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {creatorReviews.map((rev) => (
                        <div
                          key={rev.id}
                          className="p-3 rounded-xl bg-white/60 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-800 dark:text-neutral-100">
                              {rev.reviewerName}
                            </span>
                            <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                              ★ {rev.rating.toFixed(1)}
                            </span>
                          </div>
                          {rev.comment && (
                            <p className="text-[11px] text-slate-600 dark:text-neutral-300">
                              {rev.comment}
                            </p>
                          )}
                          {rev.photoUrl && (
                            <img
                              src={rev.photoUrl}
                              alt="review attachment"
                              className="w-24 h-24 rounded-xl object-cover border border-white/75 dark:border-white/15"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-4 border-t border-white/50 dark:border-white/10 bg-white/35 dark:bg-[#18191D]/75 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => setViewingCreatorPost(null)}
                  className={`w-full py-2.5 rounded-full font-bold cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
                >
                  {lang === 'zh' ? '關閉' : 'Close'}
                </button>
              </div>
            </motion.div>
          </div>
        );
      })()}

      {/* 1-on-1 Real-time Chat Room Modal */}
      {activeChatOrder && (() => {
        const chatPeerUid =
          activeChatOrder.creatorUid === currentUser.id
            ? activeChatOrder.accepterUid
            : activeChatOrder.creatorUid;
        return (
          <ChatRoomModal
            isOpen={Boolean(activeChatOrder)}
            onClose={() => setActiveChatOrderId(null)}
            order={activeChatOrder}
            linkedTask={posts.find((p) => p.id === activeChatOrder.taskId) || null}
            currentUser={currentUser}
            peerAvatar={publicProfilesByUid[chatPeerUid]?.avatar}
            useFirestoreRealtime={isFirebaseVerified}
            existingReview={existingReviewForActiveOrder}
            localMessages={localOrderMessagesMap[activeChatOrder.id] || []}
            onLocalSendMessage={handleLocalSendMessage}
            onLocalUpdateOrder={handleLocalUpdateOrder}
            onApproveOrder={handleApproveOrder}
            onDeclineOrder={handleDeclineOrder}
            onCancelOrder={handleCancelOrder}
            onRequestMutualCancel={handleRequestMutualCancel}
            onRespondMutualCancel={handleRespondMutualCancel}
            onContinueTask={handleContinueTaskAfterResume}
            onNoFaultCancelOrder={handleNoFaultCancelOrder}
            onAdjustOrderDeal={handleAdjustOrderDeal}
            onMarkOrderRead={handleMarkOrderRead}
            onOpenPeerProfile={(ord) => setReviewModalOrderId(ord.id)}
            onSubmitReview={handleSubmitReview}
            onOpenDispute={(ord) => {
              setActiveChatOrderId(null);
              handleOpenDisputeTarget({ order: ord });
            }}
            isPeerBlocked={blockedPeerUids.has(chatPeerUid)}
            onBlockUser={handleBlockUser}
            onUnblockUser={handleUnblockUser}
            onModerationFlagged={(reason, contextLabel) => {
              void handleRecordAiModerationPenalty(reason, contextLabel);
            }}
            onNavigateToLobby={() => {
              setActiveChatOrderId(null);
              setCurrentNavTab('tasks');
            }}
            onShowToast={showToast}
            lang={lang}
          />
        );
      })()}

      {/* Applicant Profile-First Approval & In-Chat Profile Modal */}
      {reviewModalOrder && (
        <PeerProfileModal
          isOpen={Boolean(reviewModalOrder)}
          onClose={() => setReviewModalOrderId(null)}
          order={reviewModalOrder}
          currentUser={currentUser}
          useFirestoreRealtime={isFirebaseVerified}
          localReviews={isFirebaseVerified ? [] : localReviews}
          isPeerBlocked={blockedPeerUids.has(
            reviewModalOrder.creatorUid === currentUser.id
              ? reviewModalOrder.accepterUid
              : reviewModalOrder.creatorUid
          )}
          onApproveOrder={handleApproveOrder}
          onDeclineOrder={handleDeclineOrder}
          onRequestMutualReveal={handleRequestMutualReveal}
          onBlockUser={handleBlockUser}
          onUnblockUser={handleUnblockUser}
          onOpenChat={(ord) => setActiveChatOrderId(ord.id)}
          lang={lang}
        />
      )}

      {/* #40 Personal Task Calendar Modal */}
      <PersonalCalendarModal
        isOpen={isCalendarModalOpen}
        onClose={() => setIsCalendarModalOpen(false)}
        currentUser={currentUser}
        myPosts={myPosts}
        orders={orders}
        onSelectPost={(post) => setSelectedDetailPostId(post.id)}
        onOpenOrder={(order) => setActiveChatOrderId(order.id)}
        lang={lang}
      />

      {/* Structured Report & Dispute Modal */}
      {activeDisputeTarget && (() => {
        const targetUid = activeDisputeTarget.order
          ? activeDisputeTarget.order.creatorUid === currentUser.id
            ? activeDisputeTarget.order.accepterUid
            : activeDisputeTarget.order.creatorUid
          : activeDisputeTarget.post?.creatorId || '';
        return (
          <ReportDisputeModal
            isOpen={Boolean(activeDisputeTarget)}
            onClose={() => setActiveDisputeTarget(null)}
            order={activeDisputeTarget.order}
            post={activeDisputeTarget.post}
            currentUser={currentUser}
            isTargetBlocked={targetUid ? blockedPeerUids.has(targetUid) : false}
            onSubmitReport={handleSubmitReport}
            onBlockUser={handleBlockUser}
            onModerationFlagged={(reason, contextLabel) => {
              void handleRecordAiModerationPenalty(reason, contextLabel);
            }}
            onShowToast={showToast}
            lang={lang}
          />
        );
      })()}

      {/* Task Create / Edit Modal */}
      <PostCreateModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditingPost(null);
        }}
        currentUser={currentUser}
        editingPost={editingPost}
        drafts={myDrafts}
        hasActiveOrders={editingPost ? hasActiveOrdersForPost(editingPost.id) : false}
        onCreatePost={handleCreatePost}
        onUpdatePost={handleUpdatePost}
        onSelectDraft={(draft) => setEditingPost(draft)}
        onDeleteDraft={handleDeleteDraft}
        onNewBlankTask={() => setEditingPost(null)}
        onModerationFlagged={(reason, contextLabel) => {
          void handleRecordAiModerationPenalty(reason, contextLabel);
        }}
        onShowToast={showToast}
        lang={lang}
      />

      {/* In-App Task Delete Confirmation Dialog */}
      {pendingDeletePost && (
        <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={SPRING_PHYSICS}
              className={`relative rounded-[28px] max-w-sm w-full p-5 space-y-4 text-xs overflow-hidden ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/15 dark:bg-rose-500/18 border border-rose-300/60 dark:border-rose-400/35 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50">
                    {lang === 'zh' ? '確認刪除此任務？' : 'Delete This Task?'}
                  </h3>
                  <p className="text-slate-600 dark:text-neutral-300 leading-relaxed">
                    {lang === 'zh'
                      ? `確定要刪除「${pendingDeletePost.title}」嗎？刪除後將從大廳下架且無法復原。`
                      : `Delete "${pendingDeletePost.title}"? This action removes it from the campus feed permanently.`}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPendingDeletePost(null)}
                  className="px-4 py-2 rounded-full bg-white/55 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 text-slate-700 dark:text-neutral-200 hover:bg-white/80 dark:hover:bg-white/[0.14] font-semibold cursor-pointer"
                >
                  {lang === 'zh' ? '取消' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmDeletePost()}
                  className="px-4 py-2 rounded-full bg-rose-600/90 hover:bg-rose-600 text-white font-bold flex items-center gap-1 cursor-pointer shadow-sm"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{lang === 'zh' ? '確認刪除' : 'Delete'}</span>
                </button>
              </div>
            </motion.div>
        </div>
      )}

      {/* AI Support Chatbot + Direct Admin Feedback Modal */}
      <FeedbackSupportModal
        isOpen={isFeedbackModalOpen}
        onClose={() => setIsFeedbackModalOpen(false)}
        currentUser={currentUser}
        myFeedbacks={myFeedbacks}
        onSubmitFeedback={handleSubmitFeedback}
        lang={lang}
      />

      {/* Transcript Verification Modal */}
      <TranscriptVerifyModal
        isOpen={isTranscriptModalOpen}
        onClose={() => setIsTranscriptModalOpen(false)}
        currentUser={currentUser}
        onVerifiedSuccess={handleTranscriptVerifiedSuccess}
      />

      {/* System Notifications Modal */}
      <NotificationsModal
        isOpen={isNotificationsModalOpen}
        onClose={() => setIsNotificationsModalOpen(false)}
        notifications={notifications}
        onMarkAsRead={handleMarkNotificationRead}
        onMarkAllAsRead={handleMarkAllNotificationsRead}
        onOpenOrder={(orderId) => {
          setCurrentNavTab('chats');
          setActiveChatOrderId(orderId);
        }}
        onOpenTask={(taskId) => {
          setCurrentNavTab('tasks');
          setSelectedDetailPostId(taskId);
        }}
        onOpenAdmin={isAdminUser ? () => setCurrentNavTab('admin') : undefined}
        lang={lang}
      />

      {/* Stage 1: 3-Page Core Feature Onboarding Tour (Before PWA Guide) */}
      {!showSplash && showFeatureTour && (
        <FeatureOnboardingModal
          lang={lang}
          onComplete={() => {
            setShowFeatureTour(false);
            setShowPwaGuide(true);
          }}
        />
      )}

      {/* Stage 2: Post-Onboarding & Profile PWA Install Guide Modal */}
      {!showSplash && !showFeatureTour && showPwaGuide && (
        <PwaInstallGuideModal
          lang={lang}
          onDismiss={() => {
            setShowPwaGuide(false);
            setShowPermissionsOnboarding(true);
          }}
        />
      )}

      {/* Stage 3: 3-Toggle Device Permissions Onboarding Modal */}
      {!showSplash && !showFeatureTour && !showPwaGuide && showPermissionsOnboarding && (
        <ThreePermissionsOnboardingModal
          currentUser={currentUser}
          onUpdateLocation={handleUpdateLocation}
          onToggleAutoCalendarSync={handleToggleAutoCalendarSync}
          onOpenPwaGuide={() => {
            setShowPermissionsOnboarding(false);
            setShowPwaGuide(true);
          }}
          onShowToast={showToast}
          onComplete={() => {
            setShowPermissionsOnboarding(false);
            setShowTagsBubbleOnboarding(true);
          }}
          lang={lang}
        />
      )}

      {/* Stage 4: Liquid Glass Bubble Topic Selector (Post-Onboarding Tags) */}
      {!showSplash && !showFeatureTour && !showPwaGuide && !showPermissionsOnboarding && showTagsBubbleOnboarding && (
        <OnboardingTagsBubbleModal
          initialSelectedTags={[]}
          onComplete={handleCompleteTagsBubbleOnboarding}
          lang={lang}
        />
      )}

      {/* AI Moderation Warning & Appeal Modal */}
      <AiModerationWarningModal
        isOpen={aiModerationAlert.isOpen}
        reason={aiModerationAlert.reason}
        contextLabel={aiModerationAlert.contextLabel}
        deductedPoints={aiModerationAlert.deductedPoints}
        onClose={() =>
          setAiModerationAlert({ isOpen: false, reason: '', contextLabel: '', deductedPoints: 5 })
        }
        onSubmitAppeal={handleSubmitAiAppeal}
        lang={lang}
      />

      {/* Contextual First-Visit Coach Marks (One-Time per Scene) */}
      {!showSplash &&
        !showFeatureTour &&
        !showPwaGuide &&
        !showPermissionsOnboarding &&
        !showTagsBubbleOnboarding &&
        !aiModerationAlert.isOpen &&
        !isNotificationsModalOpen &&
        currentNavTab !== 'admin' &&
        !isFeedbackModalOpen &&
        !isCalendarModalOpen &&
        !viewingCreatorPost &&
        !isTranscriptModalOpen &&
        !pendingDeletePost &&
        !activeDisputeTarget &&
        !reviewModalOrder && (
          <ContextualFeatureTip
            tipKey={
              activeChatOrder
                ? !currentSeenTips.chatRoom
                  ? 'chatRoom'
                  : null
                : isCreateModalOpen
                  ? !currentSeenTips.post
                    ? 'post'
                    : null
                  : selectedDetailPost
                    ? null
                    : currentNavTab === 'locations' && !currentSeenTips.map
                      ? 'map'
                      : currentNavTab === 'profile' && !currentSeenTips.profile
                        ? 'profile'
                        : null
            }
            lang={lang}
            onDismiss={handleDismissContextualTip}
          />
        )}
      </div>
      ))}
    </MotionConfig>
  );
}
