import React, { useState } from 'react';
import {
  ArrowRight,
  KeyRound,
  Loader2,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import type { User } from '../types';
import { useDeviceLayout } from '../contexts/DeviceLayoutContext';
import {
  isValidThreeCharPin,
  type QuickLockSession,
  saveQuickPinOnServer,
  unlockQuickPinSession,
} from '../utils/quickPin';
import { Avatar, UserBadges } from './Avatar';
import { DeviceModeCycleButton } from './DeviceModeSwitcher';
import { ThreeCharPinInput } from './ThreeCharPinInput';

interface QuickPinSetupScreenProps {
  user: User;
  isResetAfterForgot?: boolean;
  darkMode: boolean;
  onToggleDark: () => void;
  onCompleted: (updatedUser: User) => void;
  onSkip?: () => void;
}

export const QuickPinSetupScreen: React.FC<QuickPinSetupScreenProps> = ({
  user,
  isResetAfterForgot = false,
  darkMode,
  onToggleDark,
  onCompleted,
  onSkip,
}) => {
  const { resolvedMode } = useDeviceLayout();
  const isPhone = resolvedMode === 'phone';
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isValidThreeCharPin(pin)) {
      setError('يجب أن يتكوّن الرمز السريع من 3 أحرف بالضبط (أحرف أو أرقام بدون مسافات).');
      return;
    }
    if (pin.trim() !== confirmPin.trim()) {
      setError('الرمزان غير متطابقين، يرجى التأكد من كتابتهما بشكل مطابق.');
      return;
    }

    setSaving(true);
    try {
      const res = await saveQuickPinOnServer({ pin: pin.trim() });
      onCompleted(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الرمز السريع.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={`min-h-[100dvh] bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 flex flex-col ${
        isPhone ? 'max-w-[440px] mx-auto w-full sm:border-x sm:border-slate-200 dark:sm:border-zinc-800 sm:shadow-xl' : ''
      }`}
    >
      <header className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <img
            src="/pwa-512x512.png"
            alt="شعار inwhatgrap"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-xl object-cover shadow-sm"
          />
          <span className="text-lg font-bold tracking-tight font-['Plus_Jakarta_Sans']">
            inwhatgrap
          </span>
        </div>
        <div className="flex items-center gap-2">
          <DeviceModeCycleButton compact={isPhone} />
          <button
            type="button"
            onClick={onToggleDark}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-center text-slate-600 dark:text-zinc-300"
            aria-label="تبديل المظهر"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 sm:p-7 shadow-sm space-y-5">
          <div className="flex flex-col items-center text-center space-y-2.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="text-lg sm:text-xl font-bold">
              {isResetAfterForgot
                ? 'تعيين رمز سريع جديد (3 أحرف)'
                : 'أنشئ كلمة مرور سريعة (3 أحرف)'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed max-w-sm">
              لأجل دخول أسرع في المرات القادمة، اختر رمزاً مكوّناً من 3 أحرف لفتح جلستك المحفوظة مباشرة دون إعادة كتابة البريد الإلكتروني وكلمة المرور.
            </p>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700">
            <Avatar src={user.avatarUrl} name={user.fullName} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <p className="text-xs font-bold truncate">{user.fullName}</p>
                <UserBadges
                  isVerified={user.isVerified}
                  isAdmin={user.role === 'admin'}
                  isAssistantAdmin={user.role === 'assistant_admin'}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate" dir="ltr">
                @{user.username}
              </p>
            </div>
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <ThreeCharPinInput
              label="الرمز السريع (3 أحرف أو أرقام)"
              value={pin}
              onChange={setPin}
              disabled={saving}
              autoFocus
            />

            <ThreeCharPinInput
              label="تأكيد الرمز السريع"
              value={confirmPin}
              onChange={setConfirmPin}
              disabled={saving}
            />

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={saving || [...pin.trim()].length !== 3 || [...confirmPin.trim()].length !== 3}
              className="w-full min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 transition"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              <span>{saving ? 'جاري الحفظ...' : 'حفظ الرمز والدخول للتطبيق'}</span>
            </button>
          </form>

          {onSkip && (
            <div className="text-center pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={onSkip}
                className="text-xs font-semibold text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 underline underline-offset-4"
              >
                تخطي الآن (يمكنك إعداده لاحقاً من الإعدادات)
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

interface QuickPinUnlockScreenProps {
  session: QuickLockSession;
  darkMode: boolean;
  onToggleDark: () => void;
  onUnlocked: (token: string, user: User) => Promise<void> | void;
  onForgotPin: () => void;
}

export const QuickPinUnlockScreen: React.FC<QuickPinUnlockScreenProps> = ({
  session,
  darkMode,
  onToggleDark,
  onUnlocked,
  onForgotPin,
}) => {
  const { resolvedMode } = useDeviceLayout();
  const isPhone = resolvedMode === 'phone';
  const [pin, setPin] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const attemptUnlock = async (candidatePin: string) => {
    if (unlocking) return;
    if (!isValidThreeCharPin(candidatePin)) {
      setError('يرجى إدخال الرمز السريع المكوّن من 3 أحرف.');
      return;
    }

    setError(null);
    setUnlocking(true);
    try {
      const res = await unlockQuickPinSession(session.lockToken, candidatePin.trim());
      await onUnlocked(res.token, res.user);
    } catch (err) {
      const e = err as Error & { requiresPasswordLogin?: boolean };
      setError(e.message || 'الرمز السريع غير صحيح.');
      setPin('');
      if (e.requiresPasswordLogin) {
        window.setTimeout(() => {
          onForgotPin();
        }, 1600);
      }
    } finally {
      setUnlocking(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    attemptUnlock(pin);
  };

  return (
    <div
      className={`min-h-[100dvh] bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 flex flex-col ${
        isPhone ? 'max-w-[440px] mx-auto w-full sm:border-x sm:border-slate-200 dark:sm:border-zinc-800 sm:shadow-xl' : ''
      }`}
    >
      <header className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <img
            src="/pwa-512x512.png"
            alt="شعار inwhatgrap"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-xl object-cover shadow-sm"
          />
          <span className="text-lg font-bold tracking-tight font-['Plus_Jakarta_Sans']">
            inwhatgrap
          </span>
        </div>
        <div className="flex items-center gap-2">
          <DeviceModeCycleButton compact={isPhone} />
          <button
            type="button"
            onClick={onToggleDark}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-center text-slate-600 dark:text-zinc-300"
            aria-label="تبديل المظهر"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 sm:p-7 shadow-sm space-y-5">
          <div className="flex flex-col items-center text-center space-y-2.5">
            <Avatar src={session.avatarUrl} name={session.fullName} size="lg" />
            <div>
              <div className="flex items-center justify-center gap-1.5">
                <h1 className="text-lg font-bold">{session.fullName}</h1>
                <UserBadges
                  isVerified={session.isVerified}
                  isAdmin={session.role === 'admin'}
                  isAssistantAdmin={session.role === 'assistant_admin'}
                />
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400" dir="ltr">
                @{session.username}
              </p>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
              جلستك محفوظة بأمان؛ أدخل الرمز السريع المكوّن من 3 أحرف للدخول فوراً.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <ThreeCharPinInput
              value={pin}
              onChange={(val) => {
                setError(null);
                setPin(val);
              }}
              onComplete={(completed) => {
                attemptUnlock(completed);
              }}
              disabled={unlocking}
              autoFocus
            />

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-300 text-center">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={unlocking || [...pin.trim()].length !== 3}
              className="w-full min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 transition"
            >
              {unlocking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4" />
              )}
              <span>{unlocking ? 'جاري التحقق والدخول...' : 'فتح التطبيق'}</span>
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 text-center">
            <button
              type="button"
              disabled={unlocking}
              onClick={onForgotPin}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline py-1"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>نسيت الرمز؟ تسجيل الدخول بالبريد الإلكتروني وكلمة المرور</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
