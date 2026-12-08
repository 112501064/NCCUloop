export interface AiModerationResult {
  flagged: boolean;
  reasonZh: string;
  reasonEn: string;
}

const MODERATION_TIMEOUT_MS = 7000;

async function fetchModerationWithTimeout(
  url: string,
  payload: Record<string, unknown>,
  timeoutMs = MODERATION_TIMEOUT_MS
): Promise<AiModerationResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) return { flagged: false, reasonZh: '', reasonEn: '' };
    const data = (await res.json().catch(() => null)) as Partial<AiModerationResult> | null;
    if (!data || typeof data !== 'object') {
      return { flagged: false, reasonZh: '', reasonEn: '' };
    }
    return {
      flagged: data.flagged === true,
      reasonZh: typeof data.reasonZh === 'string' ? data.reasonZh : '',
      reasonEn: typeof data.reasonEn === 'string' ? data.reasonEn : '',
    };
  } catch {
    return { flagged: false, reasonZh: '', reasonEn: '' };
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
  return fetchModerationWithTimeout('/api/tasks/moderate', params);
}

export async function moderateProfileContent(params: {
  nickname: string;
  bio?: string;
  avatarDataUrl?: string;
}): Promise<AiModerationResult> {
  return fetchModerationWithTimeout('/api/profile/moderate', params);
}

export async function moderateGenericContent(params: {
  contextType: 'task' | 'profile' | 'review' | 'report' | 'general';
  text?: string;
  imageDataUrls?: string[];
}): Promise<AiModerationResult> {
  return fetchModerationWithTimeout('/api/ai/moderate-content', params);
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
