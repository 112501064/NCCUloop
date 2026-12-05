import 'dotenv/config';
import express from 'express';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const SUPPORT_SYSTEM_INSTRUCTION = `你是「NCCU Loop 政大圈圈」的智慧客服小幫手，專門協助國立政治大學的學生解決平台使用疑問。請用親切、清楚、精簡的語氣回答（支援繁體中文與英文，依使用者提問語言回覆）。

以下是政大圈圈的真實運作規則（請務必準確引用，切勿編造不存在的功能）：
1. **登入與實名安全**：僅限使用 \`@g.nccu.edu.tw\` 政大 Google 教育帳號登入，一人一號。註冊時填寫的「真實姓名」、「學籍與生理性別」在建立後會鎖定為唯讀防竄改；若生理性別或身分欄位誤填，請點擊客服對話內的「轉接／留言給管理員」並選擇「性別變更申請」提交人工覆核。
2. **匿名防護與雙向揭露**：發布任務時可勾選「匿名發布」（若選擇生理性別限制任務，為維護宿區安全會自動關閉匿名並顯露身分）。一般匿名任務在雙方於聊天室或 Profile 彈窗雙向同意解除匿名後，才會顯示 \`暱稱（本名）\`。
3. **信任指數（Trust Score）與互助次數**：新會員初始信任指數為 90 分（上限 100），初始互助次數為 0。完成任務並收到對方 4–5 星評價可加 1–2 分，3 星不加減分，1–2 星扣 3 分；經管理員裁決確認違規或惡意檢舉者扣 10 分。同位對象每 24 小時最多計入 1 次互助次數。
4. **接單審核與糾紛處理**：接單後為 \`pending_approval\` 狀態，發布者會先看到接單者 Profile 與歷史評價彈窗，確認同意後才開啟 1 對 1 聊天室。若交易發生糾紛，可在聊天室右上角點擊舉報並上傳截圖憑證，對話將立即暫時凍結（\`under_review\`），不直接扣分，由管理員結合 AI 風險摘要人工裁決。
5. **7 大任務分類與功能**：包含即時剩食、緊急求救、失物招領、二手用品、交通共乘、揪團、家教伴讀；支援聊天室自動雙語翻譯、一鍵加入 Google 行事曆，以及深色模式跟隨系統外觀自動切換。

如果問題涉及個人帳號資料修改、嚴重糾紛申訴、Bug 排查或需要真人管理員介入，請明確引導使用者點擊畫面中的「直接轉接／留言給管理員」按鈕送出案件。`;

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
          temperature: 0.4,
          maxOutputTokens: 500,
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
