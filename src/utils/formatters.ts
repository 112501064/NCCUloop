import { PaymentMethod, Language } from '../types';

export function formatRemainingMinutes(minutes: number, lang: Language = 'zh'): string {
  if (minutes <= 0) {
    return lang === 'zh' ? '已過期' : 'Expired';
  }
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  if (lang === 'zh') {
    if (d > 0 && h > 0) return `${d}天 ${h}小時`;
    if (d > 0) return `${d}天`;
    if (h > 0 && m > 0) return `${h}小時 ${m}分`;
    if (h > 0) return `${h}小時`;
    return `${m}分`;
  }
  if (d > 0 && h > 0) return `${d}d ${h}h`;
  if (d > 0) return `${d}d`;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export function isPostExpired(
  post: { status?: string; expireAtMs?: number },
  nowMs: number = Date.now(),
  isPausedByReview: boolean = false
): boolean {
  if (isPausedByReview) {
    return false;
  }
  if (post.expireAtMs !== undefined) {
    return post.expireAtMs <= nowMs;
  }
  return post.status === 'expired';
}

export function getLiveRemainingMinutes(
  post: { expireAtMs?: number; remainingMinutes?: number },
  nowMs: number = Date.now()
): number | undefined {
  if (post.expireAtMs !== undefined) {
    return Math.max(0, Math.round((post.expireAtMs - nowMs) / 60000));
  }
  return post.remainingMinutes;
}

export function formatPaymentMethodLabel(method: PaymentMethod, lang: Language = 'zh'): string {
  switch (method) {
    case 'cash_meetup':
      return lang === 'zh' ? '面交現金' : 'Cash on Meetup';
    case 'pre_transfer':
      return lang === 'zh'
        ? '事前轉帳（街口 / 台灣 Pay / Line Pay）'
        : 'Pre-transfer (JKOPAY / Taiwan Pay / Line Pay)';
    case 'jko_pay':
      return lang === 'zh' ? '事前轉帳（街口支付）' : 'JKOPAY Transfer';
    case 'taiwan_pay':
      return lang === 'zh' ? '事前轉帳（台灣 Pay）' : 'Taiwan Pay Transfer';
    case 'line_pay':
      return lang === 'zh' ? '事前轉帳（Line Pay）' : 'Line Pay Transfer';
    case 'credit_card':
      return lang === 'zh' ? '線下/轉帳確認' : 'Manual Transfer';
    case 'free_aid':
    default:
      return lang === 'zh' ? '免費互助（無須付款）' : 'Free Mutual Aid';
  }
}

export function containsChinese(text?: string): boolean {
  if (!text) return false;
  return /[\u4e00-\u9fff]/.test(text);
}

const REVIEW_TAG_EN_MAP: Record<string, string> = {
  準時面交: 'Punctual',
  回覆迅速: 'Fast Reply',
  親切友善: 'Friendly',
  守信用: 'Reliable',
  說明清楚: 'Clear Info',
  交易順利: 'Smooth Trade',
};

export function localizeReviewTag(tag: string, lang: Language): string {
  if (lang === 'zh') return tag;
  return REVIEW_TAG_EN_MAP[tag.trim()] || tag;
}

export function localizeTimeString(text: string, lang: Language): string {
  if (lang === 'zh') return text;
  const trimmed = text.trim();
  if (trimmed === '剛剛' || trimmed === '剛剛重新上架') return 'Just now';
  const minMatch = trimmed.match(/^(\d+)\s*分鐘前$/);
  if (minMatch) return `${minMatch[1]}m ago`;
  const hrMatch = trimmed.match(/^(\d+)\s*小時前$/);
  if (hrMatch) return `${hrMatch[1]}h ago`;
  if (trimmed === '已過期') return 'Expired';
  return trimmed;
}

const SYSTEM_MESSAGE_PAIRS: Array<{ zh: string; en: string }> = [
  {
    zh: '［接單通知］我已申請接單／領取名額，請雙方於此即時聊天室確認交付細節！',
    en: '[Notice] I have requested to take this task. Please coordinate details in this chat!',
  },
  {
    zh: '［接單通知］我已申請接單，請先於聊天室解除匿名並檢視資料後確認接單！',
    en: '[Notice] I applied for this task. Let us reveal profiles first before confirming the order!',
  },
  {
    zh: '［接單通知］我已申請接單，請發布者點擊我的個人檔案與評價審核確認！',
    en: '[Notice] I applied for this task. Please review my profile and confirm the order!',
  },
  {
    zh: '［接單通知］我已實名申請接單，請雙方確認資料後點擊確認接單！',
    en: '[Notice] I applied with my verified real name. Please review and confirm the order!',
  },
  {
    zh: '［系統通知］發布者已確認接受訂單，請於聊天室約定面交細節！',
    en: '[System] Creator accepted the order. Please coordinate meetup details here!',
  },
  {
    zh: '［系統通知］發布者已正式確認由您接單，訂單成立進行中！',
    en: '[System] Creator officially approved your application. Order is now in progress!',
  },
  {
    zh: '［系統通知］發布者已婉拒此申請，任務名額已重新釋出。',
    en: '[System] Creator declined this application. The task spot has been released.',
  },
  {
    zh: '［付款通知］我已付款完成，請對方確認收款。',
    en: '[Payment] I have completed the payment. Please confirm receipt.',
  },
  {
    zh: '［收款確認］確認已收到款項！',
    en: '[Payment] Confirmed payment received!',
  },
  {
    zh: '［身分揭曉］我已同意解除匿名（雙方皆同意後將顯示暱稱與本名）。',
    en: '[Identity] I agreed to reveal my profile & real name (shown once both agree).',
  },
  {
    zh: '［結案確認］我已確認任務完成，等待對方點擊確認完成。',
    en: '[Completion] I marked this order completed, awaiting peer confirmation.',
  },
  {
    zh: '🎉 雙方皆已確認完成並結案！現在可於下方為對方留下星等評價。',
    en: '🎉 Both parties confirmed completion! You can now leave a star review below.',
  },
  {
    zh: '［已傳送物資 / 轉帳截圖通知］',
    en: '[Photo / transfer receipt notice sent]',
  },
  {
    zh: '✅ 系統確認完畢，對話已恢復',
    en: '✅ System check complete. Chat has resumed.',
  },
  {
    zh: '🤝 訂單已透過「無責取消」結束（雙方皆不扣信任指數），任務名額已自動釋出回大廳。',
    en: '🤝 Order ended via No-Fault Cancel (no trust score penalty). Task spot has been released.',
  },
  {
    zh: '我到宿舍門口了！',
    en: 'I arrived at the dorm entrance!',
  },
  {
    zh: '已抵達約定地點。',
    en: 'Arrived at the meeting spot.',
  },
  {
    zh: '已轉帳給您，請查收！',
    en: 'Transferred! Please check.',
  },
  {
    zh: '正在路上，約 5 分鐘後抵達。',
    en: 'On my way, arriving in ~5 mins.',
  },
];

export function localizeChatMessageText(text: string, lang: Language): string {
  const trimmed = text.trim();
  for (const pair of SYSTEM_MESSAGE_PAIRS) {
    if (trimmed === pair.zh || trimmed === pair.en) {
      return lang === 'zh' ? pair.zh : pair.en;
    }
  }
  if (lang === 'en' && /^⚠️ 已提交(檢舉|舉報)申訴/.test(trimmed)) {
    return trimmed.replace(/^⚠️ 已提交(檢舉|舉報)申訴/, '⚠️ Safety Report Submitted');
  }
  if (lang === 'zh' && trimmed.startsWith('⚠️ Safety Report Submitted')) {
    return trimmed.replace('⚠️ Safety Report Submitted', '⚠️ 已提交檢舉申訴');
  }
  return text;
}

const TX_STORAGE_KEY = 'nccu_loop_tx_cache_v1';
const translationCache = new Map<string, string>();
const inFlightTranslations = new Map<string, Promise<string>>();

// Hydrate cache from localStorage once on startup
try {
  const raw = window.localStorage.getItem(TX_STORAGE_KEY);
  if (raw) {
    const parsed = JSON.parse(raw) as Record<string, string>;
    Object.entries(parsed).forEach(([k, v]) => {
      if (typeof v === 'string' && v) {
        translationCache.set(k, v);
      }
    });
  }
} catch {
  // ignore storage errors
}

function persistTranslationCache() {
  try {
    const entries = Array.from(translationCache.entries()).slice(-300);
    const obj: Record<string, string> = {};
    entries.forEach(([k, v]) => {
      obj[k] = v;
    });
    window.localStorage.setItem(TX_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // ignore quota errors
  }
}

export function getCachedTranslation(text?: string): string | undefined {
  if (!text) return undefined;
  return translationCache.get(text.trim());
}

export async function translateTextToEnglish(text: string): Promise<string> {
  const clean = text.trim();
  if (!clean) return '';
  if (!containsChinese(clean)) return clean;

  const cached = translationCache.get(clean);
  if (cached) return cached;

  const pending = inFlightTranslations.get(clean);
  if (pending) return pending;

  const task = (async () => {
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=${encodeURIComponent(
        clean
      )}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as unknown;
        if (Array.isArray(data) && Array.isArray(data[0])) {
          const translated = (data[0] as unknown[])
            .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
            .join('')
            .trim();
          if (translated) {
            translationCache.set(clean, translated);
            persistTranslationCache();
            return translated;
          }
        }
      }
    } catch {
      // try secondary free endpoint
    }

    try {
      const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
        clean.slice(0, 450)
      )}&langpair=zh-TW|en`;
      const res = await fetch(mmUrl);
      if (res.ok) {
        const data = (await res.json()) as { responseData?: { translatedText?: string } };
        const translated = data?.responseData?.translatedText?.trim();
        if (translated) {
          translationCache.set(clean, translated);
          persistTranslationCache();
          return translated;
        }
      }
    } catch {
      // ignore offline fallback
    }

    return clean;
  })().finally(() => {
    inFlightTranslations.delete(clean);
  });

  inFlightTranslations.set(clean, task);
  return task;
}
