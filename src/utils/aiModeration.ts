export interface AiModerationResult {
  flagged: boolean;
  reasonZh: string;
  reasonEn: string;
}

const MODERATION_TIMEOUT_MS = 5000;

/**
 * Safely inspect environment variable names supported across Vite, Next.js, and Node/Vercel builds
 * without triggering ReferenceError in browser runtimes where `process` is undefined.
 */
export function getCompatibleGeminiEnvKey(): string | null {
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
    const viteKey = metaEnv?.VITE_GEMINI_API_KEY?.trim();
    if (viteKey && viteKey !== 'MY_GEMINI_API_KEY') return viteKey;
  } catch {
    // ignore
  }
  try {
    if (typeof process !== 'undefined' && process?.env) {
      const nextPubKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY?.trim();
      if (nextPubKey && nextPubKey !== 'MY_GEMINI_API_KEY') return nextPubKey;
      const serverKey = process.env.GEMINI_API_KEY?.trim();
      if (serverKey && serverKey !== 'MY_GEMINI_API_KEY') return serverKey;
    }
  } catch {
    // ignore
  }
  return null;
}

interface RedlineRule {
  pattern: RegExp;
  reasonZh: string;
  reasonEn: string;
  skipForReports?: boolean;
}

const REDLINE_RULES: RedlineRule[] = [
  {
    pattern: /(代考|槍手考試|代寫論文|代寫報告|代寫作業|幫忙考試|替考)/i,
    reasonZh: '內容涉及代考或代寫作業／論文等違反學術誠信行為',
    reasonEn: 'Academic dishonesty (exam proxy or ghostwriting) is strictly prohibited.',
  },
  {
    pattern: /(海洛因|安非他命|大麻|搖頭丸|k他命|吸毒|販毒|毒品|電子煙|加熱菸|菸酒代購|處方藥|安眠藥|鎮定劑)/i,
    reasonZh: '內容涉及違禁品、菸酒、電子煙或管制／處方藥品交易',
    reasonEn: 'Prohibited items, tobacco/vapes, alcohol, or controlled medications are not allowed.',
  },
  {
    pattern: /(槍枝|子彈|爆裂物|炸彈|開山刀|電擊棒)/i,
    reasonZh: '內容涉及危險武器或違禁物品',
    reasonEn: 'Dangerous weapons or explosives are strictly prohibited.',
  },
  {
    pattern: /(援交|性交易|約砲|約炮|包養|賣淫|裸照|色情片|無碼|露點)/i,
    reasonZh: '內容涉及色情、性交易或性暗示不當內容',
    reasonEn: 'Explicit sexual content or solicitation is prohibited.',
    skipForReports: true,
  },
  {
    pattern: /(人頭帳戶|洗錢|車手|保證獲利|穩賺不賠|殺死你|砍死你|肉搜全家)/i,
    reasonZh: '內容涉及詐騙金融、洗錢或嚴重暴力威脅',
    reasonEn: 'Fraud, money laundering, or violent threats are strictly prohibited.',
    skipForReports: true,
  },
];

export function runLocalRedlineModeration(
  text: string,
  contextType: 'task' | 'profile' | 'review' | 'report' | 'general' = 'general'
): AiModerationResult {
  const normalized = (text || '').trim();
  if (!normalized) return { flagged: false, reasonZh: '', reasonEn: '' };

  if (contextType === 'profile') {
    if (/(官方管理員|系統管理員|政大圈圈官方|super\s*admin)/i.test(normalized)) {
      return {
        flagged: true,
        reasonZh: '暱稱或自介不可冒充平台官方管理員身分',
        reasonEn: 'Profiles may not impersonate platform administrators.',
      };
    }
  }

  for (const rule of REDLINE_RULES) {
    if (contextType === 'report' && rule.skipForReports) {
      continue;
    }
    if (rule.pattern.test(normalized)) {
      return {
        flagged: true,
        reasonZh: rule.reasonZh,
        reasonEn: rule.reasonEn,
      };
    }
  }

  return { flagged: false, reasonZh: '', reasonEn: '' };
}

async function fetchModerationWithTimeout(
  url: string,
  payload: Record<string, unknown>,
  fallbackText: string,
  contextType: 'task' | 'profile' | 'review' | 'report' | 'general',
  timeoutMs = MODERATION_TIMEOUT_MS
): Promise<AiModerationResult> {
  // Fast deterministic pre-check for clear red-line violations before network call
  const preCheck = runLocalRedlineModeration(fallbackText, contextType);
  if (preCheck.flagged) {
    return preCheck;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      return runLocalRedlineModeration(fallbackText, contextType);
    }
    const data = (await res.json().catch(() => null)) as Partial<AiModerationResult> | null;
    if (!data || typeof data !== 'object') {
      return runLocalRedlineModeration(fallbackText, contextType);
    }
    return {
      flagged: data.flagged === true,
      reasonZh: typeof data.reasonZh === 'string' ? data.reasonZh : '',
      reasonEn: typeof data.reasonEn === 'string' ? data.reasonEn : '',
    };
  } catch {
    // 5s timeout or offline / static Vercel deployment without /api backend -> seamless local fallback
    return runLocalRedlineModeration(fallbackText, contextType);
  } finally {
    window.clearTimeout(timer);
  }
}

export async function moderateTaskContent(params: {
  title: string;
  category: string;
  tutorThreshold?: string;
  description: string;
  paymentNote?: string;
  imageUrl?: string;
  location: string;
  sexRestriction: string;
  userBiologicalSex?: string;
}): Promise<AiModerationResult> {
  const combinedText = [
    params.title,
    params.tutorThreshold,
    params.description,
    params.paymentNote,
    params.location,
  ]
    .filter(Boolean)
    .join('\n');
  return fetchModerationWithTimeout('/api/tasks/moderate', params, combinedText, 'task');
}

export async function moderateProfileContent(params: {
  nickname: string;
  bio?: string;
  avatarDataUrl?: string;
}): Promise<AiModerationResult> {
  const combinedText = [params.nickname, params.bio].filter(Boolean).join('\n');
  return fetchModerationWithTimeout('/api/profile/moderate', params, combinedText, 'profile');
}

export async function moderateGenericContent(params: {
  contextType: 'task' | 'profile' | 'review' | 'report' | 'general';
  text?: string;
  imageDataUrls?: string[];
}): Promise<AiModerationResult> {
  return fetchModerationWithTimeout(
    '/api/ai/moderate-content',
    params,
    params.text || '',
    params.contextType
  );
}

/**
 * Compress an image File to a JPEG data URL under ~220KB (suitable for Firestore document storage <= 240KB).
 */
export function compressImageFileToDataUrl(
  file: File,
  maxDimension = 900,
  initialQuality = 0.8
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round((img.width || 1) * scale));
        const height = Math.max(1, Math.round((img.height || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let quality = initialQuality;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 220000 && quality > 0.35) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
