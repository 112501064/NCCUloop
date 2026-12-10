import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Loader2, Send, ShieldAlert, X } from 'lucide-react';
import { Language } from '../types';
import {
  BRIGHT_MODAL_CARD,
  GLASS_MODAL_BACKDROP,
  HIGH_CONTRAST_BUTTON,
  IRIDESCENT_MODAL_FRAME,
  SPRING_PHYSICS,
} from '../utils/glass';

interface AiModerationWarningModalProps {
  isOpen: boolean;
  reason: string;
  contextLabel?: string;
  deductedPoints?: number;
  onClose: () => void;
  onSubmitAppeal: (appealMessage: string, originalReason: string) => Promise<void> | void;
  lang: Language;
}

export const AiModerationWarningModal: React.FC<AiModerationWarningModalProps> = ({
  isOpen,
  reason,
  contextLabel,
  deductedPoints = 5,
  onClose,
  onSubmitAppeal,
  lang,
}) => {
  const [appealMessage, setAppealMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAppealMessage('');
      setIsSubmitting(false);
      setSubmitted(false);
    }
  }, [isOpen, reason]);

  if (!isOpen) return null;

  const handleAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || submitted) return;
    setIsSubmitting(true);
    try {
      await onSubmitAppeal(
        appealMessage.trim() ||
          (lang === 'zh'
            ? '我認為此次內容屬正常校園互助，請管理員人工覆核恢復分數。'
            : 'I believe this content complies with campus guidelines; please review and restore my score.'),
        reason
      );
      setSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[140] flex items-center justify-center p-4 ${GLASS_MODAL_BACKDROP}`}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative rounded-[28px] max-w-md w-full overflow-hidden p-5 sm:p-6 space-y-4 text-xs ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-rose-500/15 dark:bg-rose-500/25 border border-rose-300/60 dark:border-rose-500/35 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-neutral-50">
                {lang === 'zh' ? 'AI 安全審核警告' : 'AI Safety Moderation Warning'}
              </h3>
              {contextLabel && (
                <p className="text-[11px] text-slate-500 dark:text-neutral-400">{contextLabel}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'zh' ? '關閉' : 'Close'}
            className="w-8 h-8 rounded-full bg-white/60 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 flex items-center justify-center text-slate-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 rounded-2xl bg-rose-50/85 dark:bg-rose-950/55 border border-rose-200/80 dark:border-rose-800/70 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-600 text-white font-bold text-[11px]">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>
              {deductedPoints > 0
                ? lang === 'zh'
                  ? `已即時扣除 ${deductedPoints} 分信任指數`
                  : `-${deductedPoints} Trust Score Deducted`
                : lang === 'zh'
                  ? '已記錄安全審核警示'
                  : 'Safety Warning Recorded'}
            </span>
          </div>
          <p className="text-rose-900 dark:text-rose-100 leading-relaxed font-medium">
            {reason ||
              (lang === 'zh'
                ? '系統偵測到輸入文字或圖片違反校園安全規範，已阻擋本次送出。'
                : 'Detected text or image content violating campus safety rules; submission blocked.')}
          </p>
        </div>

        {submitted ? (
          <div className="p-4 rounded-2xl bg-emerald-50/85 dark:bg-emerald-950/45 border border-emerald-200 dark:border-emerald-800/70 space-y-2 text-center">
            <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <p className="font-bold text-emerald-900 dark:text-emerald-100">
              {lang === 'zh' ? '上訴案件已送交管理員審核' : 'Appeal submitted to Admins'}
            </p>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
              {lang === 'zh'
                ? `管理員人工覆核核准後，系統將自動為您恢復 ${deductedPoints} 分信任指數。`
                : `Once approved by an Admin, +${deductedPoints} Trust Score will be restored automatically.`}
            </p>
            <button
              type="button"
              onClick={onClose}
              className={`w-full mt-2 py-2.5 rounded-full font-bold text-xs cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
            >
              {lang === 'zh' ? '我知道了' : 'Got It'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleAppeal} className="space-y-3">
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700 dark:text-neutral-200">
                {lang === 'zh'
                  ? '若認為 AI 誤判，可附說明向管理員提出上訴'
                  : 'Think this was a false positive? Submit an appeal to Admins'}
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={appealMessage}
                onChange={(e) => setAppealMessage(e.target.value)}
                placeholder={
                  lang === 'zh'
                    ? '簡述內容背景或誤判原因（選填，將連同審核紀錄一併送交管理員）...'
                    : 'Explain why this content is safe for campus mutual aid (optional)...'
                }
                className="w-full rounded-2xl bg-white/65 dark:bg-white/[0.07] border border-white/80 dark:border-white/15 p-3 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900/30 dark:focus:ring-white/30"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-full bg-white/60 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 font-semibold text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
              >
                {lang === 'zh' ? '返回修改' : 'Edit Content'}
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className={`flex-1 py-2.5 px-4 rounded-full font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${HIGH_CONTRAST_BUTTON}`}
              >
                {isSubmitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{lang === 'zh' ? '向管理員提出上訴' : 'Appeal to Admin'}</span>
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
};
