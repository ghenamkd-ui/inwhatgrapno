import type { User, UserRole } from '../types';
import { apiRequest, getAuthToken, setAuthToken } from './api';

const QUICK_LOCK_STORAGE_KEY = 'inwhatgrap_quick_lock_session';

export interface QuickLockSession {
  userId: string;
  username: string;
  fullName: string;
  avatarUrl: string;
  role: UserRole;
  isVerified: boolean;
  lockToken: string;
  updatedAt: number;
}

export function isValidThreeCharPin(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  return [...trimmed].length === 3;
}

export function getQuickLockSession(): QuickLockSession | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(QUICK_LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<QuickLockSession>;
    if (
      !parsed ||
      typeof parsed.userId !== 'string' ||
      typeof parsed.username !== 'string' ||
      typeof parsed.lockToken !== 'string' ||
      !parsed.lockToken.trim()
    ) {
      return null;
    }
    return {
      userId: parsed.userId,
      username: parsed.username,
      fullName: typeof parsed.fullName === 'string' ? parsed.fullName : parsed.username,
      avatarUrl: typeof parsed.avatarUrl === 'string' ? parsed.avatarUrl : '',
      role: parsed.role === 'admin' || parsed.role === 'assistant_admin' ? parsed.role : 'user',
      isVerified: Boolean(parsed.isVerified),
      lockToken: parsed.lockToken,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveQuickLockSession(user: User, lockToken: string): QuickLockSession {
  const session: QuickLockSession = {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl || '',
    role: user.role,
    isVerified: Boolean(user.isVerified),
    lockToken,
    updatedAt: Date.now(),
  };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(QUICK_LOCK_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage limits
  }
  return session;
}

export function clearQuickLockSession(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(QUICK_LOCK_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}

export async function saveQuickPinOnServer(params: {
  pin: string;
  currentPin?: string;
  password?: string;
}): Promise<{ lockToken: string; user: User }> {
  const res = await apiRequest<{ ok: boolean; lockToken: string; user: User }>(
    '/api/auth/quick-pin',
    {
      method: 'POST',
      body: JSON.stringify(params),
    }
  );
  if (!res?.lockToken || !res?.user?.id) {
    throw new Error('تعذر حفظ الرمز السريع.');
  }
  saveQuickLockSession(res.user, res.lockToken);
  // Keep unlocked session token in memory only while quick-lock token stays safely persisted
  const active = getAuthToken();
  if (active) {
    setAuthToken(active, { persistStorage: false });
  }
  return { lockToken: res.lockToken, user: res.user };
}

export async function syncDeviceQuickLockToken(pin?: string): Promise<QuickLockSession> {
  const res = await apiRequest<{ lockToken: string; user: User }>(
    '/api/auth/quick-pin/lock-token',
    {
      method: 'POST',
      body: JSON.stringify(pin ? { pin } : {}),
    }
  );
  if (!res?.lockToken || !res?.user?.id) {
    throw new Error('تعذر حفظ قفل الجلسة على هذا الجهاز.');
  }
  const saved = saveQuickLockSession(res.user, res.lockToken);
  const active = getAuthToken();
  if (active) {
    setAuthToken(active, { persistStorage: false });
  }
  return saved;
}

export async function unlockQuickPinSession(
  lockToken: string,
  pin: string
): Promise<{ token: string; lockToken: string; user: User }> {
  const res = await fetch('/api/auth/quick-pin/unlock', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    credentials: 'same-origin',
    cache: 'no-store',
    body: JSON.stringify({ lockToken, pin }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    lockToken?: string;
    user?: User;
    error?: string;
    requiresPasswordLogin?: boolean;
  };

  if (!res.ok) {
    const err = new Error(data.error || 'تعذر فتح الجلسة بالرمز السريع.') as Error & {
      requiresPasswordLogin?: boolean;
    };
    err.requiresPasswordLogin = Boolean(data.requiresPasswordLogin);
    throw err;
  }

  if (!data.token || !data.lockToken || !data.user?.id) {
    throw new Error('استجابة الخادم غير مكتملة.');
  }

  saveQuickLockSession(data.user, data.lockToken);
  setAuthToken(data.token, { persistStorage: false });
  return {
    token: data.token,
    lockToken: data.lockToken,
    user: data.user,
  };
}

export async function disableQuickPinOnServer(params?: {
  currentPin?: string;
  password?: string;
}): Promise<User> {
  const res = await apiRequest<{ ok: boolean; user: User }>('/api/auth/quick-pin', {
    method: 'DELETE',
    body: JSON.stringify(params || {}),
  });
  clearQuickLockSession();
  const active = getAuthToken();
  if (active) {
    setAuthToken(active, { persistStorage: true });
  }
  return res.user;
}
