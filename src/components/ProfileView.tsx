import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  Bookmark,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  Film,
  Fingerprint,
  Flag,
  Flame,
  Gamepad2,
  Grid,
  KeyRound,
  Loader2,
  Lock,
  Maximize2,
  MessageSquare,
  Minimize2,
  MoreVertical,
  Phone,
  Play,
  RotateCcw,
  Shield,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Upload,
  Users,
  Video,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { BiometricCredentialSummary, FriendStreak, GameScoreEntry, PostItem, User } from '../types';
import { apiRequest, isAdminOrAssistant, isPrimaryAdmin, uploadMediaFile } from '../utils/api';
import {
  isBiometricSupported,
  registerBiometricPasskey,
  removeBiometricAccount,
} from '../utils/biometric';
import {
  disableQuickPinOnServer,
  isValidThreeCharPin,
  saveQuickPinOnServer,
} from '../utils/quickPin';
import { Avatar, UserBadges } from './Avatar';
import { ImageLightboxModal } from './ImageLightboxModal';
import type { ReportTarget } from './ReportBlockModal';
import { ThreeCharPinInput } from './ThreeCharPinInput';

interface ProfileViewProps {
  me: User;
  profileUser: User;
  posts: PostItem[];
  streaks?: FriendStreak[];
  gameScore?: GameScoreEntry;
  onlineUserIds: string[];
  onUpdatedMe: (user: User) => void;
  onToggleFollow: (userId: string) => void;
  onStartDirectChat: (userId: string) => void;
  onStartDirectCall: (userId: string, callType: 'audio' | 'video') => void;
  onDeletePost: (postId: string) => void;
  onAdminUpdateUser: (userId: string, patch: Partial<User>) => Promise<void>;
  onAdminDeleteUser: (userId: string) => Promise<void>;
  onReportUser?: (target: ReportTarget) => void;
  onOpenAccountSwitcher?: () => void;
  savedAccountsCount?: number;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  me,
  profileUser,
  posts,
  streaks = [],
  gameScore,
  onlineUserIds,
  onUpdatedMe,
  onToggleFollow,
  onStartDirectChat,
  onStartDirectCall,
  onDeletePost,
  onAdminUpdateUser,
  onAdminDeleteUser,
  onReportUser,
  onOpenAccountSwitcher,
  savedAccountsCount = 1,
}) => {
  const [tab, setTab] = useState<'posts' | 'reels' | 'saved'>('posts');
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(profileUser.fullName);
  const [bio, setBio] = useState(profileUser.bio);
  const [avatarUrl, setAvatarUrl] = useState(profileUser.avatarUrl);
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [zoomImage, setZoomImage] = useState<{ src: string; caption?: string; item?: PostItem } | null>(null);
  const [previewItem, setPreviewItem] = useState<PostItem | null>(null);
  const [previewScale, setPreviewScale] = useState(1);
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  const [previewMenuOpen, setPreviewMenuOpen] = useState(false);
  const [openGridMenuId, setOpenGridMenuId] = useState<string | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<PostItem | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const [biometricCreds, setBiometricCreds] = useState<BiometricCredentialSummary[]>([]);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [biometricMsg, setBiometricMsg] = useState<string | null>(null);
  const [biometricErr, setBiometricErr] = useState<string | null>(null);
  const biometricSupported = isBiometricSupported();

  // Quick 3-character PIN settings state
  const [showQuickPinForm, setShowQuickPinForm] = useState(false);
  const [quickPinVerifyMode, setQuickPinVerifyMode] = useState<'currentPin' | 'password'>('currentPin');
  const [currentQuickPin, setCurrentQuickPin] = useState('');
  const [verifyAccountPwd, setVerifyAccountPwd] = useState('');
  const [newQuickPin, setNewQuickPin] = useState('');
  const [confirmNewQuickPin, setConfirmNewQuickPin] = useState('');
  const [quickPinBusy, setQuickPinBusy] = useState(false);
  const [quickPinMsg, setQuickPinMsg] = useState<string | null>(null);
  const [quickPinErr, setQuickPinErr] = useState<string | null>(null);

  const isMe = me.id === profileUser.id;

  useEffect(() => {
    setPreviewScale(1);
    setPreviewMenuOpen(false);
  }, [previewItem?.id]);

  useEffect(() => {
    if (!previewItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else {
          setPreviewItem(null);
        }
      }
    };
    const onFsChange = () => {
      setPreviewFullscreen(Boolean(document.fullscreenElement));
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [previewItem]);

  useEffect(() => {
    if (!isMe) return;
    apiRequest<{ credentials: BiometricCredentialSummary[] }>('/api/auth/biometric/credentials')
      .then((res) => {
        setBiometricCreds(Array.isArray(res.credentials) ? res.credentials : []);
      })
      .catch(() => {});
  }, [isMe, profileUser.id]);

  const handleEnableBiometricHere = async () => {
    setBiometricErr(null);
    setBiometricMsg(null);
    setBiometricBusy(true);
    try {
      await registerBiometricPasskey(me);
      const refreshed = await apiRequest<{ credentials: BiometricCredentialSummary[] }>(
        '/api/auth/biometric/credentials'
      );
      setBiometricCreds(Array.isArray(refreshed.credentials) ? refreshed.credentials : []);
      setBiometricMsg('تم تفعيل الدخول بالبصمة بنجاح! في المرة القادمة ادخل بلمسة واحدة دون كلمة مرور.');
    } catch (err) {
      setBiometricErr(err instanceof Error ? err.message : 'تعذر تفعيل البصمة.');
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleRemoveBiometricCred = async (credId: string) => {
    setBiometricErr(null);
    setBiometricMsg(null);
    setBiometricBusy(true);
    try {
      await apiRequest(`/api/auth/biometric/${credId}`, { method: 'DELETE' });
      removeBiometricAccount(me.id, credId);
      setBiometricCreds((prev) => prev.filter((c) => c.id !== credId));
      setBiometricMsg('تمت إزالة بصمة الجهاز بنجاح.');
    } catch (err) {
      setBiometricErr(err instanceof Error ? err.message : 'تعذر إزالة البصمة.');
    } finally {
      setBiometricBusy(false);
    }
  };

  const resetQuickPinInputs = () => {
    setCurrentQuickPin('');
    setVerifyAccountPwd('');
    setNewQuickPin('');
    setConfirmNewQuickPin('');
  };

  const handleSaveQuickPinSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickPinErr(null);
    setQuickPinMsg(null);

    if (!isValidThreeCharPin(newQuickPin)) {
      setQuickPinErr('يجب أن يتكوّن الرمز السريع من 3 أحرف بالضبط (بدون مسافات).');
      return;
    }
    if (newQuickPin.trim() !== confirmNewQuickPin.trim()) {
      setQuickPinErr('الرمزان الجديدان غير متطابقين.');
      return;
    }

    if (me.hasQuickPin) {
      if (quickPinVerifyMode === 'currentPin' && !isValidThreeCharPin(currentQuickPin)) {
        setQuickPinErr('يرجى إدخال الرمز السريع الحالي المكوّن من 3 أحرف.');
        return;
      }
      if (quickPinVerifyMode === 'password' && verifyAccountPwd.length < 4) {
        setQuickPinErr('يرجى إدخال كلمة مرور الحساب للتحقق.');
        return;
      }
    }

    setQuickPinBusy(true);
    try {
      const res = await saveQuickPinOnServer({
        pin: newQuickPin.trim(),
        currentPin:
          me.hasQuickPin && quickPinVerifyMode === 'currentPin'
            ? currentQuickPin.trim()
            : undefined,
        password:
          me.hasQuickPin && quickPinVerifyMode === 'password'
            ? verifyAccountPwd
            : undefined,
      });
      onUpdatedMe(res.user);
      setShowQuickPinForm(false);
      resetQuickPinInputs();
      setQuickPinMsg(
        me.hasQuickPin
          ? 'تم تغيير الرمز السريع المكوّن من 3 أحرف بنجاح.'
          : 'تم حفظ الرمز السريع المكوّن من 3 أحرف بنجاح؛ سيُطلب عند فتح التطبيق مرة أخرى.'
      );
    } catch (err) {
      setQuickPinErr(err instanceof Error ? err.message : 'تعذر حفظ الرمز السريع.');
    } finally {
      setQuickPinBusy(false);
    }
  };

  const handleDisableQuickPin = async () => {
    setQuickPinErr(null);
    setQuickPinMsg(null);
    if (quickPinVerifyMode === 'currentPin' && !isValidThreeCharPin(currentQuickPin)) {
      setQuickPinErr('لإيقاف الرمز السريع، أدخل الرمز الحالي أو اختر التحقق بكلمة المرور.');
      return;
    }
    if (quickPinVerifyMode === 'password' && verifyAccountPwd.length < 4) {
      setQuickPinErr('يرجى إدخال كلمة مرور الحساب لإيقاف الرمز السريع.');
      return;
    }
    setQuickPinBusy(true);
    try {
      const updated = await disableQuickPinOnServer({
        currentPin:
          quickPinVerifyMode === 'currentPin' ? currentQuickPin.trim() : undefined,
        password: quickPinVerifyMode === 'password' ? verifyAccountPwd : undefined,
      });
      onUpdatedMe(updated);
      setShowQuickPinForm(false);
      resetQuickPinInputs();
      setQuickPinMsg('تم إيقاف القفل بالرمز السريع، وسيتم الدخول بالطريقة المعتادة.');
    } catch (err) {
      setQuickPinErr(err instanceof Error ? err.message : 'تعذر إيقاف الرمز السريع.');
    } finally {
      setQuickPinBusy(false);
    }
  };

  const handleDownloadMyBackup = async () => {
    setBackingUp(true);
    setBackupMsg(null);
    try {
      const snapshot = await apiRequest<Record<string, unknown>>('/api/users/me/backup');
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `inwhatgrap-account-${profileUser.username}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setBackupMsg('تم حفظ نسخة من حسابك في التنزيلات؛ يمكنك استخدامها لاستعادة الحساب من شاشة الدخول في أي وقت.');
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : 'تعذر حفظ نسخة الحساب.');
    } finally {
      setBackingUp(false);
    }
  };
  const isFollowing = me.following.includes(profileUser.id);
  const userPosts = posts.filter((p) => p.authorId === profileUser.id && p.kind === 'post');
  const userReels = posts.filter((p) => p.authorId === profileUser.id && p.kind === 'reel');
  const savedItems = isMe ? posts.filter((p) => me.savedPosts.includes(p.id)) : [];

  const activeList = tab === 'posts' ? userPosts : tab === 'reels' ? userReels : savedItems;

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await uploadMediaFile(file);
    if (res.mediaType === 'image') {
      setAvatarUrl(res.url);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ user: User }>('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, bio, avatarUrl }),
      });
      onUpdatedMe(res.user);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      {/* Profile Card */}
      <section className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <Avatar
            src={profileUser.avatarUrl}
            name={profileUser.fullName}
            size="xl"
            isOnline={onlineUserIds.includes(profileUser.id)}
            onClick={
              profileUser.avatarUrl
                ? () => setZoomImage({ src: profileUser.avatarUrl, caption: profileUser.fullName })
                : undefined
            }
          />

          <div className="flex-1 text-center sm:text-right space-y-4 w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center justify-center sm:justify-start gap-2">
                  <h1 className="text-xl font-bold">{profileUser.fullName}</h1>
                  <UserBadges
                    isVerified={profileUser.isVerified}
                    isAdmin={profileUser.role === 'admin'}
                    isAssistantAdmin={profileUser.role === 'assistant_admin'}
                  />
                </div>
                <p className="text-sm text-slate-500 dark:text-zinc-400" dir="ltr">
                  @{profileUser.username}
                </p>
                {profileUser.role === 'admin' && (
                  <p className="mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    المدير العام · الحساب الرسمي
                  </p>
                )}
                {profileUser.role === 'assistant_admin' && (
                  <p className="mt-1 inline-flex items-center justify-center sm:justify-start gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>مساعد المدير (احتياطي)</span>
                  </p>
                )}
                {profileUser.createdAt && (
                  <p className="mt-1 inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                    <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      انضم في{' '}
                      {new Date(profileUser.createdAt).toLocaleDateString('ar-OM', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span dir="ltr" className="tabular-nums">
                      {new Date(profileUser.createdAt).toISOString().slice(0, 10).replace(/-/g, '/')}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
                {isMe ? (
                  <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setFullName(profileUser.fullName);
                        setBio(profileUser.bio);
                        setAvatarUrl(profileUser.avatarUrl);
                        setEditing(true);
                      }}
                      className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-zinc-800"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>تعديل الملف</span>
                    </button>
                    {onOpenAccountSwitcher && (
                      <button
                        type="button"
                        onClick={onOpenAccountSwitcher}
                        className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-zinc-800"
                      >
                        <Users className="w-3.5 h-3.5 text-emerald-600" />
                        <span>تبديل / إضافة حساب</span>
                        {savedAccountsCount > 1 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold tabular-nums">
                            {savedAccountsCount}
                          </span>
                        )}
                      </button>
                    )}
                    {me.role !== 'admin' && (
                      <button
                        type="button"
                        disabled={backingUp}
                        onClick={handleDownloadMyBackup}
                        className="px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold flex items-center gap-1.5 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition disabled:opacity-60"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{backingUp ? 'جاري التجهيز...' : 'حفظ نسخة من حسابي'}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onToggleFollow(profileUser.id)}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                        isFollowing
                          ? 'bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200'
                          : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      {isFollowing ? 'إلغاء المتابعة' : 'متابعة'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartDirectChat(profileUser.id)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-zinc-800"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                      <span>مراسلة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartDirectCall(profileUser.id, 'audio')}
                      className="p-2 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600"
                      title="اتصال صوتي مجاني"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartDirectCall(profileUser.id, 'video')}
                      className="p-2 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600"
                      title="مكالمة فيديو مجانية"
                    >
                      <Video className="w-4 h-4" />
                    </button>
                    {profileUser.role !== 'admin' && onReportUser && (
                      <button
                        type="button"
                        onClick={() =>
                          onReportUser({
                            user: profileUser,
                            initialKind: 'report',
                            contextType: 'user',
                            contextId: profileUser.id,
                          })
                        }
                        className="px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold flex items-center gap-1.5 transition"
                        title="إبلاغ أو حظر هذا الحساب (يُرسل السبب للمدير)"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>إبلاغ / حظر</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {!isMe && me.blockedUsers?.includes(profileUser.id) && (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                <Ban className="w-3.5 h-3.5" />
                <span>تم إرسال طلب حظر هذا الحساب مع السبب إلى مدير التطبيق للمراجعة</span>
              </p>
            )}

            {profileUser.bio && (
              <p className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed max-w-xl">
                {profileUser.bio}
              </p>
            )}

            {backupMsg && isMe && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
                {backupMsg}
              </div>
            )}

            {/* Stats Row */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-6 sm:gap-8 pt-1">
              <div>
                <span className="text-base font-bold tabular-nums">
                  {userPosts.length + userReels.length}
                </span>
                <span className="text-xs text-slate-500 dark:text-zinc-400 mr-1.5">منشورات</span>
              </div>
              <div>
                <span className="text-base font-bold tabular-nums">
                  {profileUser.followers.length}
                </span>
                <span className="text-xs text-slate-500 dark:text-zinc-400 mr-1.5">متابعون</span>
              </div>
              <div>
                <span className="text-base font-bold tabular-nums">
                  {profileUser.following.length}
                </span>
                <span className="text-xs text-slate-500 dark:text-zinc-400 mr-1.5">يتابع</span>
              </div>
              <div className="flex items-center gap-1">
                <Flame className="w-4 h-4 text-amber-500 fill-amber-500" />
                <span className="text-base font-bold tabular-nums text-amber-600 dark:text-amber-400">
                  {profileUser.snapCount ?? 0}
                </span>
                <span className="text-xs text-slate-500 dark:text-zinc-400 mr-1">نقاط سناب</span>
              </div>
              {gameScore && gameScore.totalPoints > 0 && (
                <div className="flex items-center gap-1">
                  <Gamepad2 className="w-4 h-4 text-emerald-500" />
                  <span className="text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {gameScore.totalPoints}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-zinc-400 mr-1">
                    نقاط ألعاب ({gameScore.totalWins} فوز)
                  </span>
                </div>
              )}
              {(() => {
                const pairStreak =
                  !isMe
                    ? streaks.find(
                        (s) => s.userIds.includes(me.id) && s.userIds.includes(profileUser.id) && s.count > 0
                      )
                    : null;
                const activeTotal = streaks
                  .filter((s) => s.userIds.includes(profileUser.id) && s.count > 0)
                  .reduce((sum, s) => sum + s.count, 0);
                if (!pairStreak && activeTotal <= 0) return null;
                return (
                  <div>
                    <span className="text-base font-bold tabular-nums text-amber-600 dark:text-amber-400">
                      {pairStreak ? pairStreak.count : activeTotal}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-zinc-400 mr-1.5">
                      {pairStreak ? 'ستريك بينكما' : 'مجموع الستريك'}
                    </span>
                  </div>
                );
              })()}
            </div>

            {/* Admin Dominion Bar when Primary Admin or Assistant views a target they can moderate */}
            {isAdminOrAssistant(me) &&
              !isMe &&
              profileUser.role !== 'admin' &&
              (isPrimaryAdmin(me) || profileUser.role === 'user') && (
                <div className="pt-4 mt-4 border-t border-slate-200 dark:border-zinc-800 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1 ml-2">
                    <Shield className="w-3.5 h-3.5" />
                    <span>إدارة الحساب:</span>
                  </span>
                  {isPrimaryAdmin(me) && (
                    <button
                      type="button"
                      disabled={profileUser.isSuspended}
                      onClick={() =>
                        onAdminUpdateUser(profileUser.id, {
                          role: profileUser.role === 'assistant_admin' ? 'user' : 'assistant_admin',
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1 disabled:opacity-50 ${
                        profileUser.role === 'assistant_admin'
                          ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                          : 'border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40'
                      }`}
                    >
                      {profileUser.role === 'assistant_admin' ? (
                        <>
                          <ShieldOff className="w-3.5 h-3.5" />
                          <span>إزالة صلاحية المساعد</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>تعيين كمساعد مدير</span>
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onAdminUpdateUser(profileUser.id, { isVerified: !profileUser.isVerified })
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{profileUser.isVerified ? 'إلغاء التوثيق' : 'توثيق الحساب'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onAdminUpdateUser(profileUser.id, { isSuspended: !profileUser.isSuspended })
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center gap-1"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{profileUser.isSuspended ? 'فك التجميد' : 'تجميد الحساب'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdminDeleteUser(profileUser.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف الحساب نهائياً</span>
                  </button>
                </div>
              )}
          </div>
        </div>
      </section>

      {/* Quick 3-Character PIN Settings Card (Own Profile) */}
      {isMe && (
        <section
          id="quick-pin-settings"
          className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold">كلمة المرور السريعة (3 أحرف)</h2>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                      me.hasQuickPin
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    {me.hasQuickPin ? 'مفعّلة' : 'غير مفعّلة'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  تُفتح بها جلستك المحفوظة عند إعادة فتح التطبيق بدلاً من إعادة إدخال البريد وكلمة المرور.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setQuickPinErr(null);
                setQuickPinMsg(null);
                setShowQuickPinForm((v) => !v);
              }}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>
                {showQuickPinForm
                  ? 'إغلاق'
                  : me.hasQuickPin
                    ? 'تغيير الرمز السريع'
                    : 'تعيين رمز سريع'}
              </span>
            </button>
          </div>

          {quickPinMsg && (
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">
              {quickPinMsg}
            </div>
          )}
          {quickPinErr && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {quickPinErr}
            </div>
          )}

          {showQuickPinForm && (
            <form
              onSubmit={handleSaveQuickPinSettings}
              className="pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-4"
            >
              {me.hasQuickPin && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQuickPinVerifyMode('currentPin')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                        quickPinVerifyMode === 'currentPin'
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300'
                      }`}
                    >
                      التحقق بالرمز الحالي (3 أحرف)
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickPinVerifyMode('password')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                        quickPinVerifyMode === 'password'
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300'
                      }`}
                    >
                      أو بكلمة مرور الحساب
                    </button>
                  </div>

                  {quickPinVerifyMode === 'currentPin' ? (
                    <ThreeCharPinInput
                      label="الرمز السريع الحالي"
                      value={currentQuickPin}
                      onChange={setCurrentQuickPin}
                      disabled={quickPinBusy}
                    />
                  ) : (
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                        كلمة مرور الحساب الحالية
                      </span>
                      <input
                        type="password"
                        value={verifyAccountPwd}
                        onChange={(e) => setVerifyAccountPwd(e.target.value)}
                        placeholder="أدخل كلمة مرور حسابك..."
                        className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        dir="ltr"
                      />
                    </label>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <ThreeCharPinInput
                  label="الرمز السريع الجديد (3 أحرف)"
                  value={newQuickPin}
                  onChange={setNewQuickPin}
                  disabled={quickPinBusy}
                />
                <ThreeCharPinInput
                  label="تأكيد الرمز الجديد"
                  value={confirmNewQuickPin}
                  onChange={setConfirmNewQuickPin}
                  disabled={quickPinBusy}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {me.hasQuickPin ? (
                  <button
                    type="button"
                    disabled={quickPinBusy}
                    onClick={handleDisableQuickPin}
                    className="min-h-[40px] px-3.5 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold disabled:opacity-50"
                  >
                    إيقاف القفل السريع
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="submit"
                  disabled={
                    quickPinBusy ||
                    [...newQuickPin.trim()].length !== 3 ||
                    [...confirmNewQuickPin.trim()].length !== 3
                  }
                  className="min-h-[40px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  {quickPinBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <KeyRound className="w-4 h-4" />
                  )}
                  <span>{me.hasQuickPin ? 'تحديث الرمز' : 'حفظ الرمز السريع'}</span>
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Biometric Passkey Security Card (Own Profile) */}
      {isMe && (
        <section className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Fingerprint className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold">الدخول السريع بالبصمة (Face ID / بصمة الإصبع)</h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  فعّل بصمة جهازك للدخول في المرات القادمة بلمسة واحدة دون الحاجة لإعادة كتابة كلمة المرور.
                </p>
              </div>
            </div>
            {biometricSupported && (
              <button
                type="button"
                disabled={biometricBusy}
                onClick={handleEnableBiometricHere}
                className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60 shrink-0"
              >
                {biometricBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Fingerprint className="w-4 h-4" />
                )}
                <span>تفعيل بصمة هذا الجهاز</span>
              </button>
            )}
          </div>

          {!biometricSupported && (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              متصفحك الحالي لا يدعم البصمة أو يتطلب فتح الرابط مباشرة من Chrome / Safari.
            </p>
          )}

          {biometricMsg && (
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">
              {biometricMsg}
            </div>
          )}
          {biometricErr && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {biometricErr}
            </div>
          )}

          {biometricCreds.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-bold text-slate-500 dark:text-zinc-400">
                الأجهزة المفعّلة بالبصمة ({biometricCreds.length}):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {biometricCreds.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{c.deviceLabel}</p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                        مفعّل منذ {new Date(c.createdAt).toLocaleDateString('ar-OM')}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={biometricBusy}
                      onClick={() => handleRemoveBiometricCred(c.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="إلغاء هذه البصمة"
                      aria-label="إلغاء هذه البصمة"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Tabs */}
      <div className="flex items-center justify-center gap-2 border-b border-slate-200 dark:border-zinc-800 pb-3">
        <button
          type="button"
          onClick={() => setTab('posts')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
            tab === 'posts'
              ? 'bg-slate-900 dark:bg-white text-white dark:text-zinc-900'
              : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Grid className="w-4 h-4" />
          <span>المنشورات ({userPosts.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('reels')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
            tab === 'reels'
              ? 'bg-slate-900 dark:bg-white text-white dark:text-zinc-900'
              : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Film className="w-4 h-4" />
          <span>الريلز ({userReels.length})</span>
        </button>
        {isMe && (
          <button
            type="button"
            onClick={() => setTab('saved')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
              tab === 'saved'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-zinc-900'
                : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Bookmark className="w-4 h-4" />
            <span>المحفوظات ({savedItems.length})</span>
          </button>
        )}
      </div>

      {/* Grid */}
      {activeList.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500 dark:text-zinc-400">
          لا يوجد محتوى في هذا القسم حتى الآن.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {activeList.map((item) => {
            const canDelete =
              (isAdminOrAssistant(me) || item.authorId === me.id) &&
              !(me.role === 'assistant_admin' && profileUser.role === 'admin');

            const handleOpenItem = () => {
              setOpenGridMenuId(null);
              if (item.mediaType === 'image' && item.mediaUrl) {
                setZoomImage({ src: item.mediaUrl, caption: item.caption, item });
              } else {
                setPreviewItem(item);
              }
            };

            return (
              <div
                key={item.id}
                onClick={handleOpenItem}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenItem();
                  }
                }}
                className="group relative aspect-square rounded-2xl overflow-hidden bg-zinc-200 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {item.mediaType === 'video' ? (
                  <video
                    src={item.mediaUrl}
                    muted
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-cover pointer-events-none"
                  />
                ) : item.mediaType === 'text-card' ? (
                  <div className="w-full h-full p-4 bg-gradient-to-br from-emerald-600 to-rose-600 text-white flex items-center justify-center text-center text-xs font-bold">
                    {item.caption}
                  </div>
                ) : (
                  <img
                    src={item.mediaUrl}
                    alt={item.caption}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}

                {item.mediaType === 'video' && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-xs text-white flex items-center justify-center shadow-md">
                      <Play className="w-5 h-5 fill-white" />
                    </span>
                  </div>
                )}

                <div className="absolute inset-x-0 bottom-0 px-2.5 py-2 bg-gradient-to-t from-black/75 via-black/30 to-transparent flex items-center justify-between gap-2 text-white text-[11px] font-semibold pointer-events-none">
                  <span className="tabular-nums">{item.likes.length} إعجاب</span>
                  {item.kind === 'reel' && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-600/85 text-[10px]">
                      <Film className="w-3 h-3" />
                      <span>ريلز</span>
                    </span>
                  )}
                </div>

                {canDelete && (
                  <div
                    className="absolute top-2 left-2 z-20"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenGridMenuId((curr) => (curr === item.id ? null : item.id))
                      }
                      className="w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center shadow-sm transition"
                      title="خيارات المقطع"
                      aria-label="خيارات المقطع"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                    {openGridMenuId === item.id && (
                      <div className="absolute left-0 mt-1.5 w-36 rounded-2xl bg-zinc-900/95 border border-zinc-700 shadow-2xl py-1.5 z-30">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenGridMenuId(null);
                            handleOpenItem();
                          }}
                          className="w-full px-3 py-2 text-right text-xs font-semibold text-white hover:bg-white/10 flex items-center gap-2"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                          <span>تكبير وعرض</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenGridMenuId(null);
                            setConfirmDeleteItem(item);
                          }}
                          className="w-full px-3 py-2 text-right text-xs font-semibold text-rose-400 hover:bg-rose-600/20 flex items-center gap-2"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف المقطع</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Profile Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">تعديل الملف الشخصي</h3>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="flex items-center gap-4">
                <Avatar src={avatarUrl} name={fullName} size="lg" />
                <label className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>تغيير الصورة</span>
                  <input type="file" accept="image/*" onChange={handleUploadAvatar} className="hidden" />
                </label>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                  النبذة التعريفية
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-sm resize-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 dark:hover:bg-zinc-800"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  {saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ImageLightboxModal
        src={zoomImage?.src || null}
        caption={zoomImage?.caption}
        authorName={profileUser.fullName}
        onRequestDelete={
          zoomImage?.item &&
          (isAdminOrAssistant(me) || zoomImage.item.authorId === me.id) &&
          !(me.role === 'assistant_admin' && profileUser.role === 'admin')
            ? () => {
                const target = zoomImage.item!;
                setZoomImage(null);
                setConfirmDeleteItem(target);
              }
            : undefined
        }
        onClose={() => setZoomImage(null)}
      />

      {previewItem && (
        <div
          ref={previewContainerRef}
          className="fixed inset-0 z-[70] bg-black/95 backdrop-blur-md flex flex-col justify-between select-none"
        >
          {/* Full-screen Lightbox Top Toolbar (same style as ImageLightboxModal) */}
          <div className="relative z-20 px-4 py-3 flex items-center justify-between gap-3 bg-gradient-to-b from-black/85 to-transparent">
            <div className="min-w-0 text-white">
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold truncate">{profileUser.fullName}</p>
                {previewItem.kind === 'reel' && (
                  <span className="px-2 py-0.5 rounded-md bg-rose-600 text-[10px] font-bold">
                    ريلز
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-300 tabular-nums">
                التكبير: {Math.round(previewScale * 100)}%
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setPreviewScale((s) => Math.max(1, Math.round((s - 0.5) * 100) / 100))
                }
                disabled={previewScale <= 1}
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center disabled:opacity-40"
                title="تصغير"
                aria-label="تصغير"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setPreviewScale((s) => Math.min(3, Math.round((s + 0.5) * 100) / 100))
                }
                disabled={previewScale >= 3}
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center disabled:opacity-40"
                title="تكبير"
                aria-label="تكبير"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              {previewScale > 1 && (
                <button
                  type="button"
                  onClick={() => setPreviewScale(1)}
                  className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
                  title="الحجم الأصلي"
                  aria-label="إعادة الضبط"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  try {
                    if (document.fullscreenElement) {
                      await document.exitFullscreen();
                      setPreviewFullscreen(false);
                    } else if (previewContainerRef.current?.requestFullscreen) {
                      await previewContainerRef.current.requestFullscreen();
                      setPreviewFullscreen(true);
                    } else {
                      setPreviewFullscreen((f) => !f);
                    }
                  } catch {
                    setPreviewFullscreen((f) => !f);
                  }
                }}
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
                title={previewFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
                aria-label="ملء الشاشة"
              >
                {previewFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>

              {(isAdminOrAssistant(me) || previewItem.authorId === me.id) &&
                !(me.role === 'assistant_admin' && profileUser.role === 'admin') && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setPreviewMenuOpen((v) => !v)}
                      className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
                      title="خيارات المقطع"
                      aria-label="خيارات المقطع"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                    {previewMenuOpen && (
                      <div className="absolute left-0 mt-2 w-40 rounded-2xl bg-zinc-900/95 border border-zinc-700 shadow-2xl py-1.5 z-30">
                        <button
                          type="button"
                          onClick={() => {
                            const target = previewItem;
                            setPreviewMenuOpen(false);
                            setPreviewItem(null);
                            setConfirmDeleteItem(target);
                          }}
                          className="w-full px-3.5 py-2 text-right text-xs font-semibold text-rose-400 hover:bg-rose-600/20 flex items-center gap-2"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف المقطع</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

              <button
                type="button"
                onClick={() => {
                  if (document.fullscreenElement) {
                    document.exitFullscreen().catch(() => {});
                  }
                  setPreviewItem(null);
                }}
                className="w-10 h-10 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white flex items-center justify-center"
                title="إغلاق"
                aria-label="إغلاق المعاينة"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Full-screen Zoomable Video / Text Stage */}
          <div className="flex-1 overflow-hidden flex items-center justify-center p-2">
            {previewItem.mediaType === 'video' ? (
              <video
                src={previewItem.mediaUrl}
                controls
                autoPlay
                playsInline
                style={{
                  transform: `scale(${previewScale})`,
                  transition: 'transform 160ms ease-out',
                }}
                className="max-w-full max-h-[82vh] w-full object-contain rounded-lg"
              />
            ) : (
              <div
                style={{
                  transform: `scale(${previewScale})`,
                  transition: 'transform 160ms ease-out',
                }}
                className="w-full max-w-2xl rounded-3xl p-10 bg-gradient-to-br from-emerald-600 to-rose-600 text-white text-center text-xl sm:text-2xl font-bold leading-relaxed shadow-2xl"
              >
                {previewItem.caption}
              </div>
            )}
          </div>

          {previewItem.mediaType === 'video' && previewItem.caption && (
            <div className="relative z-20 px-5 py-3 bg-gradient-to-t from-black/85 to-transparent text-center">
              <p className="text-xs sm:text-sm text-zinc-100 max-w-2xl mx-auto leading-relaxed">
                {previewItem.caption}
              </p>
            </div>
          )}
        </div>
      )}

      {confirmDeleteItem && (
        <div
          className="fixed inset-0 z-[75] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmDeleteItem(null)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {confirmDeleteItem.kind === 'reel' ? 'تأكيد حذف الريلز' : 'تأكيد حذف المنشور'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                  هل تريد بالفعل حذف هذا {confirmDeleteItem.kind === 'reel' ? 'الريلز' : 'المنشور'}؟ لا يمكن التراجع بعد الحذف.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setConfirmDeleteItem(null)}
                className="min-h-[40px] px-4 rounded-xl text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = confirmDeleteItem.id;
                  setConfirmDeleteItem(null);
                  onDeletePost(targetId);
                }}
                className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف نهائياً</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
