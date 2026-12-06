import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  CHARCOAL_MODAL_HEADER,
  GLASS_MODAL_BACKDROP,
  GLASS_SEGMENTED_BAR,
  GLASS_SEGMENTED_PILL_ACTIVE,
  HIGH_CONTRAST_BUTTON,
  ICE_BLUE_GLASS_BADGE,
  IRIDESCENT_MODAL_FRAME,
  LIQUID_GLASS_CARD,
  MISTY_ICE_BLUE_GLOW,
  SPRING_PHYSICS,
} from '../utils/glass';
import {
  Language,
  UserProfile,
  FeedbackCategory,
  FeedbackItem,
} from '../types';
import {
  X,
  Bot,
  Send,
  Headphones,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  MessageSquareHeart,
  Clock,
} from 'lucide-react';
import { WheelPicker } from './WheelPicker';

interface FeedbackSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  myFeedbacks: FeedbackItem[];
  onSubmitFeedback: (category: FeedbackCategory, content: string) => Promise<boolean>;
  lang: Language;
}

interface SupportChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  suggestHandoff?: boolean;
  defaultCategory?: FeedbackCategory;
}

const FAQ_CHIPS: Array<{
  id: string;
  zh: string;
  en: string;
  category?: FeedbackCategory;
}> = [
  {
    id: 'sex_change',
    zh: '如何申請變更生理性別？',
    en: 'How to change biological sex?',
    category: 'sex_change',
  },
  {
    id: 'trust_score',
    zh: '信任指數如何計算？',
    en: 'How is Trust Score calculated?',
  },
  {
    id: 'dispute',
    zh: '遇到糾紛或惡意檢舉怎麼辦？',
    en: 'Disputes or false reports?',
    category: 'appeal',
  },
  {
    id: 'bug_suggestion',
    zh: '回報系統 Bug / 心得建議',
    en: 'Report bug / Suggestion',
    category: 'bug_report',
  },
];

function getBuiltinFaqAnswer(
  faqId: string,
  lang: Language
): { text: string; suggestHandoff?: boolean; defaultCategory?: FeedbackCategory } {
  if (faqId === 'sex_change') {
    return {
      suggestHandoff: true,
      defaultCategory: 'sex_change',
      text:
        lang === 'zh'
          ? 'LOOP NCCU 僅限使用 @g.nccu.edu.tw 政大 Google 教育信箱登入（不支援舊制 @nccu.edu.tw），一人一號。為維護宿舍／廁所限定任務的男女嚴格隔離與安全，註冊後系級、真實姓名與生理性別皆會鎖定防竄改。\n\n若需申請變更生理性別，請點擊右上角的「轉接管理員」，選擇「性別變更申請」並提交說明與證明文件，由管理員人工覆核處理！'
          : 'LOOP NCCU uses @g.nccu.edu.tw Google accounts only (legacy @nccu.edu.tw is unsupported). Major, real name, and biological sex are locked after signup to enforce dorm/restroom isolation.\n\nTo request a sex change, tap "Contact Admin" and choose "Sex Change Request" with verification proof.',
    };
  }
  if (faqId === 'trust_score') {
    return {
      text:
        lang === 'zh'
          ? '• 初始分數：新帳號初始信任指數為 90 分（上限 100 分）。\n• 匿名與實名：日常任務預設可匿名，發單與接單前可先預覽對方過往評價與信任指數；進入聊天室並由雙方互相點選同意後，才會解鎖真實姓名。（宿舍／廁所任務則強制實名且對異性完全隱藏）\n• 加扣分規則：完成任務獲得 4–5 星好評可加 1–2 分，1–2 星扣 3 分；經管理員查證屬實違規者扣 10 分，惡意濫用檢舉者亦扣 10 分。'
          : '• Initial Trust Score: 90 (max 100).\n• Anonymity & Preview: Daily tasks allow anonymity while letting both sides preview ratings & trust score first. Real names unlock only after mutual consent in chat (dorm/restroom tasks require real names and are hidden from opposite sex).\n• Violations / Malicious Reports: Confirmed violations deduct 10 pts; malicious reports also deduct 10 pts.',
    };
  }
  if (faqId === 'dispute') {
    return {
      suggestHandoff: true,
      defaultCategory: 'appeal',
      text:
        lang === 'zh'
          ? '若合作時遇到放鳥、騷擾或糾紛：\n1. 請點擊聊天室右上角「•••」置中選單中的「舉報」，並上傳截圖證據圖片。\n2. 送出舉報後，該對話將即時凍結（under_review）並互相隱藏，不會未審先扣分。\n3. 經管理員查證屬實違規者將扣 10 分信任指數；若查證為惡意濫用檢舉機制，檢舉人亦會被扣 10 分。若需補充申訴，歡迎點擊「轉接管理員」。'
          : 'If a dispute occurs:\n1. Open the "•••" menu in the top-right of the chat room, select Report, and upload evidence screenshots.\n2. The chat immediately freezes (under_review) and hides both sides without pre-judging.\n3. Confirmed violators lose 10 Trust Score points; malicious reporters also lose 10 points. Tap "Contact Admin" if you need further assistance.',
    };
  }
  return {
    suggestHandoff: true,
    defaultCategory: 'bug_report',
    text:
      lang === 'zh'
        ? '感謝協助優化 LOOP NCCU！如果您遇到系統異常、或想反映建議（也歡迎試試聊天室「•••」的一鍵匯出 Google 日曆／下載 .ics 檔案與個人頁「我的任務行事曆」），請點擊「轉接管理員」提交問題或建議，管理員會即時收到並回覆。'
        : 'Thanks for helping improve LOOP NCCU! Tap "Contact Admin" to send a bug report or feature suggestion directly to our admin team.',
  };
}

function getCategoryLabel(cat: FeedbackCategory, lang: Language): string {
  switch (cat) {
    case 'bug_report':
      return lang === 'zh' ? '問題回報' : 'Bug Report';
    case 'sex_change':
      return lang === 'zh' ? '性別變更申請' : 'Sex Change Request';
    case 'suggestion':
      return lang === 'zh' ? '使用心得建議' : 'Suggestion';
    case 'appeal':
      return lang === 'zh' ? '申訴協助' : 'Appeal & Support';
  }
}

export const FeedbackSupportModal: React.FC<FeedbackSupportModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  myFeedbacks,
  onSubmitFeedback,
  lang,
}) => {
  const [stage, setStage] = useState<'chat' | 'handoff' | 'history'>('chat');
  const [messages, setMessages] = useState<SupportChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text:
        lang === 'zh'
          ? `嗨 ${currentUser.nickname || currentUser.name}！我是 NCCU Loop 智慧客服機器人 🤖\n有關帳號安全、信任指數、糾紛處理或操作疑問，都可以點選下方快捷問題或直接輸入提問；若需真人協助，隨時可一鍵轉接管理員！`
          : `Hi ${currentUser.nickname || currentUser.name}! I'm the NCCU Loop Support Bot 🤖\nPick a quick topic below or ask anything. You can also message a human admin anytime!`,
    },
  ]);
  const [inputText, setInputText] = useState<string>('');
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string>('');

  // Stage 2: Direct admin ticket form
  const [ticketCategory, setTicketCategory] = useState<FeedbackCategory>('bug_report');
  const [ticketContent, setTicketContent] = useState<string>('');
  const [isSubmittingTicket, setIsSubmittingTicket] = useState<boolean>(false);
  const [ticketSubmitted, setTicketSubmitted] = useState<boolean>(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen && stage === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, stage, messages.length, isAiLoading]);

  if (!isOpen) return null;

  const openHandoff = (category?: FeedbackCategory) => {
    if (category) setTicketCategory(category);
    setTicketSubmitted(false);
    setStage('handoff');
  };

  const handleQuickFaq = (faq: (typeof FAQ_CHIPS)[number]) => {
    const label = lang === 'zh' ? faq.zh : faq.en;
    const answer = getBuiltinFaqAnswer(faq.id, lang);
    setAiError('');
    setMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'user', text: label },
      {
        id: `a_${Date.now() + 1}`,
        role: 'assistant',
        text: answer.text,
        suggestHandoff: answer.suggestHandoff,
        defaultCategory: answer.defaultCategory,
      },
    ]);
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isAiLoading) return;

    setAiError('');
    const userMsg: SupportChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputText('');

    // Fast keyword rule match before network call for ultra-snappy FAQ UX
    const lower = trimmed.toLowerCase();
    if (
      (lower.includes('生理性別') || lower.includes('改性別') || lower.includes('sex change')) &&
      (lower.includes('改') || lower.includes('變') || lower.includes('錯') || lower.includes('change'))
    ) {
      const ans = getBuiltinFaqAnswer('sex_change', lang);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now() + 1}`,
          role: 'assistant',
          text: ans.text,
          suggestHandoff: ans.suggestHandoff,
          defaultCategory: ans.defaultCategory,
        },
      ]);
      return;
    }

    setIsAiLoading(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 16000);

    try {
      const response = await fetch('/api/support/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          lang,
          messages: nextHistory
            .filter((m) => m.id !== 'welcome')
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        reply?: string;
        code?: string;
        error?: string;
      };

      if (!response.ok || !payload.reply?.trim()) {
        const isTimeout = response.status === 504 || payload.code === 'AI_TIMEOUT';
        const gracefulReply =
          lang === 'zh'
            ? isTimeout
              ? '抱歉，目前智慧客服連線較久逾時了 ⏳\n若您的問題急需處理或涉及個人帳號／訂單糾紛，歡迎直接點擊下方或右上角的「轉接管理員」按鈕，將有真人管理員為您處理！'
              : '抱歉，目前智慧客服暫時無法連線回覆 🙏\n若您需要協助或涉及個人帳號／糾紛申訴，請直接點擊「轉接管理員」按鈕留言，政大圈圈管理員會儘速為您處理！'
            : isTimeout
              ? 'Sorry, the AI support request timed out. Please tap "Contact Admin" above or below so a human admin can assist you directly.'
              : 'Sorry, AI support is temporarily unavailable. Please tap "Contact Admin" so our admin team can help you directly.';

        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now() + 1}`,
            role: 'assistant',
            text: gracefulReply,
            suggestHandoff: true,
          },
        ]);
        return;
      }

      const replyText = payload.reply.trim();
      const shouldSuggestHandoff =
        replyText.includes('管理員') ||
        replyText.toLowerCase().includes('admin') ||
        trimmed.includes('申訴') ||
        trimmed.includes('舉報') ||
        trimmed.toLowerCase().includes('bug');

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now() + 1}`,
          role: 'assistant',
          text: replyText,
          suggestHandoff: shouldSuggestHandoff,
        },
      ]);
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const gracefulFallback =
        lang === 'zh'
          ? isAbort
            ? '抱歉，智慧客服回應時間過長 ⏳\n歡迎直接點擊「轉接管理員」按鈕提交您的問題或申訴，我們將由真人管理員為您處理！'
            : '抱歉，目前網路連線不穩定，智慧客服暫時無法回覆。\n您可以直接點擊「轉接管理員」按鈕留言，我們會儘快回覆您！'
          : 'The AI support request timed out or lost connection. Please tap "Contact Admin" to reach a human admin directly.';

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now() + 1}`,
          role: 'assistant',
          text: gracefulFallback,
          suggestHandoff: true,
        },
      ]);
    } finally {
      window.clearTimeout(timeoutId);
      setIsAiLoading(false);
    }
  };

  const handleSubmitAdminTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketContent.trim() || isSubmittingTicket) return;
    setIsSubmittingTicket(true);
    try {
      const ok = await onSubmitFeedback(ticketCategory, ticketContent.trim());
      if (ok) {
        setTicketContent('');
        setTicketSubmitted(true);
      }
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 ${GLASS_MODAL_BACKDROP}`}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative rounded-3xl w-full max-w-lg h-[86vh] max-h-[680px] flex flex-col overflow-hidden text-xs ${LIQUID_GLASS_CARD} ${IRIDESCENT_MODAL_FRAME}`}
      >
        {/* Header */}
        <div className={`px-4 pt-[max(env(safe-area-inset-top),14px)] sm:pt-3.5 pb-3.5 flex items-center justify-between gap-2 shrink-0 ${CHARCOAL_MODAL_HEADER}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-sky-400/18 border border-sky-300/45 dark:border-sky-300/30 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4 text-sky-500 dark:text-sky-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold truncate text-slate-900 dark:text-neutral-50">
                {lang === 'zh' ? 'NCCU Loop 智慧客服中心' : 'NCCU Loop Support Center'}
              </h3>
              <p className="text-[10px] text-slate-500 dark:text-neutral-400 truncate">
                {lang === 'zh'
                  ? 'AI 即時解答 · 支援一鍵直通政大圈圈管理員'
                  : 'AI Instant Help · Direct Admin Handoff'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {stage !== 'handoff' && (
              <button
                type="button"
                onClick={() => openHandoff()}
                className={`px-2.5 py-1.5 rounded-full font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${MISTY_ICE_BLUE_GLOW}`}
              >
                <Headphones className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'zh' ? '轉接管理員' : 'Contact Admin'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-navigation tabs (100% width) */}
        <div className="px-3 py-2 bg-white/35 dark:bg-white/[0.04] backdrop-blur-xl border-b border-white/60 dark:border-white/10 shrink-0">
          <div className={`w-full grid grid-cols-2 gap-1 p-1 rounded-xl ${GLASS_SEGMENTED_BAR}`}>
            <button
              type="button"
              onClick={() => setStage('chat')}
              className={`min-h-[34px] px-2 py-1.5 rounded-lg font-bold text-[11px] whitespace-nowrap cursor-pointer transition-all ${
                stage === 'chat'
                  ? GLASS_SEGMENTED_PILL_ACTIVE
                  : 'text-slate-600 dark:text-neutral-300'
              }`}
            >
              {lang === 'zh' ? '🤖 AI 智慧小幫手' : '🤖 AI Assistant'}
            </button>
            <button
              type="button"
              onClick={() => setStage('history')}
              className={`min-h-[34px] px-2 py-1.5 rounded-lg font-bold text-[11px] whitespace-nowrap cursor-pointer transition-all flex items-center justify-center gap-1.5 ${
                stage === 'history'
                  ? GLASS_SEGMENTED_PILL_ACTIVE
                  : 'text-slate-600 dark:text-neutral-300'
              }`}
            >
              <span>{lang === 'zh' ? '我的案件' : 'My Tickets'}</span>
              {myFeedbacks.length > 0 && (
                <span className={`font-mono ${ICE_BLUE_GLASS_BADGE}`}>
                  {myFeedbacks.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Stage 1: AI Chatbot */}
        {stage === 'chat' && (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white/15 dark:bg-[#121316]/35">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1.5 ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line shadow-2xs ${
                      msg.role === 'user'
                        ? 'bg-sky-400/22 dark:bg-sky-400/20 text-slate-900 dark:text-sky-50 border border-sky-300/60 dark:border-sky-300/35 backdrop-blur-xl rounded-br-sm'
                        : 'bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/12 backdrop-blur-xl text-slate-800 dark:text-neutral-100 rounded-bl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>
                  {msg.role === 'assistant' && msg.suggestHandoff && (
                    <button
                      type="button"
                      onClick={() => openHandoff(msg.defaultCategory)}
                      className={`px-3 py-1.5 rounded-full font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer transition-colors ${MISTY_ICE_BLUE_GLOW}`}
                    >
                      <Headphones className="w-3.5 h-3.5 shrink-0" />
                      <span>{lang === 'zh' ? '轉接管理員' : 'Contact Admin'}</span>
                    </button>
                  )}
                </div>
              ))}

              {isAiLoading && (
                <div className="flex items-start">
                  <div className="bg-white/65 dark:bg-white/[0.08] border border-white/75 dark:border-white/12 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-slate-500 dark:text-neutral-400 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-500" />
                    <span>{lang === 'zh' ? '智慧客服思考中...' : 'Thinking...'}</span>
                  </div>
                </div>
              )}

              {aiError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-[11px] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <p>{aiError}</p>
                    <button
                      type="button"
                      onClick={() => openHandoff()}
                      className="font-bold underline underline-offset-2 cursor-pointer"
                    >
                      {lang === 'zh'
                        ? '改為直接留言給真人管理員 →'
                        : 'Message human admin instead →'}
                    </button>
                  </div>
                </div>
              )}

              {/* Quick FAQ Buttons */}
              <div className="pt-2 space-y-1.5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {lang === 'zh' ? '常見問題快捷提問' : 'Quick Questions'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {FAQ_CHIPS.map((faq) => (
                    <button
                      key={faq.id}
                      type="button"
                      onClick={() => handleQuickFaq(faq)}
                      className="px-2.5 py-1.5 rounded-xl bg-white/60 dark:bg-white/[0.07] hover:bg-white/85 dark:hover:bg-white/15 border border-white/75 dark:border-white/12 text-slate-700 dark:text-neutral-200 text-[11px] font-medium cursor-pointer transition-colors text-left"
                    >
                      {lang === 'zh' ? faq.zh : faq.en}
                    </button>
                  ))}
                </div>
              </div>

              <div ref={chatEndRef} />
            </div>

            {/* Chat Input Footer */}
            <div className="p-3 bg-white/45 dark:bg-white/[0.04] backdrop-blur-xl border-t border-white/60 dark:border-white/10 shrink-0">
              <form onSubmit={handleSendChat} className="flex items-center gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={
                    lang === 'zh'
                      ? '輸入你的疑問，或點擊上方快捷問題...'
                      : 'Ask a question...'
                  }
                  className="flex-1 bg-white/70 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 rounded-full px-3.5 py-2 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-400"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim() || isAiLoading}
                  className={`px-3.5 py-2 disabled:opacity-40 rounded-full font-bold flex items-center gap-1 cursor-pointer shrink-0 ${HIGH_CONTRAST_BUTTON}`}
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </>
        )}

        {/* Stage 2: Direct Admin Handoff Form */}
        {stage === 'handoff' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-white/15 dark:bg-[#121316]/35">
            <button
              type="button"
              aria-label={lang === 'zh' ? '返回 AI 客服對話' : 'Back to AI Assistant'}
              onClick={() => setStage('chat')}
              className="w-9 h-9 rounded-full border border-white/75 dark:border-white/15 bg-white/60 dark:bg-white/[0.07] text-slate-600 dark:text-neutral-300 hover:bg-white/85 dark:hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            {ticketSubmitted ? (
              <div className="p-6 rounded-2xl bg-sky-400/15 dark:bg-sky-400/15 border border-sky-300/45 dark:border-sky-300/30 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-sky-500 dark:text-sky-400 mx-auto" />
                <h4 className="text-sm font-bold text-sky-900 dark:text-sky-100">
                  {lang === 'zh'
                    ? '已成功送出給政大圈圈管理員！'
                    : 'Message Sent to Admin!'}
                </h4>
                <p className="text-[11px] text-sky-700 dark:text-sky-300 leading-relaxed">
                  {lang === 'zh'
                    ? '您的意見與案件已即時同步至管理員審核後台，管理員回覆後可於「我的案件」或系統通知中查看進度。'
                    : 'Your inquiry has been synced to the admin console. Check "My Tickets" for updates.'}
                </p>
                <div className="flex items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setStage('history')}
                    className={`px-4 py-2 rounded-full font-bold text-xs cursor-pointer ${MISTY_ICE_BLUE_GLOW}`}
                  >
                    {lang === 'zh' ? '查看我的案件紀錄' : 'View My Tickets'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTicketSubmitted(false)}
                    className="px-4 py-2 rounded-full border border-white/75 dark:border-white/15 bg-white/60 dark:bg-white/[0.07] text-slate-700 dark:text-neutral-200 font-semibold text-xs cursor-pointer"
                  >
                    {lang === 'zh' ? '再傳一則' : 'Send Another'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitAdminTicket} className="space-y-4">
                <div className="p-3 rounded-xl bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 text-[11px] text-slate-600 dark:text-neutral-300 leading-relaxed">
                  {lang === 'zh'
                    ? `送出帳號：${currentUser.nickname}（${currentUser.nccuEmail}）。訊息將寫入管理員案件佇列並即時處理。`
                    : `Submitting as ${currentUser.nickname} (${currentUser.nccuEmail}).`}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-neutral-200 mb-1.5">
                    {lang === 'zh' ? '問題與案件類型' : 'Inquiry Category'}
                  </label>
                  <WheelPicker
                    options={(
                      ['bug_report', 'sex_change', 'suggestion', 'appeal'] as FeedbackCategory[]
                    ).map((cat) => ({
                      id: cat,
                      label: getCategoryLabel(cat, lang),
                    }))}
                    value={ticketCategory}
                    onChange={(val) => setTicketCategory(val)}
                    ariaLabel={lang === 'zh' ? '問題與案件類型' : 'Inquiry Category'}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-neutral-200 mb-1.5">
                    {lang === 'zh' ? '詳細說明內容 (必填)' : 'Message Details (Required)'}
                  </label>
                  <textarea
                    rows={5}
                    required
                    maxLength={1800}
                    value={ticketContent}
                    onChange={(e) => setTicketContent(e.target.value)}
                    placeholder={
                      ticketCategory === 'sex_change'
                        ? lang === 'zh'
                          ? '請說明註冊時誤選的原因，以及欲修正為「生理男」或「生理女」...'
                          : 'Explain your sex change request...'
                        : lang === 'zh'
                          ? '請詳細描述您遇到的問題、重現步驟、訂單資訊或平台改善建議...'
                          : 'Describe the issue, suggestion, or appeal details...'
                    }
                    className="w-full bg-white/65 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-xl p-3 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-400"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!ticketContent.trim() || isSubmittingTicket}
                  className={`w-full py-2.5 disabled:opacity-40 rounded-full font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${HIGH_CONTRAST_BUTTON}`}
                >
                  {isSubmittingTicket ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isSubmittingTicket
                      ? lang === 'zh'
                        ? '傳送中...'
                        : 'Submitting...'
                      : lang === 'zh'
                        ? '送出留言給管理員'
                        : 'Submit to Admin'}
                  </span>
                </button>
              </form>
            )}
          </div>
        )}

        {/* History Stage: User's Submitted Feedbacks & Admin Replies */}
        {stage === 'history' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white/15 dark:bg-[#121316]/35">
            {myFeedbacks.length === 0 ? (
              <div className="p-8 text-center space-y-2 text-slate-400 dark:text-neutral-500">
                <MessageSquareHeart className="w-8 h-8 mx-auto text-slate-300 dark:text-neutral-600" />
                <p className="text-xs">
                  {lang === 'zh'
                    ? '尚無提交給管理員的意見回饋或申訴案件'
                    : 'No submitted support tickets yet.'}
                </p>
              </div>
            ) : (
              myFeedbacks.map((fb) => (
                <div
                  key={fb.id}
                  className="bg-white/60 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 backdrop-blur-xl rounded-2xl p-3.5 space-y-2 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-white/70 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 font-bold text-[10px]">
                      {getCategoryLabel(fb.category, lang)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 ${
                        fb.status === 'resolved'
                          ? 'bg-sky-400/18 dark:bg-sky-400/20 text-sky-700 dark:text-sky-300 border border-sky-300/45 dark:border-sky-300/30'
                          : fb.status === 'in_progress'
                            ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                            : 'bg-white/65 dark:bg-white/[0.08] text-slate-600 dark:text-neutral-300'
                      }`}
                    >
                      <Clock className="w-2.5 h-2.5" />
                      <span>
                        {fb.status === 'resolved'
                          ? lang === 'zh'
                            ? '已回覆結案'
                            : 'Resolved'
                          : fb.status === 'in_progress'
                            ? lang === 'zh'
                              ? '處理中'
                              : 'In Progress'
                            : lang === 'zh'
                              ? '待管理員處理'
                              : 'Pending'}
                      </span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-800 dark:text-neutral-100 whitespace-pre-line leading-relaxed">
                    {fb.content}
                  </p>
                  {fb.adminReply && (
                    <div className="p-2.5 rounded-xl bg-sky-400/15 dark:bg-sky-400/15 border border-sky-300/45 dark:border-sky-300/25 text-[11px] text-sky-900 dark:text-sky-200 space-y-0.5">
                      <span className="font-bold block">
                        {lang === 'zh' ? '🛡️ 管理員回覆：' : '🛡️ Admin Reply:'}
                      </span>
                      <p className="whitespace-pre-line">{fb.adminReply}</p>
                    </div>
                  )}
                  <div className="text-[10px] text-slate-400 font-mono">
                    {fb.createdAt || ''}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
};
