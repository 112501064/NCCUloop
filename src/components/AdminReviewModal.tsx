import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import {
  BRIGHT_MODAL_CARD,
  CHARCOAL_MODAL_HEADER,
  FOLDER_TAB_RAIL,
  FOLDER_TAB_ACTIVE,
  FOLDER_TAB_INACTIVE,
  GLASS_MODAL_BACKDROP,
  HIGH_CONTRAST_BUTTON,
  IRIDESCENT_MODAL_FRAME,
  LIQUID_GLASS_CARD,
  SPRING_PHYSICS,
} from '../utils/glass';
import { collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { db, auth } from '../firebase';
import {
  ReportItem,
  OrderMessage,
  Language,
  DisputeCategory,
  FeedbackItem,
  FeedbackCategory,
  FeedbackStatus,
  LowScoreUserSummary,
} from '../types';
import {
  X,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  XCircle,
  MessageSquare,
  Image as ImageIcon,
  Loader2,
  Send,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Bell,
} from 'lucide-react';

interface AdminReviewModalProps {
  isOpen: boolean;
  asTabView?: boolean;
  onClose: () => void;
  reports: ReportItem[];
  feedbacks?: FeedbackItem[];
  lowScoreUsers?: LowScoreUserSummary[];
  useFirestoreRealtime: boolean;
  localOrderMessagesMap: Record<string, OrderMessage[]>;
  onDecideReport: (
    report: ReportItem,
    decision: 'dismissed' | 'confirmed_violation' | 'malicious_report',
    aiSummary: string,
    adminNote: string
  ) => Promise<void> | void;
  onReplyFeedback?: (
    feedback: FeedbackItem,
    status: FeedbackStatus,
    adminReply: string
  ) => Promise<void> | void;
  onApproveAppeal?: (
    feedback: FeedbackItem,
    adminReply: string
  ) => Promise<void> | void;
  onSendLowScoreWarning?: (user: LowScoreUserSummary) => Promise<void> | void;
  lang: Language;
}

type AdminCategoryTab =
  | 'pending_reports'
  | 'review_appeals'
  | 'sex_change'
  | 'low_score'
  | 'feedbacks'
  | 'resolved';

function getCategoryLabel(cat: DisputeCategory, lang: Language): string {
  switch (cat) {
    case 'harassment':
      return lang === 'zh' ? '安全威脅' : 'Safety Threat';
    case 'dangerous_items':
      return lang === 'zh' ? '危險違禁品' : 'Dangerous Items';
    case 'verbal_abuse':
      return lang === 'zh' ? '言語騷擾' : 'Verbal Abuse';
    case 'sex_restriction_violation':
      return lang === 'zh' ? '宿區性別違規' : 'Dorm Sex Violation';
    case 'spam':
      return lang === 'zh' ? '洗版廣告' : 'Spam';
    case 'no_show':
      return lang === 'zh' ? '未完成／放鳥' : 'No-Show';
    case 'malicious_cancel':
      return lang === 'zh' ? '惡意棄單' : 'Malicious Cancel';
    case 'fraud':
      return lang === 'zh' ? '詐騙／不實' : 'Fraud';
    case 'money_dispute':
      return lang === 'zh' ? '金錢糾紛' : 'Payment';
    case 'impersonation':
      return lang === 'zh' ? '假冒身分' : 'Impersonation';
    case 'sex_change_request':
      return lang === 'zh' ? '性別變更' : 'Sex Change';
    case 'ai_moderation_appeal':
      return lang === 'zh' ? 'AI 審核上訴' : 'AI Appeal';
    default:
      return lang === 'zh' ? '其他爭議' : 'Other';
  }
}

function generateAiRiskSummary(
  report: ReportItem,
  messages: OrderMessage[],
  lang: Language
): string {
  const hasEvidence = Boolean(report.evidenceUrl);
  const fullText = `${report.description} ${messages.map((m) => m.text).join(' ')}`.toLowerCase();

  const riskKeywords = [
    '罵',
    '騷擾',
    '威脅',
    '封鎖',
    '已讀',
    '沒來',
    '放鳥',
    '放鴿子',
    '詐騙',
    '假貨',
    '沒給錢',
    '沒轉帳',
    '棄單',
    'harass',
    'scam',
    'no show',
    'ghost',
    'block',
    'unpaid',
  ];
  const matchedSignals = riskKeywords.filter((kw) => fullText.includes(kw));

  let score = 0;
  if (hasEvidence) score += 35;
  if (
    report.reasonCategory === 'harassment' ||
    report.reasonCategory === 'fraud' ||
    report.reasonCategory === 'impersonation'
  ) {
    score += 30;
  } else if (
    report.reasonCategory === 'no_show' ||
    report.reasonCategory === 'malicious_cancel' ||
    report.reasonCategory === 'money_dispute'
  ) {
    score += 20;
  }
  score += Math.min(25, matchedSignals.length * 8);
  if (report.description.trim().length >= 15) score += 10;

  const riskLevelZh =
    score >= 65
      ? '高風險違規嫌疑（建議核對截圖後裁決扣分）'
      : score >= 40
        ? '中度風險（建議檢視雙方對話脈絡後裁決）'
        : '低風險 / 證據待補強（若無實質違規可考慮駁回）';

  const riskLevelEn =
    score >= 65
      ? 'High Violation Risk (Verify screenshot & decide)'
      : score >= 40
        ? 'Moderate Risk (Inspect chat context)'
        : 'Low Risk / Insufficient Evidence';

  if (lang === 'zh') {
    return `【AI 初審風險指數：${score}/100】${riskLevelZh}\n• 憑證完整度：${
      hasEvidence ? '已附佐證截圖' : '未上傳截圖'
    }\n• 對話紀錄量：共 ${messages.length} 則訊息；偵測到關鍵訊號：${
      matchedSignals.length > 0 ? matchedSignals.join('、') : '無明顯高危關鍵字'
    }`;
  }

  return `[AI Risk Score: ${score}/100] ${riskLevelEn}\n• Evidence: ${
    hasEvidence ? 'Screenshot attached' : 'No screenshot'
  }\n• Chat Log: ${messages.length} messages; Signals: ${
    matchedSignals.length > 0 ? matchedSignals.join(', ') : 'None'
  }`;
}

function getFeedbackCategoryLabel(cat: FeedbackCategory, lang: Language): string {
  switch (cat) {
    case 'bug_report':
      return lang === 'zh' ? '問題回報' : 'Bug Report';
    case 'sex_change':
      return lang === 'zh' ? '性別變更申請' : 'Sex Change';
    case 'suggestion':
      return lang === 'zh' ? '心得建議' : 'Suggestion';
    case 'appeal':
      return lang === 'zh' ? '申訴協助' : 'Appeal';
    case 'review_appeal':
      return lang === 'zh' ? '評價扣分上訴' : 'Review Appeal';
  }
}

export const AdminReviewModal: React.FC<AdminReviewModalProps> = ({
  isOpen,
  asTabView = false,
  onClose,
  reports,
  feedbacks = [],
  lowScoreUsers = [],
  useFirestoreRealtime,
  localOrderMessagesMap,
  onDecideReport,
  onReplyFeedback,
  onApproveAppeal,
  onSendLowScoreWarning,
  lang,
}) => {
  const [activeTab, setActiveTab] = useState<AdminCategoryTab>('pending_reports');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [selectedFeedbackId, setSelectedFeedbackId] = useState<string | null>(null);
  const [feedbackReplyDraftById, setFeedbackReplyDraftById] = useState<Record<string, string>>({});
  const [loadedMessages, setLoadedMessages] = useState<OrderMessage[]>([]);
  const [isLoadingMsgs, setIsLoadingMsgs] = useState<boolean>(false);
  const [isRunningAiTriage, setIsRunningAiTriage] = useState<boolean>(false);
  const [aiDraftByReport, setAiDraftByReport] = useState<Record<string, string>>({});
  const [adminNoteByReport, setAdminNoteByReport] = useState<Record<string, string>>({});
  const [isDeciding, setIsDeciding] = useState<boolean>(false);
  const [sendingWarningUid, setSendingWarningUid] = useState<string | null>(null);
  const [previewEvidenceUrl, setPreviewEvidenceUrl] = useState<string | null>(null);

  const isPendingStatus = (r: ReportItem) =>
    r.status === 'pending' ||
    r.status === 'pending_review' ||
    r.status === 'submitted' ||
    r.status === 'frozen_escrow';

  const pendingGeneralReports = reports.filter(
    (r) => isPendingStatus(r) && r.reasonCategory !== 'sex_change_request'
  );
  const pendingSexRequests = reports.filter(
    (r) => isPendingStatus(r) && r.reasonCategory === 'sex_change_request'
  );
  const pendingReviewAppeals = feedbacks.filter(
    (f) => f.status !== 'resolved' && f.category === 'review_appeal'
  );
  const activeFeedbacks = feedbacks.filter(
    (f) => f.status !== 'resolved' && f.category !== 'review_appeal'
  );
  const resolvedReports = reports.filter((r) => !isPendingStatus(r));
  const resolvedFeedbacks = feedbacks.filter((f) => f.status === 'resolved');

  const selectedReport = selectedReportId
    ? reports.find((r) => r.id === selectedReportId) || null
    : null;
  const selectedFeedback = selectedFeedbackId
    ? feedbacks.find((f) => f.id === selectedFeedbackId) || null
    : null;

  const localOrderMessagesMapRef = useRef(localOrderMessagesMap);
  localOrderMessagesMapRef.current = localOrderMessagesMap;

  useEffect(() => {
    if (!isOpen || !selectedReport?.orderId) {
      setLoadedMessages([]);
      return;
    }

    const orderId = selectedReport.orderId;
    if (!useFirestoreRealtime || !auth.currentUser || orderId.startsWith('order_')) {
      setLoadedMessages(localOrderMessagesMapRef.current[orderId] || []);
      return;
    }

    let cancelled = false;
    setIsLoadingMsgs(true);
    getDocs(
      query(collection(db, 'orders', orderId, 'messages'), orderBy('createdAt', 'desc'), limit(50))
    )
      .then((snap) => {
        if (cancelled) return;
        const msgs: OrderMessage[] = snap.docs
          .map((dSnap) => {
            const d = dSnap.data();
            const ts = d.createdAt?.toDate ? (d.createdAt.toDate() as Date) : null;
            return {
              id: dSnap.id,
              text: String(d.text || ''),
              imageUrl: d.imageUrl ? String(d.imageUrl) : undefined,
              senderUid: String(d.senderUid || ''),
              senderName: String(d.senderName || '同學'),
              createdAtMs: ts ? ts.getTime() : Date.now(),
              timestampText: ts
                ? ts.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })
                : '',
            };
          })
          .sort((a, b) => a.createdAtMs - b.createdAtMs);
        setLoadedMessages(msgs);
      })
      .catch(() => {
        if (!cancelled) setLoadedMessages([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingMsgs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedReport?.id, selectedReport?.orderId, useFirestoreRealtime]);

  if (!isOpen && !asTabView) return null;

  const handleRunAiSummary = async () => {
    if (!selectedReport || isRunningAiTriage) return;
    setIsRunningAiTriage(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    try {
      const chatMessagesText = loadedMessages
        .slice(-25)
        .map((m) => `${m.senderName}: ${m.text}`)
        .join('\n');
      const res = await fetch('/api/reports/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reasonCategory: selectedReport.reasonCategory,
          description: selectedReport.description,
          taskTitle: selectedReport.taskTitle || '',
          hasEvidence: Boolean(selectedReport.evidenceUrl),
          chatMessagesText,
          lang,
        }),
        signal: controller.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as {
          riskLevel?: string;
          summary?: string;
          suggestedAction?: string;
          suggestedReason?: string;
        };
        if (data.summary) {
          const riskTag =
            data.riskLevel === 'high'
              ? lang === 'zh'
                ? '高風險'
                : 'HIGH RISK'
              : data.riskLevel === 'low'
                ? lang === 'zh'
                  ? '低風險'
                  : 'LOW RISK'
                : lang === 'zh'
                  ? '中度風險'
                  : 'MEDIUM RISK';
          const actionLabel =
            data.suggestedAction === 'confirmed_violation'
              ? lang === 'zh'
                ? '確認違規 (-10)'
                : 'Confirm Violation (-10)'
              : data.suggestedAction === 'malicious_report'
                ? lang === 'zh'
                  ? '惡意檢舉'
                  : 'Malicious Report'
                : lang === 'zh'
                  ? '駁回案件'
                  : 'Dismiss';
          const formatted =
            lang === 'zh'
              ? `【Gemini AI 初篩：${riskTag}】\n${data.summary}\n• AI 建議裁決：${actionLabel}（${data.suggestedReason || ''}）`
              : `[Gemini AI Triage: ${riskTag}]\n${data.summary}\n• Suggested Action: ${actionLabel} (${data.suggestedReason || ''})`;
          setAiDraftByReport((prev) => ({
            ...prev,
            [selectedReport.id]: formatted,
          }));
          return;
        }
      }
      const fallbackSummary = generateAiRiskSummary(selectedReport, loadedMessages, lang);
      setAiDraftByReport((prev) => ({
        ...prev,
        [selectedReport.id]: fallbackSummary,
      }));
    } catch {
      const fallbackSummary = generateAiRiskSummary(selectedReport, loadedMessages, lang);
      setAiDraftByReport((prev) => ({
        ...prev,
        [selectedReport.id]: fallbackSummary,
      }));
    } finally {
      window.clearTimeout(timer);
      setIsRunningAiTriage(false);
    }
  };

  const handleDecision = async (
    decision: 'dismissed' | 'confirmed_violation' | 'malicious_report'
  ) => {
    if (!selectedReport || isDeciding) return;
    setIsDeciding(true);
    try {
      const summary =
        aiDraftByReport[selectedReport.id] ||
        selectedReport.aiSummary ||
        generateAiRiskSummary(selectedReport, loadedMessages, lang);
      const note = adminNoteByReport[selectedReport.id] || '';
      await onDecideReport(selectedReport, decision, summary, note);
      setSelectedReportId(null);
    } finally {
      setIsDeciding(false);
    }
  };

  const handleFeedbackReply = async (status: FeedbackStatus) => {
    if (!selectedFeedback || !onReplyFeedback || isDeciding) return;
    setIsDeciding(true);
    try {
      const reply = (
        feedbackReplyDraftById[selectedFeedback.id] ??
        selectedFeedback.adminReply ??
        ''
      ).trim();
      await onReplyFeedback(selectedFeedback, status, reply);
      if (status === 'resolved') {
        setSelectedFeedbackId(null);
      }
    } finally {
      setIsDeciding(false);
    }
  };

  const handleApproveAppealClick = async () => {
    if (!selectedFeedback || !onApproveAppeal || isDeciding) return;
    setIsDeciding(true);
    try {
      const restorePts =
        selectedFeedback.penaltyPoints ?? (selectedFeedback.category === 'review_appeal' ? 1 : 5);
      const defaultReply =
        selectedFeedback.category === 'review_appeal'
          ? lang === 'zh'
            ? `經管理員人工覆核上訴說明與截圖佐證，已撤銷該筆低星評價扣分並補回 ${restorePts} 分信任指數。`
            : `Approved by admin review. Low-rating deduction (${restorePts} pt) has been waived.`
          : lang === 'zh'
            ? `經管理員人工覆核，已核准本次上訴並補回 ${restorePts} 分信任指數。`
            : `Approved by admin review. +${restorePts} Trust Score has been restored.`;
      const reply = (
        feedbackReplyDraftById[selectedFeedback.id] ??
        selectedFeedback.adminReply ??
        defaultReply
      ).trim();
      await onApproveAppeal(selectedFeedback, reply);
      setSelectedFeedbackId(null);
    } finally {
      setIsDeciding(false);
    }
  };

  const renderDetailView = () => {
    if (selectedFeedback) {
      const isResolvedFb = selectedFeedback.status === 'resolved';
      const isAppealTicket =
        selectedFeedback.category === 'appeal' ||
        selectedFeedback.category === 'review_appeal';
      const defaultRestorePts =
        selectedFeedback.penaltyPoints ?? (selectedFeedback.category === 'review_appeal' ? 1 : 5);
      return (
        <div className="space-y-4">
          <div className="flex items-center gap-2 pt-[max(env(safe-area-inset-top),4px)]">
            <button
              type="button"
              onClick={() => setSelectedFeedbackId(null)}
              aria-label={lang === 'zh' ? '返回列表' : 'Back'}
              className="min-h-[40px] min-w-[40px] -ml-1.5 inline-flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
              {getFeedbackCategoryLabel(selectedFeedback.category, lang)}
            </h4>
          </div>

          <div className="p-4 bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 backdrop-blur-xl rounded-2xl space-y-2.5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-neutral-300">
                {selectedFeedback.nickname} ({selectedFeedback.email})
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                {selectedFeedback.createdAt || ''}
              </span>
            </div>
            <p className="text-xs text-slate-800 dark:text-neutral-100 whitespace-pre-line leading-relaxed">
              {selectedFeedback.content}
            </p>
            {selectedFeedback.evidenceUrl && (
              <div className="pt-2 border-t border-slate-200/60 dark:border-white/10 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-700 dark:text-neutral-200 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'zh' ? '檢附佐證截圖（點擊放大）' : 'Evidence Screenshot'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewEvidenceUrl(selectedFeedback.evidenceUrl || null)}
                  className="w-full p-2 bg-white/70 dark:bg-white/[0.06] border border-white/80 dark:border-white/15 rounded-xl cursor-zoom-in block"
                >
                  <img
                    src={selectedFeedback.evidenceUrl}
                    alt="Appeal evidence"
                    className="w-full max-h-64 object-contain rounded-lg bg-white/40 dark:bg-[#121316]"
                  />
                </button>
              </div>
            )}
          </div>

          <div className="p-4 bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 backdrop-blur-xl rounded-2xl space-y-3 shadow-2xs">
            <label className="block font-bold text-slate-700 dark:text-neutral-200">
              {lang === 'zh' ? '管理員回覆內容' : 'Admin Reply'}
            </label>
            <textarea
              rows={4}
              readOnly={isResolvedFb}
              value={
                feedbackReplyDraftById[selectedFeedback.id] ??
                selectedFeedback.adminReply ??
                ''
              }
              onChange={(e) =>
                setFeedbackReplyDraftById((prev) => ({
                  ...prev,
                  [selectedFeedback.id]: e.target.value,
                }))
              }
              placeholder={
                lang === 'zh' ? '輸入處理結果或回覆給同學...' : 'Write a reply...'
              }
              className="w-full bg-white/65 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-xl p-3 text-xs text-slate-900 dark:text-neutral-50"
            />
            {isAppealTicket && selectedFeedback.appealRestored && (
              <div className="px-3 py-2 rounded-xl bg-emerald-50/85 dark:bg-emerald-950/45 border border-emerald-200/80 dark:border-emerald-800/70 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {selectedFeedback.category === 'review_appeal'
                    ? lang === 'zh'
                      ? `已撤銷該筆評價扣分並恢復 +${defaultRestorePts} 分信任指數`
                      : `Review deduction waived (+${defaultRestorePts} Trust Score restored)`
                    : lang === 'zh'
                      ? `已核准上訴並恢復 +${defaultRestorePts} 分信任指數`
                      : `Appeal approved (+${defaultRestorePts} Trust Score restored)`}
                </span>
              </div>
            )}
            {!isResolvedFb && (
              <div className="flex flex-wrap items-center justify-end gap-2">
                {isAppealTicket &&
                  !selectedFeedback.appealRestored &&
                  onApproveAppeal && (
                    <button
                      type="button"
                      disabled={isDeciding}
                      onClick={() => void handleApproveAppealClick()}
                      className={`px-4 py-2 rounded-full font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${HIGH_CONTRAST_BUTTON}`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {selectedFeedback.category === 'review_appeal'
                          ? lang === 'zh'
                            ? `核准撤銷扣分（+${defaultRestorePts} 分）`
                            : `Waive Deduction (+${defaultRestorePts})`
                          : lang === 'zh'
                            ? `核准上訴（恢復 +${defaultRestorePts} 分）`
                            : `Approve Appeal (+${defaultRestorePts})`}
                      </span>
                    </button>
                  )}
                <button
                  type="button"
                  disabled={isDeciding}
                  onClick={() => void handleFeedbackReply('in_progress')}
                  className="px-3.5 py-2 rounded-full border border-white/75 dark:border-white/15 bg-white/60 dark:bg-white/[0.08] text-slate-800 dark:text-neutral-100 font-bold cursor-pointer disabled:opacity-50"
                >
                  {lang === 'zh' ? '標記處理中' : 'In Progress'}
                </button>
                <button
                  type="button"
                  disabled={isDeciding}
                  onClick={() => void handleFeedbackReply('resolved')}
                  className={
                    isAppealTicket && !selectedFeedback.appealRestored
                      ? 'px-3.5 py-2 rounded-full border border-rose-200/80 dark:border-rose-800/70 bg-rose-50/75 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50'
                      : `px-4 py-2 rounded-full font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${HIGH_CONTRAST_BUTTON}`
                  }
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {isAppealTicket && !selectedFeedback.appealRestored
                      ? lang === 'zh'
                        ? '駁回上訴並結案'
                        : 'Reject Appeal'
                      : lang === 'zh'
                        ? '送出並結案'
                        : 'Resolve'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      );
    }

    if (selectedReport) {
      const isSelectedPending = isPendingStatus(selectedReport);
      return (
        <div className="space-y-4">
          <div className="flex items-center gap-2 pt-[max(env(safe-area-inset-top),4px)]">
            <button
              type="button"
              onClick={() => setSelectedReportId(null)}
              aria-label={lang === 'zh' ? '返回列表' : 'Back'}
              className="min-h-[40px] min-w-[40px] -ml-1.5 inline-flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
              {selectedReport.taskTitle || getCategoryLabel(selectedReport.reasonCategory, lang)}
            </h4>
          </div>

          <div className="p-4 bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 backdrop-blur-xl rounded-2xl space-y-2 shadow-2xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-bold">
                {getCategoryLabel(selectedReport.reasonCategory, lang)}
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                {selectedReport.createdAt}
              </span>
            </div>

            <div className="text-[11px] text-slate-600 dark:text-neutral-300 space-y-1">
              <p>
                <span className="font-semibold">{lang === 'zh' ? '檢舉人：' : 'Reporter: '}</span>
                {selectedReport.reporterEmail || selectedReport.reporterId}
              </p>
              <p>
                <span className="font-semibold">
                  {lang === 'zh' ? '被檢舉人：' : 'Reported User: '}
                </span>
                {selectedReport.reportedUserName || selectedReport.reportedUserId || 'N/A'}
              </p>
              <p className="pt-1 text-xs text-slate-800 dark:text-neutral-100 whitespace-pre-line leading-relaxed">
                {selectedReport.description}
              </p>
            </div>
          </div>

          {selectedReport.reasonCategory !== 'sex_change_request' && (
            <>
              <div className="space-y-1.5">
                <h4 className="font-bold text-slate-800 dark:text-neutral-100 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-slate-700 dark:text-neutral-200" />
                  <span>{lang === 'zh' ? '佐證截圖' : 'Evidence'}</span>
                </h4>
                {selectedReport.evidenceUrl ? (
                  <div className="p-2 bg-white/55 dark:bg-white/[0.06] border border-white/60 dark:border-white/15 rounded-2xl">
                    <img
                      src={selectedReport.evidenceUrl}
                      alt="Report evidence"
                      className="w-full max-h-64 object-contain rounded-xl bg-white/40 dark:bg-[#121316]"
                    />
                  </div>
                ) : (
                  <div className="p-3 bg-white/55 dark:bg-white/[0.06] border border-white/60 dark:border-white/15 rounded-xl text-slate-400 text-[11px]">
                    {lang === 'zh' ? '未附上佐證圖片' : 'No evidence uploaded'}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <h4 className="font-bold text-slate-800 dark:text-neutral-100 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-slate-700 dark:text-neutral-200" />
                  <span>{lang === 'zh' ? '訂單對話紀錄' : 'Chat Transcript'}</span>
                </h4>
                <div className="bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-2xl p-3 max-h-48 overflow-y-auto space-y-2">
                  {!selectedReport.orderId ? (
                    <p className="text-slate-400 text-[11px]">
                      {lang === 'zh' ? '來自公開貼文，無訂單對話。' : 'Public post report.'}
                    </p>
                  ) : isLoadingMsgs ? (
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{lang === 'zh' ? '讀取中...' : 'Loading...'}</span>
                    </div>
                  ) : loadedMessages.length === 0 ? (
                    <p className="text-slate-400 text-[11px]">
                      {lang === 'zh' ? '無對話紀錄' : 'No messages'}
                    </p>
                  ) : (
                    loadedMessages.map((m) => (
                      <div
                        key={m.id}
                        className="bg-white/65 dark:bg-white/[0.07] border border-white/75 dark:border-white/12 rounded-lg p-2 space-y-1"
                      >
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span className="font-bold text-slate-700 dark:text-neutral-200">
                            {m.senderName}
                          </span>
                          <span className="font-mono">{m.timestampText}</span>
                        </div>
                        {m.imageUrl && (
                          <img
                            src={m.imageUrl}
                            alt="Chat attachment"
                            className="max-h-36 rounded-lg object-contain"
                          />
                        )}
                        <p className="text-[11px] text-slate-800 dark:text-neutral-100">{m.text}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="p-3.5 bg-white/55 dark:bg-white/[0.06] border border-white/60 dark:border-white/15 rounded-2xl space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-neutral-100 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-slate-800 dark:text-neutral-100" />
                    <span>{lang === 'zh' ? 'AI 違規風險摘要' : 'AI Risk Summary'}</span>
                  </span>
                  {isSelectedPending && (
                    <button
                      type="button"
                      disabled={isRunningAiTriage}
                      onClick={() => void handleRunAiSummary()}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer flex items-center gap-1 disabled:opacity-50 ${HIGH_CONTRAST_BUTTON}`}
                    >
                      {isRunningAiTriage ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Sparkles className="w-3 h-3" />
                      )}
                      <span>
                        {isRunningAiTriage
                          ? lang === 'zh'
                            ? '分析中...'
                            : 'Analyzing...'
                          : lang === 'zh'
                            ? 'AI 風險評估'
                            : 'Assess'}
                      </span>
                    </button>
                  )}
                </div>

                {(aiDraftByReport[selectedReport.id] || selectedReport.aiSummary) && (
                  <p className="text-[11px] text-slate-800 dark:text-neutral-200 whitespace-pre-line leading-relaxed bg-white/65 dark:bg-white/[0.08] border border-white/60 dark:border-white/15 rounded-lg p-2.5">
                    {aiDraftByReport[selectedReport.id] || selectedReport.aiSummary}
                  </p>
                )}
              </div>
            </>
          )}

          {isSelectedPending ? (
            <div className="p-4 bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-2xl space-y-3 shadow-2xs">
              <input
                type="text"
                value={adminNoteByReport[selectedReport.id] || ''}
                onChange={(e) =>
                  setAdminNoteByReport((prev) => ({
                    ...prev,
                    [selectedReport.id]: e.target.value,
                  }))
                }
                placeholder={lang === 'zh' ? '輸入管理員裁決備註（選填）...' : 'Optional admin note...'}
                className="w-full bg-white/65 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-neutral-50"
              />

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isDeciding}
                  onClick={() => void handleDecision('dismissed')}
                  className="px-3.5 py-2 bg-white/65 dark:bg-white/[0.08] hover:bg-white/85 dark:hover:bg-white/15 text-slate-800 dark:text-neutral-100 border border-white/75 dark:border-white/15 rounded-full font-bold cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>
                    {selectedReport.reasonCategory === 'sex_change_request'
                      ? lang === 'zh'
                        ? '駁回申請'
                        : 'Reject'
                      : selectedReport.orderId
                        ? lang === 'zh'
                          ? '駁回（開放無責取消）'
                          : 'Dismiss (Allow Cancel)'
                        : lang === 'zh'
                          ? '駁回檢舉'
                          : 'Dismiss Report'}
                  </span>
                </button>

                {selectedReport.reasonCategory !== 'sex_change_request' && (
                  <button
                    type="button"
                    disabled={isDeciding}
                    onClick={() => void handleDecision('malicious_report')}
                    className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-full font-bold cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>{lang === 'zh' ? '惡意檢舉' : 'Malicious'}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isDeciding}
                  onClick={() => void handleDecision('confirmed_violation')}
                  className={`px-4 py-2 rounded-full font-bold cursor-pointer flex items-center gap-1.5 disabled:opacity-50 ${
                    selectedReport.reasonCategory === 'sex_change_request'
                      ? HIGH_CONTRAST_BUTTON
                      : 'bg-rose-700 hover:bg-rose-800 text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {selectedReport.reasonCategory === 'sex_change_request'
                      ? lang === 'zh'
                        ? '核准變更'
                        : 'Approve'
                      : lang === 'zh'
                        ? '確認違規 (-10)'
                        : 'Confirm (-10)'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            selectedReport.adminNote && (
              <div className="p-3 bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 rounded-xl text-[11px] text-slate-700 dark:text-neutral-300">
                <span className="font-bold">{lang === 'zh' ? '審核備註：' : 'Note: '}</span>
                {selectedReport.adminNote}
              </div>
            )
          )}
        </div>
      );
    }

    return null;
  };

  // Compact List Rows: Title + Type + Time ONLY (#30)
  const renderCompactList = () => {
    if (activeTab === 'pending_reports' || activeTab === 'sex_change') {
      const list = activeTab === 'pending_reports' ? pendingGeneralReports : pendingSexRequests;
      if (list.length === 0) {
        return (
          <div className={`relative overflow-hidden rounded-2xl p-12 text-center text-slate-400 text-xs ${LIQUID_GLASS_CARD}`}>
            {activeTab === 'pending_reports'
              ? lang === 'zh'
                ? '目前沒有待審核的檢舉案件'
                : 'No pending reports'
              : lang === 'zh'
                ? '目前沒有性別變更申請'
                : 'No sex change requests'}
          </div>
        );
      }
      return (
        <div className={`relative rounded-2xl divide-y divide-slate-200/50 dark:divide-white/10 overflow-hidden ${LIQUID_GLASS_CARD}`}>
          {list.map((rep) => (
            <button
              key={rep.id}
              type="button"
              onClick={() => setSelectedReportId(rep.id)}
              className="w-full min-h-[58px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 transition-colors cursor-pointer"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-bold shrink-0">
                    {getCategoryLabel(rep.reasonCategory, lang)}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">{rep.createdAt}</span>
                </div>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-50 truncate">
                  {rep.taskTitle || rep.reporterName || rep.taskId}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      );
    }

    if (activeTab === 'low_score') {
      if (lowScoreUsers.length === 0) {
        return (
          <div className={`relative overflow-hidden rounded-2xl p-12 text-center text-slate-400 text-xs ${LIQUID_GLASS_CARD}`}>
            {lang === 'zh' ? '目前沒有信任指數低於 60 分的用戶' : 'No low-trust users (< 60)'}
          </div>
        );
      }

      return (
        <div className={`relative rounded-2xl divide-y divide-slate-200/50 dark:divide-white/10 overflow-hidden ${LIQUID_GLASS_CARD}`}>
          {lowScoreUsers.map((usr) => {
            const isSending = sendingWarningUid === usr.uid;
            return (
              <div
                key={usr.uid}
                className="px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-900 dark:text-neutral-50 truncate">
                      {usr.nickname}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/15 dark:bg-rose-500/20 border border-rose-300/50 dark:border-rose-400/30 text-rose-700 dark:text-rose-300 font-mono text-[10px] font-bold tabular-nums">
                      {lang === 'zh' ? `信任指數 ${usr.trustScore}` : `Trust ${usr.trustScore}`}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white/60 dark:bg-white/[0.08] border border-white/60 dark:border-white/15 text-slate-700 dark:text-neutral-200 font-mono text-[10px] font-semibold tabular-nums">
                      {lang === 'zh' ? `違規 ${usr.violationCount} 次` : `${usr.violationCount} violation(s)`}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-neutral-400 truncate">
                    {usr.nccuEmail}
                  </p>
                </div>

                {onSendLowScoreWarning && (
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={async () => {
                      setSendingWarningUid(usr.uid);
                      try {
                        await onSendLowScoreWarning(usr);
                      } finally {
                        setSendingWarningUid(null);
                      }
                    }}
                    className={`px-3 py-2 rounded-full text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 ${HIGH_CONTRAST_BUTTON}`}
                  >
                    {isSending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Bell className="w-3.5 h-3.5" />
                    )}
                    <span>{lang === 'zh' ? '發送提醒通知' : 'Send Warning'}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    if (activeTab === 'review_appeals') {
      if (pendingReviewAppeals.length === 0) {
        return (
          <div className={`relative overflow-hidden rounded-2xl p-12 text-center text-slate-400 text-xs ${LIQUID_GLASS_CARD}`}>
            {lang === 'zh' ? '目前沒有待審核的評價上訴案件' : 'No pending review appeals'}
          </div>
        );
      }
      return (
        <div className={`relative rounded-2xl divide-y divide-slate-200/50 dark:divide-white/10 overflow-hidden ${LIQUID_GLASS_CARD}`}>
          {pendingReviewAppeals.map((fb) => (
            <button
              key={fb.id}
              type="button"
              onClick={() => setSelectedFeedbackId(fb.id)}
              className="w-full min-h-[58px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/40 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] font-bold shrink-0">
                    {getFeedbackCategoryLabel(fb.category, lang)}
                  </span>
                  {fb.evidenceUrl && (
                    <span className="px-1.5 py-0.5 rounded bg-white/75 dark:bg-white/10 text-slate-600 dark:text-neutral-300 border border-white/60 dark:border-white/15 text-[10px] font-medium shrink-0">
                      {lang === 'zh' ? '附截圖' : 'Screenshot'}
                    </span>
                  )}
                  <span className="text-[10px] font-mono text-slate-400">{fb.createdAt || ''}</span>
                </div>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-50 truncate">
                  {fb.nickname} · {fb.content.split('\n')[0] || fb.content}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      );
    }

    if (activeTab === 'feedbacks') {
      if (activeFeedbacks.length === 0) {
        return (
          <div className={`relative overflow-hidden rounded-2xl p-12 text-center text-slate-400 text-xs ${LIQUID_GLASS_CARD}`}>
            {lang === 'zh' ? '目前沒有待處理的用戶回饋' : 'No pending feedback'}
          </div>
        );
      }
      return (
        <div className={`relative rounded-2xl divide-y divide-slate-200/50 dark:divide-white/10 overflow-hidden ${LIQUID_GLASS_CARD}`}>
          {activeFeedbacks.map((fb) => (
            <button
              key={fb.id}
              type="button"
              onClick={() => setSelectedFeedbackId(fb.id)}
              className="w-full min-h-[58px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/40 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-white/65 dark:bg-white/[0.08] text-slate-800 dark:text-neutral-200 border border-white/60 dark:border-white/15 text-[10px] font-bold shrink-0">
                    {getFeedbackCategoryLabel(fb.category, lang)}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">{fb.createdAt || ''}</span>
                </div>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-50 truncate">
                  {fb.nickname}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      );
    }

    // Resolved tab
    if (resolvedReports.length === 0 && resolvedFeedbacks.length === 0) {
      return (
        <div className={`relative overflow-hidden rounded-2xl p-12 text-center text-slate-400 text-xs ${LIQUID_GLASS_CARD}`}>
          {lang === 'zh' ? '尚無已結案紀錄' : 'No resolved records'}
        </div>
      );
    }

    return (
      <div className={`relative rounded-2xl divide-y divide-slate-200/50 dark:divide-white/10 overflow-hidden ${LIQUID_GLASS_CARD}`}>
        {resolvedReports.map((rep) => (
          <button
            key={`rep-${rep.id}`}
            type="button"
            onClick={() => setSelectedReportId(rep.id)}
            className="w-full min-h-[58px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 transition-colors cursor-pointer"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded bg-white/70 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 text-[10px] font-bold shrink-0">
                  {getCategoryLabel(rep.reasonCategory, lang)}
                </span>
                <span className="text-[10px] font-mono text-slate-400">{rep.createdAt}</span>
              </div>
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-50 truncate">
                {rep.taskTitle || rep.taskId}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        ))}

        {resolvedFeedbacks.map((fb) => (
          <button
            key={`fb-${fb.id}`}
            type="button"
            onClick={() => setSelectedFeedbackId(fb.id)}
            className="w-full min-h-[58px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-700/40 transition-colors cursor-pointer"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded bg-white/70 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 text-[10px] font-bold shrink-0">
                  {getFeedbackCategoryLabel(fb.category, lang)}
                </span>
                <span className="text-[10px] font-mono text-slate-400">{fb.createdAt || ''}</span>
              </div>
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-50 truncate">
                {fb.nickname}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        ))}
      </div>
    );
  };

  const tabs: { id: AdminCategoryTab; label: string; dot: boolean }[] = [
    {
      id: 'pending_reports',
      label: lang === 'zh' ? '待審檢舉' : 'Reports',
      dot: pendingGeneralReports.length > 0,
    },
    {
      id: 'review_appeals',
      label: lang === 'zh' ? '評價上訴' : 'Rev Appeal',
      dot: pendingReviewAppeals.length > 0,
    },
    {
      id: 'sex_change',
      label: lang === 'zh' ? '性別變更' : 'Sex Req',
      dot: pendingSexRequests.length > 0,
    },
    {
      id: 'low_score',
      label: lang === 'zh' ? '低分監控' : 'Low Score',
      dot: lowScoreUsers.length > 0,
    },
    {
      id: 'feedbacks',
      label: lang === 'zh' ? '用戶回饋' : 'Feedback',
      dot: activeFeedbacks.length > 0,
    },
    {
      id: 'resolved',
      label: lang === 'zh' ? '已結案' : 'Resolved',
      dot: false,
    },
  ];

  const isViewingDetail = Boolean(selectedReport || selectedFeedback);

  const innerContent = (
    <div className={asTabView ? 'space-y-3.5 pb-24 text-xs' : 'flex-1 overflow-y-auto p-4 space-y-3.5 text-xs'}>
      {/* Layered Skeuomorphic Folder Drawer Tabs */}
      {!isViewingDetail && (
        <div className={FOLDER_TAB_RAIL}>
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setSelectedReportId(null);
                  setSelectedFeedbackId(null);
                }}
                className={`flex-1 min-w-[66px] px-2 py-2.5 rounded-t-2xl text-[11px] whitespace-nowrap flex items-center justify-center gap-1 transition-all duration-200 cursor-pointer select-none ${
                  active ? FOLDER_TAB_ACTIVE : FOLDER_TAB_INACTIVE
                }`}
              >
                <span>{tab.label}</span>
                {tab.dot && (
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-900 dark:bg-white shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {isViewingDetail ? renderDetailView() : renderCompactList()}

      {previewEvidenceUrl && (
        <div
          className={`fixed inset-0 z-[70] flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}
          onClick={() => setPreviewEvidenceUrl(null)}
        >
          <div className="relative max-w-2xl w-full flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewEvidenceUrl(null)}
              aria-label={lang === 'zh' ? '關閉預覽' : 'Close'}
              className="self-end w-9 h-9 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewEvidenceUrl}
              alt="Evidence preview"
              className="max-h-[80vh] w-auto rounded-2xl object-contain bg-black/40 border border-white/30"
            />
          </div>
        </div>
      )}
    </div>
  );

  // Render inline inside main layout container when activeTab === 'admin' (#30)
  if (asTabView) {
    return innerContent;
  }

  // Fallback modal wrapper (if invoked via modal anywhere else)
  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 ${GLASS_MODAL_BACKDROP}`}>
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative rounded-[28px] w-full max-w-2xl h-[88vh] flex flex-col overflow-hidden text-xs ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
      >
        <div className={`px-5 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 pb-4 flex items-center justify-between shrink-0 ${CHARCOAL_MODAL_HEADER}`}>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-amber-500 dark:text-amber-400 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50">
              {lang === 'zh' ? '管理審核後台' : 'Admin Console'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/60 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 flex items-center justify-center text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {innerContent}
      </motion.div>
    </div>
  );
};
