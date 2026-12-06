import React, { useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase';
import { UserProfile, Language, CampusZone, BiologicalSex, SeenTipsMap } from '../types';
import { APP_CONFIG, isAllowedNccuEmail } from '../config/appConfig';
import { NccuLoopLogo } from './NccuLoopLogo';
import {
  FROSTED_GLOW_CAPSULE_CARD,
  HIGH_CONTRAST_BUTTON,
  MISTY_ICE_BLUE_GLOW,
  SHIMMER_CAPSULE_BUTTON,
} from '../utils/glass';
import {
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Globe,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Lock,
  Plus,
  X,
  GraduationCap,
} from 'lucide-react';

interface OnboardingGateProps {
  onComplete: (userProfile: Partial<UserProfile>) => void;
  onExistingAccountLogin?: (userProfile: Partial<UserProfile>) => void;
  onQuickDemoLogin?: () => void;
  lang: Language;
  onToggleLang: () => void;
}

const isDemoEnabled =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO === 'true';

const PROGRAM_SUGGESTIONS = ['金融科技學程', '創意實驗室', '人工智慧微學程', '大數據分析學程'];

export const OnboardingGate: React.FC<OnboardingGateProps> = ({
  onComplete,
  onExistingAccountLogin,
  onQuickDemoLogin,
  lang,
  onToggleLang,
}) => {
  const [step, setStep] = useState<number>(1);

  // Step 1: Firebase Google Authentication (Strictly @g.nccu.edu.tw ONLY)
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');
  const [verifiedUid, setVerifiedUid] = useState<string>('');
  const [verifiedEmail, setVerifiedEmail] = useState<string>('');
  const [verifiedAvatar, setVerifiedAvatar] = useState<string>('');

  // Step 2: Profile + Academic Background + Immutable Biological Sex Lock
  const [nickname, setNickname] = useState<string>('');
  const [realName, setRealName] = useState<string>('');
  const [majorGrade, setMajorGrade] = useState<string>('');
  const [doubleMajors, setDoubleMajors] = useState<string[]>([]);
  const [doubleMajorInput, setDoubleMajorInput] = useState<string>('');
  const [minors, setMinors] = useState<string[]>([]);
  const [minorInput, setMinorInput] = useState<string>('');
  const [programs, setPrograms] = useState<string[]>([]);
  const [programInput, setProgramInput] = useState<string>('');
  const [activeAcademicField, setActiveAcademicField] = useState<
    'doubleMajor' | 'minor' | 'program' | null
  >(null);
  const [selectedZone, setSelectedZone] = useState<CampusZone>('downhill');
  const [biologicalSex, setBiologicalSex] = useState<BiologicalSex | null>(null);

  // Step 3: Preferred Offline / Transfer Payment Methods (Optional)
  const [selectedGateways, setSelectedGateways] = useState<string[]>(['line_pay', 'jko_pay']);

  const handleNccuGoogleSignIn = async () => {
    setAuthError('');
    setIsSigningIn(true);

    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      const email = user.email?.trim() || '';

      if (!isAllowedNccuEmail(email)) {
        await signOut(auth);
        setAuthError(
          lang === 'zh'
            ? '請使用政大 Google 教育帳號 @g.nccu.edu.tw 登入，確保一人一號實名安全。'
            : 'Only @g.nccu.edu.tw accounts are allowed.'
        );
        return;
      }

      // Immediately inspect Firestore users/{uid}: returning users skip onboarding Step 2/3 completely
      const existingSnap = await getDoc(doc(db, 'users', user.uid)).catch(() => null);
      if (existingSnap && existingSnap.exists()) {
        const u = existingSnap.data();
        const hasSetup =
          u.isProfileSetup === true ||
          (Boolean(u.majorGrade || u.department) &&
            (u.biologicalSex === 'female' || u.biologicalSex === 'male'));
        if (hasSetup) {
          const bioSex: BiologicalSex =
            u.biologicalSex === 'male' || u.biologicalSex === 'female'
              ? u.biologicalSex
              : 'female';
          const nick = String(u.nickname || user.displayName || email.split('@')[0]);
          const hydrated: Partial<UserProfile> = {
            id: user.uid,
            nccuEmail: email,
            studentId: String(u.studentId || email.split('@')[0]),
            name: nick,
            nickname: nick,
            realName: String(u.realName || nick),
            nameEn: nick,
            avatar: user.photoURL || undefined,
            biologicalSex: bioSex,
            gender: bioSex,
            isProfileSetup: true,
            department: String(u.department || u.majorGrade || ''),
            year: String(u.year || ''),
            majorGrade: u.majorGrade ? String(u.majorGrade) : undefined,
            doubleMajors: Array.isArray(u.doubleMajors) ? u.doubleMajors.map(String) : [],
            minors: Array.isArray(u.minors) ? u.minors.map(String) : [],
            programs: Array.isArray(u.programs) ? u.programs.map(String) : [],
            dormLocation: String(u.dormLocation || ''),
            bio: u.bio !== undefined ? String(u.bio) : '',
            zone: (u.zone as CampusZone) || 'downhill',
            canTutorSubjects: Array.isArray(u.canTutorSubjects)
              ? u.canTutorSubjects.map(String)
              : [],
            subscribedTags: Array.isArray(u.subscribedTags) ? u.subscribedTags.map(String) : [],
            trustScore: typeof u.trustScore === 'number' ? u.trustScore : 90,
            helpCount:
              typeof u.helpCount === 'number'
                ? u.helpCount
                : typeof u.completedTasks === 'number'
                  ? u.completedTasks
                  : 0,
            completedTasks: typeof u.completedTasks === 'number' ? u.completedTasks : 0,
            maliciousReportCount:
              typeof u.maliciousReportCount === 'number' ? u.maliciousReportCount : 0,
            reportSuspendedUntil:
              typeof u.reportSuspendedUntil === 'number' ? u.reportSuspendedUntil : undefined,
            seenTips:
              u.seenTips && typeof u.seenTips === 'object'
                ? ({
                    map: Boolean((u.seenTips as Record<string, unknown>).map),
                    post: Boolean((u.seenTips as Record<string, unknown>).post),
                    chatRoom: Boolean((u.seenTips as Record<string, unknown>).chatRoom),
                    profile: Boolean((u.seenTips as Record<string, unknown>).profile),
                  } satisfies SeenTipsMap)
                : undefined,
            isVerifiedStudent: true,
          };
          if (onExistingAccountLogin) {
            onExistingAccountLogin(hydrated);
          } else {
            onComplete(hydrated);
          }
          return;
        }
      }

      setVerifiedUid(user.uid);
      setVerifiedEmail(email);
      setVerifiedAvatar(user.photoURL || '');
      const display = user.displayName?.trim() || '';
      if (!nickname.trim()) {
        setNickname(display || email.split('@')[0]);
      }
      if (!realName.trim() && display) {
        setRealName(display);
      }
      setStep(2);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(
          lang === 'zh'
            ? '已取消 Google 登入視窗，請再試一次。'
            : 'Google sign-in popup closed. Please try again.'
        );
      } else {
        setAuthError(
          lang === 'zh'
            ? 'Google 登入驗證失敗，請確認網路連線或稍後再試。'
            : 'Google sign-in failed. Please try again.'
        );
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const addChip = (
    rawValue: string,
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    setInput: React.Dispatch<React.SetStateAction<string>>,
    maxCount: number
  ) => {
    const clean = rawValue.trim().slice(0, 48);
    if (!clean || list.includes(clean) || list.length >= maxCount) return;
    setList([...list, clean]);
    setInput('');
  };

  const handleVerifyStep2 = () => {
    if (!nickname.trim() || !realName.trim() || !majorGrade.trim() || !biologicalSex) return;
    setStep(3);
  };

  const handleFinish = (withPayment: boolean) => {
    const emailPrefix = verifiedEmail.split('@')[0] || 'nccu_member';
    const sex: BiologicalSex = biologicalSex || 'female';
    const cleanMajorGrade = majorGrade.trim().slice(0, 64);

    // Include any un-submitted text typed into doubleMajor/minor/program inputs cleanly
    const finalDoubleMajors = doubleMajorInput.trim() && !doubleMajors.includes(doubleMajorInput.trim())
      ? [...doubleMajors, doubleMajorInput.trim()]
      : doubleMajors;
    const finalMinors = minorInput.trim() && !minors.includes(minorInput.trim())
      ? [...minors, minorInput.trim()]
      : minors;
    const finalPrograms = programInput.trim() && !programs.includes(programInput.trim())
      ? [...programs, programInput.trim()]
      : programs;

    onComplete({
      id: verifiedUid || undefined,
      nccuEmail: verifiedEmail,
      studentId: emailPrefix,
      nickname: nickname.trim(),
      realName: realName.trim(),
      name: nickname.trim(),
      nameEn: nickname.trim(),
      avatar: verifiedAvatar || undefined,
      biologicalSex: sex,
      gender: sex,
      department: cleanMajorGrade,
      year: '',
      majorGrade: cleanMajorGrade,
      doubleMajors: finalDoubleMajors,
      minors: finalMinors,
      programs: finalPrograms,
      zone: selectedZone,
      trustScore: 90,
      helpCount: 0,
      completedTasks: 0,
      isVerifiedStudent: true,
      boundPaymentGateways: withPayment ? selectedGateways : [],
    });
  };

  const toggleGateway = (gatewayId: string) => {
    if (selectedGateways.includes(gatewayId)) {
      setSelectedGateways(selectedGateways.filter((g) => g !== gatewayId));
    } else {
      setSelectedGateways([...selectedGateways, gatewayId]);
    }
  };

  const paymentOptions = [
    {
      id: 'jko_pay',
      name: lang === 'zh' ? '街口支付 (JKOPAY)' : 'JKOPAY',
      desc: lang === 'zh' ? '線下或聊天室轉帳確認' : 'Manual transfer confirmation',
      icon: '⚡',
    },
    {
      id: 'taiwan_pay',
      name: lang === 'zh' ? '台灣 Pay' : 'Taiwan Pay',
      desc: lang === 'zh' ? '學生金融卡即時轉帳' : 'Bank transfer',
      icon: '🏛️',
    },
    {
      id: 'line_pay',
      name: 'Line Pay',
      desc: lang === 'zh' ? '好友轉帳與現場掃碼' : 'Line Pay transfer / QR',
      icon: '💬',
    },
    {
      id: 'cash_meetup',
      name: lang === 'zh' ? '面交現金' : 'Cash on Meetup',
      desc: lang === 'zh' ? '校園碰面現場點清付款' : 'Cash exchange at campus meetup',
      icon: '💵',
    },
  ];

  return (
    <div className="min-h-screen ambient-mesh-bg text-slate-900 dark:text-slate-50 flex flex-col justify-between items-center p-4 sm:p-6 font-sans relative transition-colors overflow-hidden">
      {/* Floating Ambient Mesh Orbs */}
      <div className="mesh-orb mesh-orb-1" aria-hidden="true" />
      <div className="mesh-orb mesh-orb-2" aria-hidden="true" />
      <div className="mesh-orb mesh-orb-3" aria-hidden="true" />

      {/* Top Bar with fixed Bilingual Toggle */}
      <header className="relative z-10 w-full max-w-4xl flex items-center justify-between py-2">
        <div className="flex items-center">
          <NccuLoopLogo size="sm" layout="row" showWordmark />
        </div>

        <button
          onClick={onToggleLang}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-white/60 dark:border-white/15 bg-white/55 dark:bg-[#18191D]/75 backdrop-blur-xl hover:bg-white/80 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-200 text-xs font-semibold shadow-2xs transition-all cursor-pointer"
          title="切換語言 / Toggle Language"
        >
          <Globe className="w-3.5 h-3.5 text-slate-500 dark:text-neutral-400" />
          <span>{lang === 'zh' ? 'English' : '繁體中文'}</span>
        </button>
      </header>

      {/* Center Card Gate */}
      <main className="relative z-10 w-full max-w-md my-auto py-4">
        <div className={`p-6 sm:p-8 space-y-5 bg-white/84 dark:bg-[#16181D]/88 ${FROSTED_GLOW_CAPSULE_CARD}`}>
          {/* Localized Bottom Cyan Glow */}
          <div
            className="absolute -bottom-20 left-1/2 -translate-x-1/2 w-80 h-44 rounded-full pointer-events-none transition-all duration-700 blur-[65px] bg-sky-400/35 dark:bg-sky-500/25"
            aria-hidden="true"
          />

          <div className="relative z-10 text-center pt-1 pb-1">
            <div className="flex justify-center">
              <NccuLoopLogo size="lg" layout="column" showWordmark />
            </div>
          </div>

          {/* Stepper Indicator */}
          <div className="relative z-10 flex items-center justify-center gap-2 pt-1">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  step === s
                    ? 'w-8 bg-sky-500 dark:bg-sky-400 shadow-[0_0_10px_rgba(14,165,233,0.5)]'
                    : step > s
                      ? 'w-4 bg-slate-800 dark:bg-neutral-400'
                      : 'w-4 bg-slate-200 dark:bg-white/15'
                }`}
              />
            ))}
          </div>

          {/* STEP 1: Firebase Google Authentication (Strictly @g.nccu.edu.tw ONLY) */}
          {step === 1 && (
            <div className="relative z-10 space-y-5 pt-1 animate-in fade-in duration-150">
              <div className="space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  STEP 1 / 3
                </span>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                  {lang === 'zh' ? '政大專屬身分驗證' : 'NCCU Google Verification'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {lang === 'zh'
                    ? '請使用政大 Google 教育帳號 @g.nccu.edu.tw 登入，確保一人一號實名安全'
                    : 'Please sign in with your @g.nccu.edu.tw Google Education account to ensure one-account real-name safety.'}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/45 dark:bg-white/[0.06] border border-white/75 dark:border-white/12 shadow-2xs backdrop-blur-md flex items-center gap-2.5 text-[11px] text-slate-600 dark:text-neutral-300">
                <ShieldCheck className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />
                <span>
                  {lang === 'zh'
                    ? '僅開放 @g.nccu.edu.tw 網域登入，外部與其他網域信箱皆無法進入。'
                    : 'Restricted strictly to verified @g.nccu.edu.tw accounts.'}
                </span>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleNccuGoogleSignIn}
                  disabled={isSigningIn}
                  className={`w-full py-3.5 px-5 text-xs ${SHIMMER_CAPSULE_BUTTON} disabled:opacity-60 flex items-center justify-center gap-2.5`}
                >
                  {isSigningIn ? (
                    <Loader2 className="w-4 h-4 animate-spin text-slate-900 dark:text-sky-50" />
                  ) : (
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.03 21.17 7.19 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.03 14.03c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.17H1.02C.37 7.47 0 8.95 0 10.67c0 1.72.37 3.2 1.02 4.5l4.01-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.83 1.02 7.03l4.01 3.14c.98-2.95 3.73-5.14 6.97-5.14Z"
                      />
                    </svg>
                  )}
                  <span>
                    {isSigningIn
                      ? lang === 'zh'
                        ? '正在驗證 @g.nccu.edu.tw 帳號...'
                        : 'Verifying @g.nccu.edu.tw Account...'
                      : lang === 'zh'
                        ? '使用政大 Google 帳號登入 (Sign in with NCCU)'
                        : 'Sign in with NCCU Google Account'}
                  </span>
                </button>

                {authError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-center gap-2 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: Profile + Academic Background + Immutable Biological Sex */}
          {step === 2 && (
            <div className="space-y-4 pt-1 animate-in fade-in duration-150">
              <div className="space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  STEP 2 / 3
                </span>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                  {lang === 'zh' ? '建立個人與學籍檔案' : 'Create Profile & Academic Info'}
                </h2>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50/80 dark:bg-sky-500/20 border border-sky-200/70 dark:border-sky-400/30 text-[11px] font-mono font-semibold text-sky-700 dark:text-sky-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />
                  <span className="truncate">{verifiedEmail}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {lang === 'zh' ? '校園暱稱 (必填)' : 'Nickname (Required)'}
                  </label>
                  <input
                    type="text"
                    required
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder={lang === 'zh' ? '例：政大巧芸、山道騎手' : 'e.g. Audrey'}
                    className="w-full bg-white/50 dark:bg-white/[0.06] border border-white/70 dark:border-white/12 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-sky-400 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-200 mb-1">
                    {lang === 'zh' ? '真實姓名 (必填)' : 'Real Name (Required)'}
                  </label>
                  <input
                    type="text"
                    required
                    value={realName}
                    onChange={(e) => setRealName(e.target.value)}
                    placeholder={lang === 'zh' ? '例：陳巧芸' : 'e.g. Audrey Chen'}
                    className="w-full bg-white/50 dark:bg-white/[0.06] border border-white/70 dark:border-white/12 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-sky-400 transition-all"
                  />
                </div>
              </div>
              <p className="text-[10px] text-slate-400 dark:text-neutral-500 -mt-2">
                {lang === 'zh'
                  ? '平時大廳與個人主頁僅顯示「暱稱」；唯有雙方同意解除匿名或宿區實名任務時，才顯示「暱稱（本名）」。'
                  : 'Only your nickname is shown publicly unless both consent or for dorm real-ID tasks.'}
              </p>

              {/* Academic Background Section */}
              <div className="p-3.5 rounded-2xl bg-white/40 dark:bg-white/[0.04] border border-white/65 dark:border-white/10 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <GraduationCap className="w-4 h-4 text-sky-500 dark:text-sky-400" />
                  <span>{lang === 'zh' ? '學籍背景設定' : 'Academic Background'}</span>
                </div>

                {/* 1. Required Major + Grade (Clean pure text input) */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    {lang === 'zh' ? '主修系級 (必填)' : 'Major & Grade (Required)'}
                  </label>
                  <input
                    type="text"
                    required
                    value={majorGrade}
                    onChange={(e) => setMajorGrade(e.target.value)}
                    placeholder={
                      lang === 'zh'
                        ? '輸入系級，如：資管三、法律二'
                        : 'Enter major & grade, e.g. MIS Junior'
                    }
                      className="w-full bg-white/55 dark:bg-white/[0.06] border border-white/70 dark:border-white/12 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-sky-400"
                  />
                </div>

                {/* 2. Compact Collapsible Chips UI for Double Major, Minor & Programs */}
                <div className="space-y-2 pt-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        {
                          id: 'doubleMajor' as const,
                          zh: '+ 雙主修',
                          en: '+ Double Major',
                          count: doubleMajors.length,
                        },
                        {
                          id: 'minor' as const,
                          zh: '+ 輔系',
                          en: '+ Minor',
                          count: minors.length,
                        },
                        {
                          id: 'program' as const,
                          zh: '+ 學程',
                          en: '+ Program',
                          count: programs.length,
                        },
                      ] as const
                    ).map((btn) => {
                      const isActive = activeAcademicField === btn.id;
                      return (
                        <button
                          key={btn.id}
                          type="button"
                          onClick={() =>
                            setActiveAcademicField(isActive ? null : btn.id)
                          }
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                            isActive
                              ? MISTY_ICE_BLUE_GLOW
                              : 'bg-white/60 dark:bg-white/[0.06] text-slate-700 dark:text-neutral-200 border-white/70 dark:border-white/12 hover:bg-white/80 dark:hover:bg-white/[0.12]'
                          }`}
                        >
                          {lang === 'zh' ? btn.zh : btn.en}
                          {btn.count > 0 ? ` (${btn.count})` : ''}
                        </button>
                      );
                    })}
                  </div>

                  {activeAcademicField === 'doubleMajor' && (
                    <div className="flex gap-1.5 animate-in fade-in duration-150">
                      <input
                        type="text"
                        autoFocus
                        value={doubleMajorInput}
                        onChange={(e) => setDoubleMajorInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addChip(
                              doubleMajorInput,
                              doubleMajors,
                              setDoubleMajors,
                              setDoubleMajorInput,
                              10
                            );
                          }
                        }}
                        placeholder={
                          lang === 'zh'
                            ? '輸入雙主修系所（按 Enter 或 + 可連續新增）'
                            : 'Enter double major (Enter or + to add)'
                        }
                        className="flex-1 bg-white/75 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-sky-400"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          addChip(
                            doubleMajorInput,
                            doubleMajors,
                            setDoubleMajors,
                            setDoubleMajorInput,
                            10
                          )
                        }
                        disabled={!doubleMajorInput.trim()}
                        className="px-2.5 py-1.5 bg-sky-400/22 hover:bg-sky-400/32 border border-sky-300/55 dark:border-sky-300/35 disabled:opacity-40 text-sky-900 dark:text-sky-100 rounded-xl text-[11px] font-bold cursor-pointer flex items-center gap-0.5 shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {activeAcademicField === 'minor' && (
                    <div className="flex gap-1.5 animate-in fade-in duration-150">
                      <input
                        type="text"
                        autoFocus
                        value={minorInput}
                        onChange={(e) => setMinorInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addChip(minorInput, minors, setMinors, setMinorInput, 10);
                          }
                        }}
                        placeholder={
                          lang === 'zh'
                            ? '輸入輔系名稱（按 Enter 或 + 可連續新增）'
                            : 'Enter minor (Enter or + to add)'
                        }
                        className="flex-1 bg-white/75 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-sky-400"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          addChip(minorInput, minors, setMinors, setMinorInput, 10)
                        }
                        disabled={!minorInput.trim()}
                        className="px-2.5 py-1.5 bg-sky-400/22 hover:bg-sky-400/32 border border-sky-300/55 dark:border-sky-300/35 disabled:opacity-40 text-sky-900 dark:text-sky-100 rounded-xl text-[11px] font-bold cursor-pointer flex items-center gap-0.5 shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {activeAcademicField === 'program' && (
                    <div className="space-y-1.5 animate-in fade-in duration-150">
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          value={programInput}
                          onChange={(e) => setProgramInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addChip(
                                programInput,
                                programs,
                                setPrograms,
                                setProgramInput,
                                15
                              );
                            }
                          }}
                          placeholder={
                            lang === 'zh'
                              ? '輸入學分學程 / 微學程（按 Enter 或 + 可連續新增）'
                              : 'Enter program (Enter or + to add)'
                          }
                          className="flex-1 bg-white/75 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-sky-400"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            addChip(
                              programInput,
                              programs,
                              setPrograms,
                              setProgramInput,
                              15
                            )
                          }
                          disabled={!programInput.trim()}
                          className="px-2.5 py-1.5 bg-sky-400/22 hover:bg-sky-400/32 border border-sky-300/55 dark:border-sky-300/35 disabled:opacity-40 text-sky-900 dark:text-sky-100 rounded-xl text-[11px] font-bold cursor-pointer flex items-center gap-0.5 shrink-0"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {PROGRAM_SUGGESTIONS.filter((s) => !programs.includes(s)).map(
                          (sug) => (
                            <button
                              key={sug}
                              type="button"
                              onClick={() => setPrograms([...programs, sug])}
                              className="px-2 py-0.5 rounded-lg bg-white/75 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white text-[10px] cursor-pointer"
                            >
                              + {sug}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  )}

                  {(doubleMajors.length > 0 || minors.length > 0 || programs.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {doubleMajors.map((item) => (
                        <span
                          key={`dm-${item}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/75 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 text-slate-800 dark:text-neutral-200 text-[11px] font-medium"
                        >
                          <span className="text-[10px] text-slate-500 dark:text-neutral-400 font-semibold">
                            {lang === 'zh' ? '[雙主修]' : '[2nd]'}
                          </span>
                          <span>{item}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDoubleMajors(doubleMajors.filter((x) => x !== item))
                            }
                            className="text-slate-400 hover:text-slate-800 dark:hover:text-neutral-100 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                      {minors.map((item) => (
                        <span
                          key={`mn-${item}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/75 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 text-slate-800 dark:text-neutral-200 text-[11px] font-medium"
                        >
                          <span className="text-[10px] text-slate-500 dark:text-neutral-400 font-semibold">
                            {lang === 'zh' ? '[輔系]' : '[Minor]'}
                          </span>
                          <span>{item}</span>
                          <button
                            type="button"
                            onClick={() => setMinors(minors.filter((x) => x !== item))}
                            className="text-slate-400 hover:text-slate-800 dark:hover:text-neutral-100 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                      {programs.map((item) => (
                        <span
                          key={`pg-${item}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-50/80 dark:bg-sky-500/20 border border-sky-200/70 dark:border-sky-400/30 text-sky-900 dark:text-sky-200 text-[11px] font-medium"
                        >
                          <span className="text-[10px] text-sky-600 dark:text-sky-300 font-semibold">
                            {lang === 'zh' ? '[學程]' : '[Prog]'}
                          </span>
                          <span>{item}</span>
                          <button
                            type="button"
                            onClick={() => setPrograms(programs.filter((x) => x !== item))}
                            className="text-sky-600 dark:text-sky-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Required Biological Sex (Neutral styling) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <span>
                      {lang === 'zh' ? '生理性別 (必填 · 鎖定)' : 'Biological Sex (Required · Locked)'}
                    </span>
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'female', zh: '生理女', en: 'Biological Female' },
                    { id: 'male', zh: '生理男', en: 'Biological Male' },
                  ].map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setBiologicalSex(g.id as BiologicalSex)}
                      className={`py-2.5 px-3 rounded-xl border text-xs text-center cursor-pointer transition-all ${
                        biologicalSex === g.id
                          ? `${MISTY_ICE_BLUE_GLOW} font-bold`
                          : 'bg-white/45 dark:bg-white/[0.05] text-slate-600 dark:text-neutral-300 border-white/70 dark:border-white/12 hover:bg-white/70 dark:hover:bg-white/[0.1]'
                      }`}
                    >
                      {lang === 'zh' ? g.zh : g.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Campus Zone Capsules */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-200">
                  {lang === 'zh' ? '常駐校區 (選填)' : 'Frequent Campus Area'}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'downhill', zh: '山下校區', en: 'Downhill' },
                    { id: 'uphill', zh: '山上校區', en: 'Uphill' },
                    { id: 'dorms', zh: '宿舍區', en: 'Dorms' },
                  ].map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setSelectedZone(z.id as CampusZone)}
                      className={`py-2 px-2 rounded-xl border text-xs text-center cursor-pointer transition-all ${
                        selectedZone === z.id
                          ? `${MISTY_ICE_BLUE_GLOW} font-bold`
                          : 'bg-white/45 dark:bg-white/[0.05] text-slate-600 dark:text-neutral-300 border-white/70 dark:border-white/12 hover:bg-white/70 dark:hover:bg-white/[0.1]'
                      }`}
                    >
                      {lang === 'zh' ? z.zh : z.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 border border-black/10 dark:border-white/12 rounded-full text-slate-600 dark:text-neutral-300 hover:bg-white/60 dark:hover:bg-white/10 text-xs font-semibold cursor-pointer transition-colors backdrop-blur-md"
                >
                  <ArrowLeft className="w-3.5 h-3.5 inline mr-1" />
                  {lang === 'zh' ? '上一步' : 'Back'}
                </button>
                <button
                  type="button"
                  disabled={!nickname.trim() || !realName.trim() || !majorGrade.trim() || !biologicalSex}
                  onClick={handleVerifyStep2}
                  className={`flex-1 py-3 px-4 rounded-full text-xs font-bold ${HIGH_CONTRAST_BUTTON} disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer`}
                >
                  <span>{lang === 'zh' ? '前往步驟 3 (付款偏好)' : 'Next Step (Payment)'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Preferred Payment Setup (Optional) */}
          {step === 3 && (
            <div className="space-y-4 pt-1 animate-in fade-in duration-150">
              <div className="space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  STEP 3 / 3
                </span>
                <h2 className="text-base font-bold text-slate-900 dark:text-neutral-50">
                  {lang === 'zh' ? '偏好的支付與收款方式' : 'Preferred Payment Methods'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-relaxed">
                  {lang === 'zh'
                    ? '本平台採「線下現金 / 事前轉帳雙向確認制」，不會自動扣款。勾選常用工具供發單快速預填：'
                    : 'Uses offline/manual payment confirmation (no auto-charge). Select preferred methods:'}
                </p>
              </div>

              <div className="space-y-2">
                {paymentOptions.map((opt) => {
                  const isChecked = selectedGateways.includes(opt.id);
                  return (
                    <div
                      key={opt.id}
                      onClick={() => toggleGateway(opt.id)}
                      className={`p-3 rounded-2xl border flex items-center justify-between cursor-pointer transition-all ${
                        isChecked
                          ? MISTY_ICE_BLUE_GLOW
                          : 'bg-white/45 dark:bg-white/[0.05] border-white/70 dark:border-white/10 text-slate-700 dark:text-neutral-200 hover:bg-white/70 dark:hover:bg-white/[0.1]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-base">{opt.icon}</span>
                        <div>
                          <div className="font-bold text-xs text-slate-900 dark:text-neutral-50">{opt.name}</div>
                          <div className="text-[10px] text-slate-500 dark:text-neutral-400">{opt.desc}</div>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        className="accent-sky-500 dark:accent-sky-400 w-4 h-4 cursor-pointer"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleFinish(true)}
                  className={`w-full py-3.5 px-5 rounded-full text-xs font-bold ${HIGH_CONTRAST_BUTTON} flex items-center justify-center gap-1.5 cursor-pointer`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{lang === 'zh' ? '儲存偏好，進入大廳' : 'Save & Enter NCCU Loop'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleFinish(false)}
                  className="w-full py-2.5 bg-white/45 dark:bg-white/[0.05] border border-white/70 dark:border-white/10 hover:bg-white/70 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-300 rounded-full text-xs font-medium transition-colors cursor-pointer text-center backdrop-blur-md"
                >
                  {lang === 'zh' ? '稍後再說，直接進入大廳' : 'Skip for now, enter lobby directly'}
                </button>
              </div>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-[11px] text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  ← {lang === 'zh' ? '返回修改基本資料' : 'Back to Profile'}
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="w-full max-w-4xl flex items-center justify-between py-2 text-[11px] text-slate-400 dark:text-slate-500">
        <span>© 2026 {APP_CONFIG.appNameEn} · National Chengchi University</span>
        <div className="flex items-center gap-3">
          <span>{lang === 'zh' ? '政大 @g.nccu.edu.tw 實名驗證' : 'Verified @g.nccu.edu.tw Account'}</span>
          {isDemoEnabled && onQuickDemoLogin && (
            <button
              type="button"
              onClick={onQuickDemoLogin}
              className="text-[11px] text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 underline underline-offset-2 cursor-pointer"
            >
              {lang === 'zh' ? 'Demo 快速登入' : 'Quick Demo Login'}
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};
