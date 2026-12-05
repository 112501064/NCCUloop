import 'dotenv/config';
import express from 'express';
import path from 'path';
import dns from 'node:dns/promises';
import net from 'node:net';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ALLOWED_PARSE_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'mbasic.facebook.com',
  'dcard.tw',
  'www.dcard.tw',
]);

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

async function fetchPublicSocialMetadata(rawUrl: string): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return '';
  }

  if (parsed.protocol !== 'https:') return '';
  if (parsed.username || parsed.password) return '';
  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_PARSE_HOSTS.has(hostname)) return '';

  try {
    const resolved = await dns.lookup(hostname, { all: true });
    if (!resolved.length || resolved.some((entry) => isPrivateOrBlockedIp(entry.address))) {
      return '';
    }
  } catch {
    return '';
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
    if (!res.ok || res.status >= 300) return '';
    const html = (await res.text()).slice(0, 300_000);
    const matches: string[] = [];
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch?.[1]) matches.push(`Title: ${titleMatch[1].trim()}`);

    const ogTitle =
      html.match(/property=["']og:title["'][^>]*content=["']([^"']+)["']/i) ||
      html.match(/content=["']([^"']+)["'][^>]*property=["']og:title["']/i);
    if (ogTitle?.[1]) matches.push(`OG Title: ${ogTitle[1].trim()}`);

    const ogDesc =
      html.match(/property=["']og:description["'][^>]*content=["']([^"']+)["']/i) ||
      html.match(/content=["']([^"']+)["'][^>]*property=["']og:description["']/i) ||
      html.match(/name=["']description["'][^>]*content=["']([^"']+)["']/i);
    if (ogDesc?.[1]) matches.push(`OG Description: ${ogDesc[1].trim()}`);

    return matches.join('\n').slice(0, 3000);
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

const SUPPORT_SYSTEM_INSTRUCTION = `你是「LOOP NCCU 政大圈圈」的智慧客服小幫手，專門協助國立政治大學的學生解決平台使用疑問。請用親切、清楚、精簡的語氣回答（支援繁體中文與英文，依使用者提問語言回覆）。

以下是政大圈圈的真實運作規則（請務必準確引用，切勿編造不存在的功能）：
1. **登入與實名安全**：僅限使用 \`@g.nccu.edu.tw\` 政大 Google 教育帳號登入，一人一號。註冊時填寫的「真實姓名」、「學籍與生理性別」在建立後會鎖定為唯讀防竄改；若生理性別或身分欄位誤填，請點擊客服對話內的「轉接管理員」並選擇「性別變更申請」提交人工覆核。
2. **匿名防護與雙向揭露**：發布任務時可勾選「匿名發布」（若選擇限定宿舍／廁所任務，為維護校園安全會自動關閉匿名並顯露身分）。一般匿名任務在雙方於聊天室或 Profile 彈窗雙向同意解除匿名後，才會顯示 \`暱稱（本名）\`。
3. **信任指數（Trust Score）與互助次數**：新會員初始信任指數為 90 分（上限 100），初始互助次數為 0。完成任務並收到對方 4–5 星評價可加 1–2 分，3 星不加減分，1–2 星扣 3 分；經管理員裁決確認違規或惡意檢舉者扣 10 分。同位對象每 24 小時最多計入 1 次互助次數。
4. **接單審核與糾紛處理**：接單後為 \`pending_approval\` 狀態，發布者會先看到接單者 Profile 與歷史評價彈窗，確認同意後才開啟 1 對 1 聊天室（未確認同意前任務仍保留於大廳）。若交易發生糾紛，可在聊天室右上角點擊舉報並上傳截圖憑證，對話將立即暫時凍結（\`under_review\`），不直接扣分，由管理員結合 AI 風險摘要人工裁決。
5. **8 大任務分類與功能**：包含資源共享、緊急求救、失物招領、二手用品、交通共乘、揪團、家教伴讀、其他任務；支援聊天室圖片上傳、自動雙語翻譯、一鍵加入行事曆與手機深淺色模式。

如果問題涉及個人帳號資料修改、嚴重糾紛申訴、Bug 排查或需要真人管理員介入，請明確引導使用者點擊畫面頂部的「轉接管理員」按鈕送出案件。`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/support/chat', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const { messages, lang } = req.body as {
      messages?: Array<{ role: 'user' | 'assistant'; text: string }>;
      lang?: 'zh' | 'en';
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'messages array is required.' });
      return;
    }

    const contents = messages
      .slice(-10)
      .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0)
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.text.trim().slice(0, 1500) }],
      }));

    if (contents.length === 0) {
      res.status(400).json({ error: 'At least one non-empty message is required.' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction:
            lang === 'en'
              ? `${SUPPORT_SYSTEM_INSTRUCTION}\n\nRespond primarily in concise, friendly English unless the user writes in Traditional Chinese.`
              : SUPPORT_SYSTEM_INSTRUCTION,
        },
      });

      const replyText = response.text?.trim();
      if (!replyText) {
        res.status(502).json({ error: 'Empty response from AI support model.' });
        return;
      }

      res.json({ reply: replyText });
    } catch (error) {
      console.error('Support chat API error:', error);
      res.status(502).json({
        error:
          error instanceof Error
            ? error.message
            : 'Failed to generate AI support response.',
      });
    }
  });

  app.post('/api/tasks/polish', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const { title, description, category, locationName, lang } = req.body as {
      title?: string;
      description?: string;
      category?: string;
      locationName?: string;
      lang?: 'zh' | 'en';
    };

    const safeTitle = typeof title === 'string' ? title.trim().slice(0, 160) : '';
    const safeDesc = typeof description === 'string' ? description.trim().slice(0, 1500) : '';
    const safeCat = typeof category === 'string' ? category.trim().slice(0, 40) : 'other';
    const safeLoc = typeof locationName === 'string' ? locationName.trim().slice(0, 80) : '政大校園';

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const prompt = `請幫政大學生把這則校園互助任務潤飾得更清楚、有禮貌、容易一目瞭然，保留原本所有事實（金額、數量、時間、地點不要憑空捏造），直接輸出結構化 JSON。
語言偏好：${lang === 'en' ? 'English' : '繁體中文'}
任務分類：${safeCat}
地點：${safeLoc}
原標題：${safeTitle || '(未填寫，請依分類與地點產生精簡清楚標題)'}
原內容：${safeDesc || '(未填寫，請依分類與地點產生清楚簡潔的互助說明)'}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
            },
            required: ['title', 'description'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}') as { title?: string; description?: string };
      if (!parsed.title && !parsed.description) {
        res.status(502).json({ error: 'Empty AI polish output.' });
        return;
      }
      res.json({
        title: (parsed.title || safeTitle).trim().slice(0, 140),
        description: (parsed.description || safeDesc).trim().slice(0, 1500),
      });
    } catch (error) {
      console.error('Task polish API error:', error);
      res.status(502).json({ error: 'Failed to polish task text.' });
    }
  });

  app.post('/api/tasks/parse-link', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const { input, lang } = req.body as { input?: string; lang?: 'zh' | 'en' };
    const safeInput = typeof input === 'string' ? input.trim().slice(0, 3000) : '';
    if (!safeInput) {
      res.status(400).json({ error: 'input is required.' });
      return;
    }

    const urlMatch = safeInput.match(/https:\/\/[^\s]+/i);
    let scrapedContext = '';
    if (urlMatch?.[0]) {
      scrapedContext = await fetchPublicSocialMetadata(urlMatch[0]);
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const prompt = `你是國立政治大學校園互助平台 LOOP NCCU 的貼文解析助手。
使用者貼上了來自政大交流版（Facebook）或 Dcard 校板的連結或貼文文字，請協助整理成可直接填入任務表單的結構化欄位。
可用分類 category 僅限以下 8 個值之一：
- leftovers（資源共享：剩食、飲料零食分享、免費物資）
- emergency（緊急求救：衛生棉、列印、急借物品）
- lost_found（失物招領）
- marketplace（二手用品：課本、家電、轉賣）
- traffic（交通共乘：順風車、計程車分攤、車票）
- group_buy（揪團：團購飲料食物、運動揪團）
- tutor（家教伴讀：徵家教、徵伴讀、問功課）
- other（其他任務）

地點 locationName 請優先對應政大常見地標（如：總圖書館、商學院、達賢圖書館、莊敬外舍、莊敬一～三舍、自強十舍、自強一～九舍、山下校門口、麥側、綜院、山上綜合大樓），若無明確地點請回傳空字串。
若貼文為純網址且無公開預覽內容（scrapedContext 為空），請依據網址片段或誠實保留合理預設並設定 needsManualCheck=true，切勿憑空編造具體價格或時間。

語言：${lang === 'en' ? 'English' : '繁體中文'}
使用者輸入：
${safeInput}

抓取到的公開 Meta 資訊：
${scrapedContext || '(無法取得或無公開 Meta，請依輸入文字與網址結構推斷)'}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              category: { type: Type.STRING },
              locationName: { type: Type.STRING },
              priceType: { type: Type.STRING },
              rewardAmount: { type: Type.NUMBER },
              quotaCount: { type: Type.NUMBER },
              remainingMinutes: { type: Type.NUMBER },
              tutorThreshold: { type: Type.STRING },
              needsManualCheck: { type: Type.BOOLEAN },
            },
            required: ['title', 'description', 'category', 'priceType', 'rewardAmount'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}') as Record<string, unknown>;
      const allowedCats = new Set([
        'leftovers',
        'emergency',
        'lost_found',
        'marketplace',
        'traffic',
        'group_buy',
        'tutor',
        'other',
      ]);
      const category =
        typeof parsed.category === 'string' && allowedCats.has(parsed.category)
          ? parsed.category
          : 'other';

      res.json({
        title: typeof parsed.title === 'string' ? parsed.title.trim().slice(0, 140) : '',
        description:
          typeof parsed.description === 'string' ? parsed.description.trim().slice(0, 1500) : '',
        category,
        locationName: typeof parsed.locationName === 'string' ? parsed.locationName.trim() : '',
        priceType: parsed.priceType === 'fixed' ? 'fixed' : 'free',
        rewardAmount:
          typeof parsed.rewardAmount === 'number' && Number.isFinite(parsed.rewardAmount)
            ? Math.max(0, Math.min(50000, Math.round(parsed.rewardAmount)))
            : 0,
        quotaCount:
          typeof parsed.quotaCount === 'number' && Number.isFinite(parsed.quotaCount)
            ? Math.max(1, Math.min(999, Math.round(parsed.quotaCount)))
            : 1,
        remainingMinutes:
          typeof parsed.remainingMinutes === 'number' && Number.isFinite(parsed.remainingMinutes)
            ? Math.max(30, Math.min(10080, Math.round(parsed.remainingMinutes)))
            : 120,
        tutorThreshold:
          typeof parsed.tutorThreshold === 'string' ? parsed.tutorThreshold.trim().slice(0, 160) : '',
        needsManualCheck: Boolean(parsed.needsManualCheck) || !scrapedContext,
      });
    } catch (error) {
      console.error('Task parse-link API error:', error);
      res.status(502).json({ error: 'Failed to parse link or text.' });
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
