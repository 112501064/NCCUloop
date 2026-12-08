import React, { useState, useRef } from 'react';
import { motion } from 'motion/react';
import { BRIGHT_MODAL_CARD, GLASS_MODAL_BACKDROP, HIGH_CONTRAST_BUTTON, IRIDESCENT_MODAL_FRAME, SPRING_PHYSICS } from '../utils/glass';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, storage } from '../firebase';
import { OrderItem, PostItem, UserProfile, DisputeCategory, Language } from '../types';
import { I18N } from '../data/i18n';
import { moderateGenericContent } from '../utils/aiModeration';
import { X, AlertTriangle, ShieldAlert, Lock, Upload, Trash2, CheckSquare, CheckCircle2, Ban, Loader2 } from 'lucide-react';

interface ReportDisputeModalProps {
  isOpen: boolean;
  onClose: () => void;
  order?: OrderItem | null;
  post?: PostItem | null;
  currentUser: UserProfile;
  isTargetBlocked?: boolean;
  onSubmitReport: (params: {
    order?: OrderItem | null;
    post?: PostItem | null;
    category: DisputeCategory;
    categories: DisputeCategory[];
    description: string;
    evidenceUrl?: string;
    evidenceUrls?: string[];
  }) => Promise<boolean | void> | boolean | void;
  onBlockUser?: (uid: string, nickname: string) => Promise<void> | void;
  onModerationFlagged?: (reason: string, contextLabel: string) => void;
  onShowToast?: (msg: string) => void;
  lang: Language;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('READ_ERROR'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('IMAGE_LOAD_ERROR'));
      img.onload = () => {
        const maxDim = 900;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('CANVAS_ERROR'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl.length > 200000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.5);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const ReportDisputeModal: React.FC<ReportDisputeModalProps> = ({
  isOpen,
  onClose,
  order,
  post,
  currentUser,
  isTargetBlocked = false,
  onSubmitReport,
  onBlockUser,
  onModerationFlagged,
  onShowToast,
  lang,
}) => {
  const [selectedCategories, setSelectedCategories] = useState<DisputeCategory[]>(() =>
    order ? ['no_show'] : ['fraud']
  );
  const [description, setDescription] = useState<string>('');
  const [evidencePreviews, setEvidencePreviews] = useState<{ file: File; url: string }[]>([]);
  const [uploadError, setUploadError] = useState<string>('');
  const [submitError, setSubmitError] = useState<string>('');
  const [isProcessingImage, setIsProcessingImage] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [reportSubmittedSuccess, setReportSubmittedSuccess] = useState<boolean>(false);
  const [isBlockingAfterReport, setIsBlockingAfterReport] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen || (!order && !post)) return null;

  const t = I18N[lang];

  let targetUserLabel = '';
  let contextTitle = '';
  if (order) {
    const isCreator = currentUser.id === order.creatorUid;
    const bothRevealed = Boolean(
      order.isFemaleDormOnly || (order.revealCreator && order.revealAccepter)
    );
    const peerNick = isCreator ? order.accepterName : order.creatorName;
    const peerReal = isCreator ? order.accepterRealName : order.creatorRealName;
    targetUserLabel = bothRevealed
      ? peerReal
        ? `${peerNick}（${peerReal}）`
        : peerNick
      : lang === 'zh'
        ? '匿名同學'
        : 'Anonymous Peer';
    contextTitle = lang === 'zh' ? order.taskTitle : order.taskTitleEn || order.taskTitle;
  } else if (post) {
    targetUserLabel =
      post.isCreatorAnonymous === true && !post.isFemaleDormOnly
        ? lang === 'zh'
          ? '匿名同學'
          : 'Anonymous Student'
        : post.creatorName;
    contextTitle = lang === 'zh' ? post.title : post.titleEn || post.title;
  }

  const categoryOptions: { id: DisputeCategory; zh: string; en: string }[] = [
    { id: 'harassment', zh: '暴力威脅與人身安全', en: 'Violence & Personal Safety' },
    { id: 'dangerous_items', zh: '公共危險與違禁物品', en: 'Dangerous or Prohibited Items' },
    { id: 'fraud', zh: '詐騙與惡意收款不履約', en: 'Fraud & Unfulfilled Payment' },
    { id: 'verbal_abuse', zh: '言語騷擾、歧視與人身攻擊', en: 'Verbal Harassment & Discrimination' },
    { id: 'sex_restriction_violation', zh: '違反宿舍／廁所生理性別規定', en: 'Dorm / Restroom Sex Restriction Violation' },
    { id: 'no_show', zh: '無故放鳥與惡意爽約', en: 'No-Show & Malicious Absence' },
    { id: 'spam', zh: '廣告洗版與非校園相關內容', en: 'Spam & Non-Campus Content' },
    { id: 'other', zh: '其他違規事項', en: 'Other Violations' },
  ];

  const toggleCategory = (id: DisputeCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((c) => c !== id)
          : prev // keep at least 1
        : [...prev, id]
    );
  };

  const handleSelectEvidence = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 5 - evidencePreviews.length);
    if (files.length === 0) return;
    setUploadError('');
    setIsProcessingImage(true);

    try {
      const newItems: { file: File; url: string }[] = [];
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        const compressed = await compressImageToDataUrl(file);
        newItems.push({ file, url: compressed });
      }
      setEvidencePreviews((prev) => [...prev, ...newItems].slice(0, 5));
    } catch {
      setUploadError(
        lang === 'zh' ? '部分圖片讀取失敗，請重新選擇。' : 'Failed to process some images.'
      );
    } finally {
      setIsProcessingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveEvidence = (index: number) => {
    setEvidencePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const targetUid = order
    ? currentUser.id === order.creatorUid
      ? order.accepterUid
      : order.creatorUid
    : post?.creatorId || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError('');
    setIsSubmitting(true);

    try {
      const modRes = await moderateGenericContent({
        contextType: 'report',
        text: description.trim(),
        imageDataUrls: evidencePreviews.map((p) => p.url),
      });
      if (modRes.flagged) {
        const reason =
          lang === 'zh'
            ? modRes.reasonZh || '舉報內容或圖片違反安全規範。'
            : modRes.reasonEn || 'Report text or image violates safety guidelines.';
        if (onModerationFlagged) {
          onModerationFlagged(reason, lang === 'zh' ? '舉報內容審核' : 'Report Moderation');
        } else {
          setSubmitError(reason);
        }
        return;
      }

      const uploadedUrls: string[] = [];
      for (const item of evidencePreviews) {
        let finalUrl = item.url;
        if (auth.currentUser) {
          try {
            const res = await fetch(item.url);
            const blob = await res.blob();
            const safeName = item.file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 40) || 'evidence.jpg';
            const storageRef = ref(storage, `report_evidence/${currentUser.id}/${Date.now()}_${safeName}`);
            const snap = await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
            const url = await getDownloadURL(snap.ref);
            if (url && url.length <= 250000) finalUrl = url;
          } catch {
            // fallback to data url
          }
        }
        uploadedUrls.push(finalUrl);
      }

      const primaryCategory = selectedCategories[0] || (order ? 'no_show' : 'fraud');
      const result = await onSubmitReport({
        order,
        post,
        category: primaryCategory,
        categories: selectedCategories,
        description:
          description.trim() ||
          (lang === 'zh' ? '校園安全舉報提交' : 'Campus safety report submitted'),
        evidenceUrl: uploadedUrls[0],
        evidenceUrls: uploadedUrls,
      });

      if (result === false) {
        setSubmitError(
          lang === 'zh'
            ? '送出舉報時發生錯誤，請檢查網路連線或稍後重試。'
            : 'Failed to submit report. Please try again.'
        );
        return;
      }

      if (onShowToast) {
        onShowToast(
          order
            ? lang === 'zh'
              ? '舉報已送出，聊天室已即時安全鎖定，管理員將儘速審查。'
              : 'Report submitted. Chat is locked securely for admin review.'
            : lang === 'zh'
              ? '檢舉已送出，管理員將儘速審核該則任務內容。'
              : 'Report submitted. Admins will review this task shortly.'
        );
      }

      if (onBlockUser && targetUid && targetUid !== currentUser.id && !isTargetBlocked) {
        setReportSubmittedSuccess(true);
      } else {
        onClose();
      }
    } catch {
      setSubmitError(
        lang === 'zh'
          ? '送出舉報失敗，請稍後再試。'
          : 'Failed to submit report. Please retry.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 ${GLASS_MODAL_BACKDROP}`}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_PHYSICS}
        className={`relative rounded-[28px] max-w-lg w-full overflow-hidden text-xs flex flex-col max-h-[92vh] ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
      >
        {/* Header */}
        <div className="bg-rose-50/90 dark:bg-rose-950/85 backdrop-blur-xl text-rose-950 dark:text-rose-50 px-5 pb-4 pt-[max(env(safe-area-inset-top),16px)] sm:pt-4 flex items-center justify-between shrink-0 border-b border-rose-200/80 dark:border-rose-800/60">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold">{t.disputeTitle}</h3>
              <p className="text-[11px] text-rose-700 dark:text-rose-200 truncate">
                {lang === 'zh' ? '對象：' : 'Target: '}
                {targetUserLabel} · {contextTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/60 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 flex items-center justify-center text-rose-700 dark:text-rose-300 hover:text-rose-950 dark:hover:text-white hover:bg-white dark:hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {reportSubmittedSuccess ? (
          <div className="p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 dark:bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="space-y-1.5">
              <h4 className="text-sm font-bold text-slate-900 dark:text-neutral-50">
                {lang === 'zh'
                  ? '已送出舉報，是否同時封鎖對方？'
                  : 'Report Submitted — Block This User?'}
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-relaxed">
                {lang === 'zh'
                  ? '封鎖後雙方將互不可見對方發佈的任務與私訊，您隨時可於「個人 > 設定 > 已封鎖名單」解除封鎖。'
                  : 'Blocking hides both sides’ tasks and chats. You can unblock anytime in Profile Settings.'}
              </p>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-full bg-white/65 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 font-bold text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
              >
                {lang === 'zh' ? '暫不封鎖' : 'Not Now'}
              </button>
              <button
                type="button"
                disabled={isBlockingAfterReport}
                onClick={async () => {
                  if (!onBlockUser || !targetUid) return;
                  setIsBlockingAfterReport(true);
                  try {
                    await onBlockUser(targetUid, targetUserLabel);
                    onClose();
                  } finally {
                    setIsBlockingAfterReport(false);
                  }
                }}
                className={`flex-1 py-2.5 rounded-full font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${HIGH_CONTRAST_BUTTON}`}
              >
                {isBlockingAfterReport ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Ban className="w-3.5 h-3.5" />
                )}
                <span>{lang === 'zh' ? '確認封鎖對方' : 'Block User'}</span>
              </button>
            </div>
          </div>
        ) : (
          <>

        {/* Policy Banner */}
        <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/80 text-amber-950 dark:text-amber-200 flex items-start gap-2 shrink-0">
          <Lock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="text-[11px] leading-relaxed">
            {order
              ? lang === 'zh'
                ? '送出後對話將立即暫時凍結並保密進入管理員審核；經確認違規將扣除 10 分並終止訂單，舉報者身分將永久匿名保護。'
                : 'Chat pauses privately for admin review. Penalties apply only if confirmed; reporter identity is permanently protected.'
              : lang === 'zh'
                ? '送出後將保密進入管理員審核；經確認違規將下架該任務並依規處理，舉報者身分將永久匿名保護。'
                : 'Submitted privately for admin review. Violating tasks will be removed; reporter identity is permanently protected.'}
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* BubblePicker: Organic overlapping bubbles */}
          <div className="space-y-2">
            <label className="block text-slate-800 dark:text-slate-100 font-bold">
              {lang === 'zh' ? '選擇違規事項（可複選多項氣泡）' : 'Violation Categories (Tap Bubbles to Select)'}
            </label>
            <div className="flex flex-wrap gap-2 pt-1">
              {categoryOptions.map((opt) => {
                const checked = selectedCategories.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleCategory(opt.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold transition-all duration-200 cursor-pointer select-none active:scale-95 ${
                      checked
                        ? 'scale-105 bg-gradient-to-r from-rose-500 to-rose-600 text-white border-rose-400/90 shadow-[0_4px_16px_rgba(244,63,94,0.35)]'
                        : 'bg-white/60 dark:bg-white/[0.08] backdrop-blur-md border-white/80 dark:border-white/15 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-white/15'
                    }`}
                  >
                    <span>{lang === 'zh' ? opt.zh : opt.en}</span>
                    {checked && <CheckSquare className="w-3.5 h-3.5 text-white shrink-0 ml-0.5" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-slate-700 dark:text-slate-200 font-bold mb-1">
              {lang === 'zh' ? '詳細事發說明 (選填)' : 'Incident Details (Optional)'}
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                lang === 'zh'
                  ? '請簡述事發經過、約定時間與具體問題...'
                  : 'Describe timeline, agreed meeting point, and issue...'
              }
              className="w-full bg-white/60 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 rounded-xl p-2.5 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-rose-700"
            />
          </div>

          {/* Multiple Evidence Upload */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-slate-700 dark:text-neutral-200 font-bold">
                {lang === 'zh'
                  ? `上傳佐證截圖（已選 ${evidencePreviews.length}/5 張）`
                  : `Evidence Screenshots (${evidencePreviews.length}/5)`}
              </label>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleSelectEvidence}
              className="hidden"
            />

            {evidencePreviews.length < 5 && (
              <button
                type="button"
                disabled={isProcessingImage}
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-3 px-3 border-2 border-dashed border-slate-300/80 dark:border-white/20 hover:border-rose-400 bg-white/50 dark:bg-white/[0.05] hover:bg-rose-50/40 dark:hover:bg-rose-950/30 rounded-xl flex items-center justify-center gap-2 text-slate-600 dark:text-neutral-300 cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span className="font-semibold text-[11px]">
                  {isProcessingImage
                    ? lang === 'zh'
                      ? '圖片處理中...'
                      : 'Processing...'
                    : lang === 'zh'
                      ? '＋ 點擊選擇多張聊天截圖或轉帳憑證'
                      : '+ Add Evidence Screenshots'}
                </span>
              </button>
            )}

            {evidencePreviews.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                {evidencePreviews.map((item, idx) => (
                  <div
                    key={idx}
                    className="relative rounded-xl overflow-hidden border border-white/75 dark:border-white/15 bg-white/65 dark:bg-white/[0.06] p-1 flex flex-col items-center group"
                  >
                    <img
                      src={item.url}
                      alt={`Preview ${idx + 1}`}
                      className="w-full h-24 object-cover rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveEvidence(idx)}
                      aria-label="Remove image"
                      className="absolute top-2 right-2 p-1 rounded-full bg-rose-600 text-white shadow-md hover:bg-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate w-full px-1 text-center mt-1">
                      {item.file.name.slice(0, 16)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {uploadError && (
              <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">{uploadError}</p>
            )}
            {submitError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 font-semibold text-[11px]">
                {submitError}
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-50 cursor-pointer"
            >
              {lang === 'zh' ? '取消' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isProcessingImage}
              className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-full shadow-xs transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              {isSubmitting ? (
                <span>{lang === 'zh' ? '送出舉報中...' : 'Submitting...'}</span>
              ) : (
                <>
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>{t.submitDispute}</span>
                </>
              )}
            </button>
          </div>
        </form>
          </>
        )}
      </motion.div>
    </div>
  );
};
