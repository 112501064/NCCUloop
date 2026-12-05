import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import { GLASS_MODAL_BACKDROP, LIQUID_GLASS_CARD, SPRING_PHYSICS } from '../utils/glass';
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
          ? '為維護宿區任務（例如女宿／男宿生理性別限定任務）的校園安全，生理性別一經註冊即鎖定為唯讀防竄改。\n\n若當初註冊時誤選，請點擊上方或下方的「直接轉接／留言給管理員」，選擇「性別變更申請」並說明正確性別與原因，管理員人工覆核後就會為您修正！'
          : 'Biological sex is locked after registration to protect dorm-restricted campus tasks.\n\nIf you selected the wrong option during setup, click "Contact Admin" and choose "Sex Change Request" so an admin can verify and update it.',
    };
  }
  if (faqId === 'trust_score') {
    return {
      text:
        lang === 'zh'
          ? '新成員初始信任指數為 90 分（上限 100 分），初始互助次數為 0。\n• 互助加分：完成任務且獲得對方 4–5 星評價可 +1 分（急件／剩食／失物招領／免費互助可 +2 分）。\n• 扣分機制：1–2 星負評扣 3 分；經管理員人工審核確認違規或惡意檢舉者扣 10 分。同位同學 24 小時內互助次數最多計 1 次。'
          : 'New members start at Trust Score 90 (max 100) and 0 help count.\n• 4–5 star reviews add +1 pt (+2 pts for SOS/Leftovers/Lost & Found/Free aid).\n• 1–2 star reviews deduct 3 pts; confirmed violations or malicious reports deduct 10 pts after admin review.',
    };
  }
  if (faqId === 'dispute') {
    return {
      suggestHandoff: true,
      defaultCategory: 'appeal',
      text:
        lang === 'zh'
          ? '若交易中遇到放鳥、騷擾或金錢爭議：\n1. 請於聊天室右上角點擊「舉報」並上傳佐證截圖憑證。\n2. 案件送出後聊天室會立即暫時凍結（under_review），**系統不會未審先扣分**，並對被舉報方保密審核中資訊。\n3. 管理員會結合對話紀錄與 AI 風險摘要裁決；若對方被判惡意舉報，檢舉人將受罰。如需補充申訴細節，歡迎直接留言給管理員！'
          : 'If a dispute occurs:\n1. Tap Report in the chat room and upload screenshot evidence.\n2. The chat pauses immediately (under_review) without automatic score deduction.\n3. Admins inspect transcripts & evidence before deciding. You can also leave an appeal directly for an admin below.',
    };
  }
  return {
    suggestHandoff: true,
    defaultCategory: 'bug_report',
    text:
      lang === 'zh'
        ? '感謝你願意幫助政大圈圈變得更好！請點擊下方「直接轉接／留言給管理員」，選擇「問題回報」或「使用心得建議」，描述畫面狀況或想法，管理員會直接收到並回覆處理進度。'
        : 'Thanks for helping improve NCCU Loop! Click "Contact Admin" below to submit a bug report or feature suggestion directly to the admin team.',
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
    try {
      const response = await fetch('/api/support/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang,
          messages: nextHistory
            .filter((m) => m.id !== 'welcome')
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!response.ok || !payload.reply) {
        throw new Error(
          payload.error ||
            (lang === 'zh'
              ? `AI 客服暫時無法連線 (HTTP ${response.status})`
              : `AI Support unavailable (HTTP ${response.status})`)
        );
      }

      const replyText = payload.reply;
      const shouldSuggestHandoff =
        replyText.includes('管理員') ||
        replyText.toLowerCase().includes('admin') ||
        trimmed.includes('申訴') ||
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
      setAiError(
        err instanceof Error
          ? err.message
          : lang === 'zh'
            ? 'AI 客服連線失敗，請改用「直接轉接／留言給管理員」。'
            : 'AI support failed. Please leave a message for an admin.'
      );
    } finally {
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
        className={`relative rounded-3xl w-full max-w-lg h-[86vh] max-h-[680px] flex flex-col overflow-hidden text-xs ${LIQUID_GLASS_CARD}`}
      >
        {/* Header */}
        <div className="bg-slate-900/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-white/10 text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold truncate">
                {lang === 'zh' ? 'NCCU Loop 智慧客服中心' : 'NCCU Loop Support Center'}
              </h3>
              <p className="text-[10px] text-slate-300 truncate">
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
                className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Headphones className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {lang === 'zh' ? '轉接管理員' : 'Contact Admin'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-navigation tabs */}
        <div className="px-3 py-2 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-700 flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setStage('chat')}
            className={`px-3 py-1.5 rounded-xl font-bold text-[11px] cursor-pointer transition-colors ${
              stage === 'chat'
                ? 'bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
            }`}
          >
            {lang === 'zh' ? '🤖 AI 智慧小幫手' : '🤖 AI Assistant'}
          </button>
          <button
            type="button"
            onClick={() => openHandoff()}
            className={`px-3 py-1.5 rounded-xl font-bold text-[11px] cursor-pointer transition-colors ${
              stage === 'handoff'
                ? 'bg-emerald-700 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
            }`}
          >
            {lang === 'zh' ? '🧑‍💼 留言給管理員' : '🧑‍💼 Message Admin'}
          </button>
          <button
            type="button"
            onClick={() => setStage('history')}
            className={`px-3 py-1.5 rounded-xl font-bold text-[11px] cursor-pointer transition-colors flex items-center gap-1 ${
              stage === 'history'
                ? 'bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
            }`}
          >
            <span>{lang === 'zh' ? '我的案件' : 'My Tickets'}</span>
            {myFeedbacks.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px] font-mono">
                {myFeedbacks.length}
              </span>
            )}
          </button>
        </div>

        {/* Stage 1: AI Chatbot */}
        {stage === 'chat' && (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70 dark:bg-slate-900">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line shadow-2xs ${
                      msg.role === 'user'
                        ? 'bg-slate-900 dark:bg-emerald-700 text-white rounded-br-sm'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>
                  {msg.role === 'assistant' && msg.suggestHandoff && (
                    <button
                      type="button"
                      onClick={() => openHandoff(msg.defaultCategory)}
                      className="mt-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/60 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Headphones className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'zh'
                          ? '🧑‍💼 直接轉接／留言給管理員'
                          : '🧑‍💼 Transfer / Message Admin'}
                      </span>
                    </button>
                  )}
                </div>
              ))}

              {isAiLoading && (
                <div className="flex items-start">
                  <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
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
                      className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-medium cursor-pointer transition-colors text-left"
                    >
                      {lang === 'zh' ? faq.zh : faq.en}
                    </button>
                  ))}
                </div>
              </div>

              <div ref={chatEndRef} />
            </div>

            {/* Chat Input Footer */}
            <div className="p-3 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 space-y-2 shrink-0">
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
                  className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-emerald-500"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim() || isAiLoading}
                  className="px-3.5 py-2 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:opacity-40 text-white rounded-xl font-bold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>

              <button
                type="button"
                onClick={() => openHandoff()}
                className="w-full py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Headphones className="w-3.5 h-3.5" />
                <span>
                  {lang === 'zh'
                    ? '🧑‍💼 直接轉接／留言給管理員'
                    : '🧑‍💼 Direct Transfer / Message Admin'}
                </span>
              </button>
            </div>
          </>
        )}

        {/* Stage 2: Direct Admin Handoff Form */}
        {stage === 'handoff' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-white dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setStage('chat')}
              className="text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'zh' ? '返回 AI 客服對話' : 'Back to AI Assistant'}</span>
            </button>

            {ticketSubmitted ? (
              <div className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto" />
                <h4 className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                  {lang === 'zh'
                    ? '已成功送出給政大圈圈管理員！'
                    : 'Message Sent to Admin!'}
                </h4>
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300 leading-relaxed">
                  {lang === 'zh'
                    ? '您的意見與案件已即時同步至管理員審核後台，管理員回覆後可於「我的案件」或系統通知中查看進度。'
                    : 'Your inquiry has been synced to the admin console. Check "My Tickets" for updates.'}
                </p>
                <div className="flex items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setStage('history')}
                    className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs cursor-pointer"
                  >
                    {lang === 'zh' ? '查看我的案件紀錄' : 'View My Tickets'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTicketSubmitted(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs cursor-pointer"
                  >
                    {lang === 'zh' ? '再傳一則' : 'Send Another'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitAdminTicket} className="space-y-4">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {lang === 'zh'
                    ? `送出帳號：${currentUser.nickname}（${currentUser.nccuEmail}）。訊息將寫入管理員案件佇列並即時處理。`
                    : `Submitting as ${currentUser.nickname} (${currentUser.nccuEmail}).`}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    {lang === 'zh' ? '問題與案件類型' : 'Inquiry Category'}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        'bug_report',
                        'sex_change',
                        'suggestion',
                        'appeal',
                      ] as FeedbackCategory[]
                    ).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setTicketCategory(cat)}
                        className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                          ticketCategory === cat
                            ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
                            : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {getCategoryLabel(cat, lang)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1.5">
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
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs text-slate-900 dark:text-slate-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-emerald-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!ticketContent.trim() || isSubmittingTicket}
                  className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-sm"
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
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70 dark:bg-slate-900">
            {myFeedbacks.length === 0 ? (
              <div className="p-8 text-center space-y-2 text-slate-400">
                <MessageSquareHeart className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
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
                  className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 space-y-2 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[10px]">
                      {getCategoryLabel(fb.category, lang)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 ${
                        fb.status === 'resolved'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                          : fb.status === 'in_progress'
                            ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                            : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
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
                  <p className="text-xs text-slate-800 dark:text-slate-100 whitespace-pre-line leading-relaxed">
                    {fb.content}
                  </p>
                  {fb.adminReply && (
                    <div className="p-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-[11px] text-emerald-950 dark:text-emerald-200 space-y-0.5">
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
