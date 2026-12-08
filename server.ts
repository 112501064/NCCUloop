import 'dotenv/config';
import express from 'express';
import path from 'path';
import dns from 'node:dns/promises';
import net from 'node:net';
import { GoogleGenAI, Type, type GenerateContentParameters } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const PRIMARY_GEMINI_MODEL = 'gemini-2.5-flash';
const FALLBACK_GEMINI_MODEL = 'gemini-4-hydrogen';

const ALLOWED_PARSE_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'mbasic.facebook.com',
  'fb.com',
  'www.fb.com',
  'l.facebook.com',
  'dcard.tw',
  'www.dcard.tw',
]);

function getGeminiApiKey(): string | null {
  const raw = (
    process.env.GEMINI_API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
    ''
  ).trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY') return null;
  return raw;
}

function serverRedlineFallback(
  text: string,
  contextType: 'task' | 'profile' | 'review' | 'report' | 'general' = 'general'
): { flagged: boolean; reasonZh: string; reasonEn: string } {
  const normalized = (text || '').trim();
  if (!normalized) return { flagged: false, reasonZh: '', reasonEn: '' };
  if (
    contextType === 'profile' &&
    /(官方管理員|系統管理員|政大圈圈官方|super\s*admin)/i.test(normalized)
  ) {
    return {
      flagged: true,
      reasonZh: '暱稱或自介不可冒充平台官方管理員身分',
      reasonEn: 'Profiles may not impersonate platform administrators.',
    };
  }
  if (/(代考|槍手考試|代寫論文|代寫報告|代寫作業|幫忙考試|替考)/i.test(normalized)) {
    return {
      flagged: true,
      reasonZh: '內容涉及代考或代寫作業／論文等違反學術誠信行為',
      reasonEn: 'Academic dishonesty is strictly prohibited.',
    };
  }
  if (
    /(海洛因|安非他命|大麻|搖頭丸|k他命|吸毒|販毒|毒品|電子煙|加熱菸|菸酒代購|處方藥|安眠藥|鎮定劑|槍枝|子彈|炸彈)/i.test(
      normalized
    )
  ) {
    return {
      flagged: true,
      reasonZh: '內容涉及違禁品、菸酒、電子煙、武器或管制／處方藥品',
      reasonEn: 'Prohibited items, weapons, or controlled substances are not allowed.',
    };
  }
  if (
    contextType !== 'report' &&
    /(援交|性交易|約砲|約炮|包養|賣淫|裸照|色情片|人頭帳戶|洗錢)/i.test(normalized)
  ) {
    return {
      flagged: true,
      reasonZh: '內容涉及色情不當交易或詐騙洗錢紅線',
      reasonEn: 'Explicit solicitation or fraud is strictly prohibited.',
    };
  }
  return { flagged: false, reasonZh: '', reasonEn: '' };
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function isModelNotFoundError(err: unknown): boolean {
  if (!err) return false;
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  return (
    status === 404 ||
    /NOT_FOUND|404|model.*not found|is not supported/i.test(msg)
  );
}

async function generateWithTimeoutAndFallback(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParameters, 'model'>,
  timeoutMs = 15000
) {
  const callModel = async (model: string) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        ai.models.generateContent({ ...params, model }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            const timeoutErr = new Error('AI_TIMEOUT');
            timeoutErr.name = 'TimeoutError';
            reject(timeoutErr);
          }, timeoutMs);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  try {
    return await callModel(PRIMARY_GEMINI_MODEL);
  } catch (err) {
    if (isModelNotFoundError(err)) {
      return await callModel(FALLBACK_GEMINI_MODEL);
    }
    throw err;
  }
}

function getTaipeiNowInfo(): {
  isoLocal: string;
  weekdayZh: string;
  defaultDeadlineIso: string;
} {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const isoLocal = fmt.format(now).replace(' ', 'T');
  const weekdayZh = new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei',
    weekday: 'long',
  }).format(now);
  const plusTwoHours = new Date(now.getTime() + 120 * 60000);
  const defaultDeadlineIso = fmt.format(plusTwoHours).replace(' ', 'T');
  return { isoLocal, weekdayZh, defaultDeadlineIso };
}

function isPrivateOrBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4) return true;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fe80:') ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

function detectSocialPlatform(rawUrl: string): 'facebook' | 'dcard' | 'generic' {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    if (host.includes('facebook.com') || host.includes('fb.com')) return 'facebook';
    if (host.includes('dcard.tw')) return 'dcard';
    return 'generic';
  } catch {
    return 'generic';
  }
}

function isBlockedOrLoginWallHtml(
  title: string,
  description: string,
  platform: 'facebook' | 'dcard' | 'generic'
): boolean {
  const combined = `${title} ${description}`.trim();
  if (!combined) return true;
  if (
    /log\s*in\s*to\s*facebook|登入\s*facebook|you\s*must\s*log\s*in|just\s*a\s*moment|attention\s*required|cloudflare|verify\s*you\s*are\s*human|access\s*denied/i.test(
      combined
    )
  ) {
    return true;
  }
  if (
    platform === 'facebook' &&
    (!description || description.length < 12) &&
    /^facebook$/i.test(title.trim())
  ) {
    return true;
  }
  if (
    platform === 'dcard' &&
    (!description || description.length < 12) &&
    /^dcard$/i.test(title.trim())
  ) {
    return true;
  }
  return false;
}

async function fetchPublicSocialMetadata(rawUrl: string): Promise<{
  content: string;
  blocked: boolean;
  platform: 'facebook' | 'dcard' | 'generic';
}> {
  const platform = detectSocialPlatform(rawUrl);
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { content: '', blocked: true, platform };
  }

  if (parsed.protocol !== 'https:') {
    return { content: '', blocked: true, platform };
  }
  if (parsed.username || parsed.password) {
    return { content: '', blocked: true, platform };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_PARSE_HOSTS.has(hostname)) {
    return { content: '', blocked: true, platform };
  }

  try {
    const resolved = await dns.lookup(hostname, { all: true });
    if (!resolved.length || resolved.some((entry) => isPrivateOrBlockedIp(entry.address))) {
      return { content: '', blocked: true, platform };
    }
  } catch {
    return { content: '', blocked: true, platform };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; NCCULoopLinkParser/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!res.ok || res.status >= 300) {
      return { content: '', blocked: true, platform };
    }
    const html = (await res.text()).slice(0, 300_000);

    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const pageTitle = titleMatch?.[1]?.trim() || '';

    const ogTitle =
      html.match(/property=["']og:title["'][^>]*content=["']([^"']+)["']/i) ||
      html.match(/content=["']([^"']+)["'][^>]*property=["']og:title["']/i);
    const ogTitleText = ogTitle?.[1]?.trim() || '';

    const ogDesc =
      html.match(/property=["']og:description["'][^>]*content=["']([^"']+)["']/i) ||
      html.match(/content=["']([^"']+)["'][^>]*property=["']og:description["']/i) ||
      html.match(/name=["']description["'][^>]*content=["']([^"']+)["']/i);
    const ogDescText = ogDesc?.[1]?.trim() || '';

    if (isBlockedOrLoginWallHtml(ogTitleText || pageTitle, ogDescText, platform)) {
      return { content: '', blocked: true, platform };
    }

    const matches: string[] = [];
    if (pageTitle) matches.push(`Title: ${pageTitle}`);
    if (ogTitleText && ogTitleText !== pageTitle) matches.push(`OG Title: ${ogTitleText}`);
    if (ogDescText) matches.push(`OG Description: ${ogDescText}`);

    const joined = matches.join('\n').slice(0, 3000);
    return {
      content: joined,
      blocked: joined.length < 18,
      platform,
    };
  } catch {
    return { content: '', blocked: true, platform };
  } finally {
    clearTimeout(timer);
  }
}

const SUPPORT_SYSTEM_INSTRUCTION = `你是「LOOP NCCU (政大圈圈)」的智慧客服小幫手，專門協助國立政治大學的同學解決平台使用疑問。請以親切、條理清晰且精簡的語氣回覆（預設繁體中文；若使用者以英文提問則以簡潔自然的英文回覆）。

以下是「LOOP NCCU (政大圈圈)」的完整真實平台規格與知識庫，請嚴格依據以下規則回答，絕不可編造不存在的功能或規則：

1. **帳號與生理性別鎖定機制**：
   - 僅限使用政大 Google 教育信箱 \`@g.nccu.edu.tw\` 登入（**不支援舊制 \`@nccu.edu.tw\`**），採一人一號實名防偽制。
   - 註冊完成後，「系級」、「真實姓名」與「生理性別」皆鎖定為唯讀防竄改。
   - 若生理性別誤選或有變更需求，請點擊視窗上的「**轉接管理員**」按鈕，選擇「性別變更申請」並提交證明文件由管理員人工覆核。

2. **9 大任務分類、門檻與互助方向篩選**：
   - 平台提供 9 大任務分類：**資源共享**、**緊急求救**、**失物招領**、**二手用品**、**交通共乘**、**揪團**、**家教伴讀**、**線上互助（填問卷／線上諮詢，免填實體地點與面交）**、**其他任務**。
   - 其中「家教伴讀」支援設定接單門檻（例如多益 TOEIC、雅思 IELTS、學測前標／頂標、修過該科且成績 85+ 等）。
   - 任務大廳支援「**互助方向**」篩選（**全部 / 對方求助 / 對方提供**），並支援將編輯中任務「**儲存草稿**」（僅儲存於個人「我的任務管理 > 草稿」頁籤，不會公開到大廳）。

3. **宿區性別隔離與實名驗證**：
   - 凡涉及「宿舍／廁所」的任務（例如莊敬外舍、莊敬一～三舍、自強十舍等女宿，或自強一～九舍等男宿）皆採**男女嚴格隔離與互相隱蔽**，異性帳號完全無法瀏覽該任務。
   - 宿區／廁所任務強制實名驗證，系統會自動關閉匿名功能並顯露雙方真實身分，以維護校園宿舍安全。

4. **全站 AI 安全審核、信任指數 (< 60 限制) 與匿名保護**：
   - 任務內容、個人頭像／暱稱／簡介、評價留言與照片、舉報文字與截圖均經過 AI 多模態安全審核；若明確觸犯違規紅線，系統會阻擋送出、即時扣除 **5 分** 信任指數，並於警告視窗提供「**向管理員提出上訴**」按鈕申請人工複核恢復分數。
   - 信任指數低於 **60 分** 將暫停發佈任務與申請接單功能，須透過累計互助好評或向管理員上訴恢復至 60 分以上。
   - 新帳號初始信任指數為 **90 分**，上限 100 分；進入 1 對 1 聊天室後，**雙方互相點選同意解鎖身分**才會顯示真實姓名。

5. **糾紛舉報、取消共識與封鎖機制**：
   - 若在合作過程中遭遇放鳥、騷擾或金錢／物資糾紛，可點擊聊天室右上角 \`•••\` 選單中的「舉報」並上傳截圖證據；舉報送出後對話將即時凍結交由管理員審核，並於舉報送出後詢問是否同時封鎖對方。
   - 經管理員查證屬實違規者扣除 **10 分**；若為惡意濫用檢舉者，檢舉人亦將扣除 **10 分**（達 2 次停用檢舉 7 天）。
   - 雙方「協商取消」同意後：若由**發佈者**發起取消，父任務將直接結束下架；若由**接單者**發起取消，僅解除該筆子訂單並將名額釋出回大廳。

6. **行事曆整合**：
   - 聊天室右上角 \`•••\` 選單支援匯出至 **Google 日曆**，或下載標準 **\`.ics\` 行事曆檔案**。「個人（Profile）」頁面中也提供「**我的任務行事曆**」。

7. **例外處理與真人轉接**：
   - 若問題涉及個人帳號資料修改、特定訂單糾紛裁決、AI 誤判上訴或系統異常排查，請引導使用者點擊「**轉接管理員**」按鈕送出案件。`;

const POLISH_SYSTEM_INSTRUCTION = `你是「LOOP NCCU 政大圈圈」的校園互助貼文潤飾助手。
你會收到使用者填寫的「不可竄改的事實錨點（Fact Anchors）」以及目前的標題／內文草稿。請將貼文潤飾整理為清晰、條理分明、容易一眼看懂的「40–60 字左右」結構化政大校園互助摘要。

【絕對鐵律 — 必須 100% 遵守】
1. 嚴禁修改、模糊化或刪除任何既有的事實錨點：
   - 嚴禁改變或模糊「具體時間」（幾月幾日、幾點幾分不可改寫為「晚上」、「晚點」、「稍後」等模糊詞）。
   - 嚴禁改變或模糊「具體地點」（哪棟樓、幾樓、哪間教室、哪棟宿舍不可改寫為「附近」、「校內」等模糊詞；若為線上互助則保留「線上進行」）。
   - 嚴禁改變或刪除「物品名稱、品牌、規格、課程名稱」與「數量／名額」。
   - 嚴禁改變「價格金額（0 元免費或 NT$ 具體數字）」。
2. 嚴禁自行編造、猜測或新增任何使用者未提及的資訊（如未提及的截止時間、聯絡方式、折扣或附加條件）。
3. \`description\` 請精煉控制在約 40 至 60 個中文字（或約 25–40 個英文單字）以內的結構化摘要，清楚帶出目的／需求、關鍵條件與地點／時間（若原稿有更多必要細節可精簡條列保留）。
4. 輸出結構化 JSON：{ "title": string, "description": string }。`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/support/chat', async (req, res) => {
    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      res.status(503).json({
        code: 'AI_NOT_CONFIGURED',
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const { messages, lang } = req.body as {
      messages?: Array<{ role: 'user' | 'assistant'; text: string }>;
      lang?: 'zh' | 'en';
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ code: 'BAD_REQUEST', error: 'messages array is required.' });
      return;
    }

    const sanitized = messages
      .slice(-12)
      .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0)
      .map((m) => ({
        role: (m.role === 'assistant' ? 'model' : 'user') as 'user' | 'model',
        text: m.text.trim().slice(0, 1500),
      }));

    if (sanitized.length === 0) {
      res.status(400).json({ code: 'BAD_REQUEST', error: 'At least one non-empty message is required.' });
      return;
    }

    // Merge consecutive same-role messages and ensure history starts with a user turn
    const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    for (const msg of sanitized) {
      if (contents.length === 0 && msg.role !== 'user') continue;
      const last = contents[contents.length - 1];
      if (last && last.role === msg.role) {
        last.parts[0].text = `${last.parts[0].text}\n${msg.text}`;
      } else {
        contents.push({ role: msg.role, parts: [{ text: msg.text }] });
      }
    }

    if (contents.length === 0) {
      res.status(400).json({ code: 'BAD_REQUEST', error: 'At least one user message is required.' });
      return;
    }

    try {
      const ai = createGeminiClient(apiKey);
      const response = await generateWithTimeoutAndFallback(
        ai,
        {
          contents,
          config: {
            systemInstruction:
              lang === 'en'
                ? `${SUPPORT_SYSTEM_INSTRUCTION}\n\nThe user's interface is set to English. Respond clearly in friendly English unless they write in Traditional Chinese, and refer to the button as "Contact Admin".`
                : SUPPORT_SYSTEM_INSTRUCTION,
          },
        },
        15000
      );

      const replyText = response.text?.trim();
      if (!replyText) {
        res.status(502).json({ code: 'EMPTY_REPLY', error: 'Empty response from AI support model.' });
        return;
      }

      res.json({ reply: replyText });
    } catch (error) {
      console.error('Support chat API error:', error);
      const isTimeout = error instanceof Error && error.message === 'AI_TIMEOUT';
      res.status(isTimeout ? 504 : 502).json({
        code: isTimeout ? 'AI_TIMEOUT' : 'AI_UPSTREAM_ERROR',
        error: isTimeout
          ? 'AI support request timed out.'
          : error instanceof Error
            ? error.message
            : 'Failed to generate AI support response.',
      });
    }
  });

  app.post('/api/tasks/polish', async (req, res) => {
    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      res.status(503).json({ code: 'AI_NOT_CONFIGURED', error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const {
      title,
      description,
      category,
      categoryLabel,
      mutualDirection,
      locationName,
      deadline,
      priceType,
      rewardAmount,
      quotaCount,
      tutorThreshold,
      lang,
    } = req.body as {
      title?: string;
      description?: string;
      category?: string;
      categoryLabel?: string;
      mutualDirection?: 'seeking_help' | 'offering_help';
      locationName?: string;
      deadline?: string;
      priceType?: 'free' | 'fixed';
      rewardAmount?: number;
      quotaCount?: number;
      tutorThreshold?: string;
      lang?: 'zh' | 'en';
    };

    const safeTitle = typeof title === 'string' ? title.trim().slice(0, 160) : '';
    const safeDesc = typeof description === 'string' ? description.trim().slice(0, 1500) : '';
    const safeCat = typeof category === 'string' ? category.trim().slice(0, 40) : 'other';
    const safeCatLabel = typeof categoryLabel === 'string' ? categoryLabel.trim().slice(0, 40) : safeCat;
    const isOnlineCat = safeCat === 'online_survey';
    const safeLoc = isOnlineCat
      ? '線上進行（免實體面交）'
      : typeof locationName === 'string' && locationName.trim()
        ? locationName.trim().slice(0, 80)
        : '政大校園';
    const safeDeadline = typeof deadline === 'string' ? deadline.trim().slice(0, 40) : '';
    const safeReward =
      priceType === 'free' || !Number.isFinite(Number(rewardAmount)) || Number(rewardAmount) <= 0
        ? 0
        : Math.round(Number(rewardAmount));
    const safeQuota =
      Number.isFinite(Number(quotaCount)) && Number(quotaCount) >= 1
        ? Math.min(999, Math.round(Number(quotaCount)))
        : 1;
    const safeDirectionLabel =
      mutualDirection === 'seeking_help' ? '我要求助（徵求協助）' : '我提供資源／服務';
    const safeTutor = typeof tutorThreshold === 'string' ? tutorThreshold.trim().slice(0, 100) : '';

    try {
      const ai = createGeminiClient(apiKey);
      const prompt = `請依循系統規範潤飾以下「LOOP NCCU 政大圈圈」任務貼文，並嚴格保留所有事實錨點：

【不可竄改的事實錨點 Fact Anchors】
- 任務分類：${safeCatLabel} (${safeCat})
- 互助方向：${safeDirectionLabel}
- 地點：${safeLoc}
- 截止時間：${safeDeadline || '未指定'}
- 價格／報酬：${safeReward === 0 ? '0 元免費互助' : `NT$ ${safeReward}`}
- 開放名額／數量：${safeQuota} 位／份${safeTutor ? `\n- 家教／伴讀門檻：${safeTutor}` : ''}
- 輸出語言偏好：${lang === 'en' ? 'English' : '繁體中文'}

【使用者輸入草稿】
- 原標題：${safeTitle || '(尚未填寫標題，請根據以上事實錨點產生精簡清楚標題，不可捏造細節)'}
- 原內文：${safeDesc || '(尚未填寫內文，請根據以上事實錨點整理清楚簡潔的互助說明，不可捏造細節)'}

請回傳 JSON：{ "title": "潤飾後的精簡標題（18字內）", "description": "約40-60字結構化清晰摘要（嚴格保留原草稿具體時間、地點、物品與數量）" }`;

      const response = await generateWithTimeoutAndFallback(
        ai,
        {
          contents: prompt,
          config: {
            systemInstruction: POLISH_SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: {
                  type: Type.STRING,
                  description: 'Polished concise title preserving exact item/location/fact anchors.',
                },
                description: {
                  type: Type.STRING,
                  description: 'Polished, neatly formatted description strictly preserving all time, building/room, item, price, and quantity facts.',
                },
              },
              required: ['title', 'description'],
            },
          },
        },
        15000
      );

      const parsed = JSON.parse(response.text || '{}') as { title?: string; description?: string };
      if (!parsed.title && !parsed.description) {
        res.status(502).json({ code: 'EMPTY_REPLY', error: 'Empty AI polish output.' });
        return;
      }
      res.json({
        title: (parsed.title || safeTitle).trim().slice(0, 140),
        description: (parsed.description || safeDesc).trim().slice(0, 1500),
      });
    } catch (error) {
      console.error('Task polish API error:', error);
      const isTimeout = error instanceof Error && error.message === 'AI_TIMEOUT';
      res.status(isTimeout ? 504 : 502).json({
        code: isTimeout ? 'AI_TIMEOUT' : 'AI_UPSTREAM_ERROR',
        error: 'Failed to polish task text.',
      });
    }
  });

  app.post('/api/tasks/parse-link', async (req, res) => {
    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      res.status(503).json({ code: 'AI_NOT_CONFIGURED', error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const { input, pastedText, lang } = req.body as {
      input?: string;
      pastedText?: string;
      lang?: 'zh' | 'en';
    };
    const safeInput = typeof input === 'string' ? input.trim().slice(0, 4000) : '';
    const safePasted = typeof pastedText === 'string' ? pastedText.trim().slice(0, 4000) : '';

    if (!safeInput && !safePasted) {
      res.status(400).json({ code: 'BAD_REQUEST', error: 'input or pastedText is required.' });
      return;
    }

    const urlMatch = safeInput.match(/https?:\/\/[^\s]+/i);
    const nonUrlText = safeInput.replace(/https?:\/\/[^\s]+/gi, '').trim();
    const isUrlOnly = Boolean(urlMatch?.[0]) && nonUrlText.length < 12 && !safePasted;

    let scrapedContext = '';
    let blockedPlatform: 'facebook' | 'dcard' | 'generic' = 'generic';
    let wasBlocked = false;

    if (urlMatch?.[0] && !safePasted) {
      const normalizedUrl = urlMatch[0].replace(/^http:\/\//i, 'https://');
      const scraped = await fetchPublicSocialMetadata(normalizedUrl);
      scrapedContext = scraped.content;
      wasBlocked = scraped.blocked;
      blockedPlatform = scraped.platform;
    }

    // Track 1 anti-bot / private link short-circuit: prompt user gracefully to paste post body
    if (isUrlOnly && (wasBlocked || !scrapedContext)) {
      res.json({
        requiresManualPaste: true,
        blockedPlatform,
      });
      return;
    }

    const textForGemini = [safePasted, nonUrlText, scrapedContext]
      .filter((s) => s && s.trim().length > 0)
      .join('\n\n')
      .slice(0, 4500);

    if (!textForGemini) {
      res.json({
        requiresManualPaste: true,
        blockedPlatform,
      });
      return;
    }

    const { isoLocal, weekdayZh, defaultDeadlineIso } = getTaipeiNowInfo();

    try {
      const ai = createGeminiClient(apiKey);
      const prompt = `你是國立政治大學校園互助平台「LOOP NCCU 政大圈圈」的智慧貼文解析助手。
現在台北時間為：${isoLocal}（${weekdayZh}）。

請從以下政大交流版（Facebook）或 Dcard 貼文內容中，精準萃取出建立互助任務所需的結構化 JSON 欄位：

1. \`category\`（僅限以下 9 個英文代碼之一）：
   - \`leftovers\`：資源共享（剩食、飲料零食分享、免費食物物資）
   - \`emergency\`：緊急求救（衛生棉、列印、急借物品、緊急協尋）
   - \`lost_found\`：失物招領（撿到或遺失物品、學生證、雨傘、耳機）
   - \`marketplace\`：二手用品（課本、家電、轉賣、出清）
   - \`traffic\`：交通共乘（順風車、計程車分攤、共乘、車票）
   - \`group_buy\`：揪團（團購飲料食物、運動揪團、湊免運）
   - \`tutor\`：家教伴讀（徵家教、徵伴讀、問功課、語言交換）
   - \`online_survey\`：線上互助（互相填問卷、Google 表單調查、線上諮詢、免面交）
   - \`other\`：其他任務

2. \`title\`：15 字以內的精簡物品或任務名稱（例如「微積分課本二手出清」、「麥側急借 Type-C 線」）。

3. \`location\`：若分類為 \`online_survey\` 請填「線上進行」；否則自動對應最接近的政大地標名稱（優先從以下標準名稱擇一：\`總圖書館\`、\`商學院\`、\`綜合大樓 / 綜院\`、\`達賢圖書館\`、\`莊敬外舍\`、\`莊敬一～三舍\`、\`自強十舍\`、\`自強一～九舍\`、\`藝文中心\`、\`山下校門口\`、\`麥側\`；若文中明確提到其他政大建築如「季陶樓」、「行政大樓」也可填入該具體地標；若完全未提及地點請填「總圖書館」）。

4. \`deadline\`：轉換為 \`YYYY-MM-DDTHH:mm\`（24 小時制，台北時間 UTC+8）格式。請依據現在時間（${isoLocal}）推算文中提到的日期或時間（例如「今晚 9 點」→ 今日 \`21:00\`）；若文中未明確提及截止時間，請填寫 \`${defaultDeadlineIso}\`。

5. \`price\`：免費或未標價填 \`0\`；若有價格或酬勞，請填入純數字新台幣金額（例如 \`150\`）。

6. \`description\`：保留原文關鍵事實（取貨時間、樓層教室、保存期限、交易方式等）整理為清楚易讀的任務說明。

7. \`quotaCount\`：開放名額或份數（預設 \`1\`）。
8. \`mutualDirection\`：若貼文者在求助／徵求／收購請填 \`seeking_help\`；若貼文者在提供／出售／送出／揪團請填 \`offering_help\`。
9. \`tutorThreshold\`：若為家教伴讀且有要求門檻（如多益 850+）則填入，否則填空字串 \`""\`。

輸出語言偏好：${lang === 'en' ? 'English (keep location matched to NCCU landmark)' : '繁體中文'}

待解析的貼文內容：
${textForGemini}`;

      const response = await generateWithTimeoutAndFallback(
        ai,
        {
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                category: { type: Type.STRING },
                title: { type: Type.STRING },
                location: { type: Type.STRING },
                deadline: { type: Type.STRING },
                price: { type: Type.NUMBER },
                description: { type: Type.STRING },
                quotaCount: { type: Type.INTEGER },
                mutualDirection: { type: Type.STRING },
                tutorThreshold: { type: Type.STRING },
              },
              required: ['category', 'title', 'location', 'deadline', 'price', 'description'],
            },
          },
        },
        15000
      );

      const parsed = JSON.parse(response.text || '{}') as Record<string, unknown>;
      const allowedCats = new Set([
        'leftovers',
        'emergency',
        'lost_found',
        'marketplace',
        'traffic',
        'group_buy',
        'tutor',
        'online_survey',
        'other',
      ]);
      const category =
        typeof parsed.category === 'string' && allowedCats.has(parsed.category)
          ? parsed.category
          : 'other';

      const rawTitle = typeof parsed.title === 'string' ? parsed.title.trim() : '';
      const title = rawTitle.slice(0, 15);
      const location =
        category === 'online_survey'
          ? '線上進行'
          : typeof parsed.location === 'string' && parsed.location.trim()
            ? parsed.location.trim().slice(0, 60)
            : '總圖書館';

      const rawDeadline = typeof parsed.deadline === 'string' ? parsed.deadline.trim() : '';
      const validDeadlineFormat = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(rawDeadline);
      const deadlineMs = validDeadlineFormat ? Date.parse(`${rawDeadline}:00+08:00`) : NaN;
      const deadline =
        validDeadlineFormat && Number.isFinite(deadlineMs) && deadlineMs > Date.now()
          ? rawDeadline
          : defaultDeadlineIso;

      const price =
        typeof parsed.price === 'number' && Number.isFinite(parsed.price)
          ? Math.max(0, Math.min(50000, Math.round(parsed.price)))
          : 0;

      const description =
        typeof parsed.description === 'string' ? parsed.description.trim().slice(0, 1500) : '';

      const quotaCount =
        typeof parsed.quotaCount === 'number' && Number.isFinite(parsed.quotaCount)
          ? Math.max(1, Math.min(999, Math.round(parsed.quotaCount)))
          : 1;

      const mutualDirection =
        parsed.mutualDirection === 'seeking_help' || parsed.mutualDirection === 'offering_help'
          ? parsed.mutualDirection
          : undefined;

      const tutorThreshold =
        typeof parsed.tutorThreshold === 'string' ? parsed.tutorThreshold.trim().slice(0, 100) : '';

      res.json({
        requiresManualPaste: false,
        category,
        title,
        location,
        deadline,
        price,
        description,
        quotaCount,
        mutualDirection,
        tutorThreshold,
      });
    } catch (error) {
      console.error('Task parse-link API error:', error);
      const isTimeout = error instanceof Error && error.message === 'AI_TIMEOUT';
      res.status(isTimeout ? 504 : 502).json({
        code: isTimeout ? 'AI_TIMEOUT' : 'AI_UPSTREAM_ERROR',
        error: 'Failed to parse link or text.',
      });
    }
  });

  app.post('/api/tasks/moderate', async (req, res) => {
    const apiKey = getGeminiApiKey();
    const {
      title,
      category,
      tutorThreshold,
      description,
      paymentNote,
      imageUrl,
      location,
      sexRestriction,
      userBiologicalSex,
    } = req.body as {
      title?: string;
      category?: string;
      tutorThreshold?: string;
      description?: string;
      paymentNote?: string;
      imageUrl?: string;
      location?: string;
      sexRestriction?: string;
      userBiologicalSex?: string;
    };

    const combinedFallbackText = [title, tutorThreshold, description, paymentNote, location]
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .join('\n');

    if (!apiKey) {
      res.json(serverRedlineFallback(combinedFallbackText, 'task'));
      return;
    }

    const safeTitle = typeof title === 'string' ? title.trim().slice(0, 200) : '';
    const safeDesc = typeof description === 'string' ? description.trim().slice(0, 1500) : '';
    const safeCat = typeof category === 'string' ? category.trim().slice(0, 40) : '';
    const safeTutor = typeof tutorThreshold === 'string' ? tutorThreshold.trim().slice(0, 120) : '';
    const safePayNote = typeof paymentNote === 'string' ? paymentNote.trim().slice(0, 200) : '';
    const safeLoc = typeof location === 'string' ? location.trim().slice(0, 100) : '';
    const safeSexRes = typeof sexRestriction === 'string' ? sexRestriction.trim().slice(0, 20) : 'none';
    const safeUserSex = typeof userBiologicalSex === 'string' ? userBiologicalSex.trim().slice(0, 20) : '';
    const hasImage =
      typeof imageUrl === 'string' &&
      imageUrl.startsWith('data:image/') &&
      imageUrl.indexOf(',') !== -1;

    if (!safeTitle && !safeDesc && !safePayNote && !hasImage) {
      res.json({ flagged: false });
      return;
    }

    try {
      const ai = createGeminiClient(apiKey);
      const contents: Array<any> = [];
      if (hasImage && imageUrl) {
        const commaIdx = imageUrl.indexOf(',');
        const mime = imageUrl.slice(5, commaIdx).split(';')[0] || 'image/jpeg';
        const base64Data = imageUrl.slice(commaIdx + 1);
        contents.push({
          inlineData: {
            mimeType: mime,
            data: base64Data,
          },
        });
      }

      const prompt = `你是國立政治大學校園互助平台「LOOP NCCU 政大圈圈」的發布前安全審核系統。
請嚴格檢查以下即將發布或修改的任務文字與附圖內容，判斷是否違反以下任一校園安全與平台規範：

【四大違規紅線】
1. 暴力、威脅恐嚇、危險物品，或違法／違規交易（例如：代考、代寫作業／論文、販售菸酒、電子煙、毒品、管制藥品、處方藥、違禁品等）。
2. 色情、性騷擾、猥褻露骨內容，或帶有性暗示／騷擾性質的徵友／約會請求（含照片裸露或低俗圖文）。
3. 明顯詐騙、老鼠會／資金盤、大量垃圾廣告推銷，或針對特定個人的人身攻擊、肉搜、霸凌與誹謗。
4. 違反政大宿舍或廁所生理性別隔離規範（例如：生理男性試圖徵求進入女宿「莊敬外舍／莊敬一～三舍／自強十舍」或女廁；生理女性試圖徵求進入男宿「自強一～九舍」或男廁；或試圖繞過宿區性別限制）。

【注意事項】
- 正常的校園互助（如急借衛生棉、徵共乘、剩食分享、課本二手買賣、正常家教徵求、失物招領、合法社團或運動揪團、學術問卷調查）請一律判定為 \`flagged: false\`，切勿過度誤殺。
- 僅當內容明顯觸犯上述 4 項紅線時才判定為 \`flagged: true\`，並用簡短精準的一句話說明具體違規原因。

【待審核任務資料】
- 分類：${safeCat}
- 家教／伴讀門檻：${safeTutor || '無'}
- 收款／費用備註：${safePayNote || '無'}
- 地點：${safeLoc || '未指定'}
- 貼文性別限制：${safeSexRes}（發布者登記生理性別：${safeUserSex || '未提供'}）
- 標題：${safeTitle}
- 內容說明：${safeDesc}

請回傳 JSON：{ "flagged": boolean, "reasonZh": "簡短繁體中文原因（未違規留空字串）", "reasonEn": "Short English reason (empty string if not flagged)" }`;
      contents.push(prompt);

      const response = await generateWithTimeoutAndFallback(
        ai,
        {
          contents,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                flagged: { type: Type.BOOLEAN },
                reasonZh: { type: Type.STRING },
                reasonEn: { type: Type.STRING },
              },
              required: ['flagged', 'reasonZh', 'reasonEn'],
            },
          },
        },
        5000
      );

      const parsed = JSON.parse(response.text || '{}') as {
        flagged?: boolean;
        reasonZh?: string;
        reasonEn?: string;
      };

      res.json({
        flagged: Boolean(parsed.flagged),
        reasonZh: typeof parsed.reasonZh === 'string' ? parsed.reasonZh.trim().slice(0, 160) : '',
        reasonEn: typeof parsed.reasonEn === 'string' ? parsed.reasonEn.trim().slice(0, 160) : '',
      });
    } catch (error) {
      // Fail-open with local red-line keyword safeguard on upstream outage or 5s timeout
      console.error('Task moderation API error (fail-safe):', error);
      res.json(serverRedlineFallback(combinedFallbackText, 'task'));
    }
  });

  app.post('/api/profile/moderate', async (req, res) => {
    const apiKey = getGeminiApiKey();
    const { nickname, bio, avatarDataUrl } = req.body as {
      nickname?: string;
      bio?: string;
      avatarDataUrl?: string;
    };
    const profileFallbackText = [nickname, bio]
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .join('\n');

    if (!apiKey) {
      res.json(serverRedlineFallback(profileFallbackText, 'profile'));
      return;
    }

    const safeNickname = typeof nickname === 'string' ? nickname.trim().slice(0, 64) : '';
    const safeBio = typeof bio === 'string' ? bio.trim().slice(0, 300) : '';

    try {
      const ai = createGeminiClient(apiKey);
      const contents: Array<any> = [];

      let prompt = `你是國立政治大學校園互助平台「LOOP NCCU 政大圈圈」的用戶資料審核系統。
請檢查以下用戶準備更新的個人資料是否涉及違規紅線：
1. 暱稱與自我介紹文字：檢查是否包含髒話辱罵、人身攻擊、肉搜、色情徵友／騷擾、違法交易廣告，或冒充官方管理員（如 Admin、管理員、官方客服）。
`;
      if (avatarDataUrl && typeof avatarDataUrl === 'string' && avatarDataUrl.startsWith('data:image/')) {
        const commaIdx = avatarDataUrl.indexOf(',');
        if (commaIdx !== -1) {
          const mime = avatarDataUrl.slice(5, commaIdx).split(';')[0] || 'image/jpeg';
          const base64Data = avatarDataUrl.slice(commaIdx + 1);
          contents.push({
            inlineData: {
              mimeType: mime,
              data: base64Data,
            },
          });
          prompt += `2. 同時請檢查附帶的頭像圖片是否包含色情裸露、血腥暴力、仇恨符號或嚴重不雅內容。\n`;
        }
      }

      prompt += `\n待審核暱稱：「${safeNickname}」\n待審核自我介紹：「${safeBio || '（未填寫）'}」\n請回傳 JSON：{ "flagged": boolean, "reasonZh": "簡短原因", "reasonEn": "Short reason" }`;
      contents.push(prompt);

      const response = await generateWithTimeoutAndFallback(
        ai,
        {
          contents,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                flagged: { type: Type.BOOLEAN },
                reasonZh: { type: Type.STRING },
                reasonEn: { type: Type.STRING },
              },
              required: ['flagged', 'reasonZh', 'reasonEn'],
            },
          },
        },
        5000
      );

      const parsed = JSON.parse(response.text || '{}') as {
        flagged?: boolean;
        reasonZh?: string;
        reasonEn?: string;
      };

      res.json({
        flagged: Boolean(parsed.flagged),
        reasonZh: typeof parsed.reasonZh === 'string' ? parsed.reasonZh.trim().slice(0, 160) : '',
        reasonEn: typeof parsed.reasonEn === 'string' ? parsed.reasonEn.trim().slice(0, 160) : '',
      });
    } catch (error) {
      console.error('Profile moderation error (fail-safe):', error);
      res.json(serverRedlineFallback(profileFallbackText, 'profile'));
    }
  });

  app.post('/api/ai/moderate-content', async (req, res) => {
    const apiKey = getGeminiApiKey();
    const { contextType, text, imageDataUrls } = req.body as {
      contextType?: 'task' | 'profile' | 'review' | 'report' | 'general';
      text?: string;
      imageDataUrls?: string[];
    };

    const safeContext = contextType || 'general';
    const safeText = typeof text === 'string' ? text.trim().slice(0, 2500) : '';

    if (!apiKey) {
      res.json(serverRedlineFallback(safeText, safeContext));
      return;
    }
    const validImages = Array.isArray(imageDataUrls)
      ? imageDataUrls
          .filter((u): u is string => typeof u === 'string' && u.startsWith('data:image/') && u.includes(','))
          .slice(0, 2)
      : [];

    if (!safeText && validImages.length === 0) {
      res.json({ flagged: false });
      return;
    }

    try {
      const ai = createGeminiClient(apiKey);
      const contents: Array<any> = [];
      for (const imgUrl of validImages) {
        const commaIdx = imgUrl.indexOf(',');
        const mime = imgUrl.slice(5, commaIdx).split(';')[0] || 'image/jpeg';
        const base64Data = imgUrl.slice(commaIdx + 1);
        contents.push({ inlineData: { mimeType: mime, data: base64Data } });
      }

      const contextHint =
        contextType === 'review'
          ? '互助評價留言與感謝照片（注意正常批評可接受，但嚴禁人身攻擊、髒話辱罵、揭露個資肉搜、色情或血腥圖像）'
          : contextType === 'report'
            ? '校園舉報事由與佐證截圖（注意：使用者正在描述遭遇的違規行為如騷擾或爭議，請容許客觀陳述事實；僅當文字或圖片本身屬於惡意謾罵污辱、偽造色情／血腥圖像或垃圾濫發時才標記為 flagged）'
            : contextType === 'profile'
              ? '個人資料暱稱、自我介紹與頭像（嚴禁冒充官方／管理員、髒話辱罵、色情、暴力或詐騙宣傳）'
              : '校園互助內容與附圖（嚴禁暴力／危險物品／代考代寫／違禁品、色情騷擾、詐騙垃圾廣告、人身攻擊或宿舍性別違規）';

      const prompt = `你是國立政治大學「LOOP NCCU 政大圈圈」全站多模態安全審核 AI。
審核情境：${contextHint}。
僅當輸入的文字或圖片明確違反校園安全紅線時回傳 \`flagged: true\`；正常互助與禮貌反饋一律回傳 \`flagged: false\`。

待審核文字內容：
${safeText || '（僅圖片）'}

請回傳 JSON：{ "flagged": boolean, "reasonZh": "簡短具體違規原因（未違規留空字串）", "reasonEn": "Short specific violation reason (empty if clean)" }`;
      contents.push(prompt);

      const response = await generateWithTimeoutAndFallback(
        ai,
        {
          contents,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                flagged: { type: Type.BOOLEAN },
                reasonZh: { type: Type.STRING },
                reasonEn: { type: Type.STRING },
              },
              required: ['flagged', 'reasonZh', 'reasonEn'],
            },
          },
        },
        5000
      );

      const parsed = JSON.parse(response.text || '{}') as {
        flagged?: boolean;
        reasonZh?: string;
        reasonEn?: string;
      };

      res.json({
        flagged: Boolean(parsed.flagged),
        reasonZh: typeof parsed.reasonZh === 'string' ? parsed.reasonZh.trim().slice(0, 160) : '',
        reasonEn: typeof parsed.reasonEn === 'string' ? parsed.reasonEn.trim().slice(0, 160) : '',
      });
    } catch (error) {
      console.error('Unified AI moderation error (fail-safe):', error);
      res.json(serverRedlineFallback(safeText, safeContext));
    }
  });

  app.post('/api/reports/triage', async (req, res) => {
    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      res.status(503).json({ code: 'AI_NOT_CONFIGURED', error: 'GEMINI_API_KEY is not configured.' });
      return;
    }

    const { reasonCategory, description, taskTitle, hasEvidence, chatMessagesText, lang } = req.body as {
      reasonCategory?: string;
      description?: string;
      taskTitle?: string;
      hasEvidence?: boolean;
      chatMessagesText?: string;
      lang?: 'zh' | 'en';
    };

    const safeCat = typeof reasonCategory === 'string' ? reasonCategory.slice(0, 60) : 'other';
    const safeDesc = typeof description === 'string' ? description.trim().slice(0, 1000) : '';
    const safeTitle = typeof taskTitle === 'string' ? taskTitle.trim().slice(0, 160) : '';
    const safeChat = typeof chatMessagesText === 'string' ? chatMessagesText.trim().slice(0, 2500) : '';

    try {
      const ai = createGeminiClient(apiKey);
      const prompt = `你是「LOOP NCCU 政大圈圈」管理員後台的案件初篩 AI 助手。請客觀、中立分析以下舉報案件與聊天對話脈絡，提供管理員精簡審核摘要與裁決建議。
- 任務名稱：${safeTitle || '未指定'}
- 舉報類別：${safeCat}
- 舉報者陳述：${safeDesc || '（無文字）'}
- 是否附帶截圖佐證：${hasEvidence ? '是' : '否'}
- 對話紀錄摘錄：
${safeChat || '（此為任務發佈前檢舉或尚無對話）'}

輸出語言：${lang === 'en' ? 'English' : '繁體中文'}
請回傳 JSON：
{
  "riskLevel": "high" | "medium" | "low",
  "summary": "100字以內的關鍵案情與爭議點摘要",
  "suggestedAction": "confirmed_violation" | "dismissed" | "malicious_report",
  "suggestedReason": "建議管理員採納該裁決的簡短理由（50字以內）"
}`;

      const response = await generateWithTimeoutAndFallback(
        ai,
        {
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                riskLevel: { type: Type.STRING },
                summary: { type: Type.STRING },
                suggestedAction: { type: Type.STRING },
                suggestedReason: { type: Type.STRING },
              },
              required: ['riskLevel', 'summary', 'suggestedAction', 'suggestedReason'],
            },
          },
        },
        12000
      );

      const parsed = JSON.parse(response.text || '{}') as Record<string, unknown>;
      res.json({
        riskLevel:
          parsed.riskLevel === 'high' || parsed.riskLevel === 'medium' || parsed.riskLevel === 'low'
            ? parsed.riskLevel
            : 'medium',
        summary: typeof parsed.summary === 'string' ? parsed.summary.trim().slice(0, 400) : '',
        suggestedAction:
          parsed.suggestedAction === 'confirmed_violation' ||
          parsed.suggestedAction === 'dismissed' ||
          parsed.suggestedAction === 'malicious_report'
            ? parsed.suggestedAction
            : 'dismissed',
        suggestedReason:
          typeof parsed.suggestedReason === 'string' ? parsed.suggestedReason.trim().slice(0, 200) : '',
      });
    } catch (error) {
      console.error('Report triage API error:', error);
      const isTimeout = error instanceof Error && error.message === 'AI_TIMEOUT';
      res.status(isTimeout ? 504 : 502).json({
        code: isTimeout ? 'AI_TIMEOUT' : 'AI_UPSTREAM_ERROR',
        error: 'Failed to generate AI report triage.',
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NCCU Loop server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
