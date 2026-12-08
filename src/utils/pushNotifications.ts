import { OrderItem, PostCategory, PostItem, UserProfile } from '../types';

export type PwaPushPayload = {
  tab?: 'feed' | 'map' | 'chats' | 'profile' | 'tasks';
  orderId?: string;
  taskId?: string;
  openAdmin?: boolean;
  openNotifications?: boolean;
};

export interface DispatchPwaNotificationOptions {
  title: string;
  body: string;
  tag?: string;
  data?: PwaPushPayload;
}

const PUSHED_EVENTS_KEY_PREFIX = 'nccu_loop_pushed_events_';
const MAX_PUSHED_EVENTS = 500;

function readPushedEventIds(uid: string): string[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(`${PUSHED_EVENTS_KEY_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function hasPushedEvent(uid: string, eventId: string): boolean {
  if (!uid || !eventId) return false;
  return readPushedEventIds(uid).includes(eventId);
}

export function markEventPushed(uid: string, eventId: string): void {
  if (typeof window === 'undefined' || !uid || !eventId) return;
  try {
    const existing = readPushedEventIds(uid);
    if (existing.includes(eventId)) return;
    const next = [...existing, eventId].slice(-MAX_PUSHED_EVENTS);
    window.localStorage.setItem(`${PUSHED_EVENTS_KEY_PREFIX}${uid}`, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function getNotificationPermissionState(): 'granted' | 'denied' | 'default' | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function dispatchPwaNotification(
  options: DispatchPwaNotificationOptions,
  dedup?: { uid: string; eventId: string }
): Promise<boolean> {
  if (dedup?.uid && dedup?.eventId && hasPushedEvent(dedup.uid, dedup.eventId)) {
    return false;
  }
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const { title, body, tag, data } = options;

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: tag || `nccu-loop-${Date.now()}`,
          renotify: false,
          data: data || {},
        } as NotificationOptions);
        if (dedup?.uid && dedup?.eventId) {
          markEventPushed(dedup.uid, dedup.eventId);
        }
        return true;
      }
    }
  } catch {
    // Fallback to standard Notification API below
  }

  try {
    const notification = new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag: tag || `nccu-loop-${Date.now()}`,
      data: data || {},
    });
    notification.onclick = () => {
      try {
        window.focus();
        const channel = new BroadcastChannel('nccu_loop_push_nav');
        channel.postMessage(data || {});
        channel.close();
      } catch {
        // Ignore broadcast error
      }
      notification.close();
    };
    if (dedup?.uid && dedup?.eventId) {
      markEventPushed(dedup.uid, dedup.eventId);
    }
    return true;
  } catch {
    return false;
  }
}

export function findMatchingSubscribedTag(
  post: PostItem,
  subscribedTags: string[] = [],
  extraHaystackText: string = ''
): string | null {
  if (!subscribedTags || subscribedTags.length === 0) return null;
  const haystacks = [
    post.title || '',
    post.description || '',
    post.locationName || '',
    post.tutorThreshold || '',
    extraHaystackText,
    ...(post.tags || []),
  ]
    .join(' ')
    .toLowerCase();

  for (const rawTag of subscribedTags) {
    const tag = rawTag.trim().replace(/^#/, '');
    if (!tag) continue;
    const normalized = tag.toLowerCase();
    if (
      (post.tags || []).some((t) => t.trim().replace(/^#/, '').toLowerCase() === normalized) ||
      haystacks.includes(normalized)
    ) {
      return tag;
    }
  }
  return null;
}

export function isTaskInterestingToUser(
  post: PostItem,
  user: UserProfile,
  userOrders: OrderItem[]
): { matched: boolean; reasonZh: string; reasonEn: string } {
  const academicKeywords: string[] = [];
  if (user.department) academicKeywords.push(user.department);
  if (user.majorGrade) {
    academicKeywords.push(user.majorGrade);
    const deptPart = user.majorGrade.split(/[\s·]/)[0];
    if (deptPart && deptPart.length >= 2) academicKeywords.push(deptPart);
  }
  (user.doubleMajors || []).forEach((d) => d && academicKeywords.push(d));
  (user.minors || []).forEach((m) => m && academicKeywords.push(m));
  (user.programs || []).forEach((p) => p && academicKeywords.push(p));
  (user.canTutorSubjects || []).forEach((s) => s && academicKeywords.push(s));

  const taskText = [
    post.title || '',
    post.description || '',
    post.tutorThreshold || '',
    ...(post.tags || []),
  ]
    .join(' ')
    .toLowerCase();

  for (const kw of academicKeywords) {
    const clean = kw.trim().toLowerCase();
    if (clean.length >= 2 && taskText.includes(clean)) {
      return {
        matched: true,
        reasonZh: `與你的主修／專長「${kw}」相關`,
        reasonEn: `Matches your academic background (${kw})`,
      };
    }
  }

  // Check frequently claimed categories from user's past orders
  const categoryCounts: Partial<Record<PostCategory, number>> = {};
  for (const ord of userOrders) {
    if (ord.accepterUid === user.id && ord.taskCategory) {
      categoryCounts[ord.taskCategory] = (categoryCounts[ord.taskCategory] || 0) + 1;
    }
  }
  const topCategories = (Object.entries(categoryCounts) as Array<[PostCategory, number]>)
    .filter(([, count]) => count >= 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([cat]) => cat);

  if (topCategories.includes(post.category)) {
    return {
      matched: true,
      reasonZh: '符合你常接取的互助任務類型',
      reasonEn: 'Matches a category you frequently help with',
    };
  }

  return { matched: false, reasonZh: '', reasonEn: '' };
}
