import type { UserRole } from '../types';

const AUTH_TOKEN_STORAGE_KEY = 'inwhatgrap_auth_token';
const SAVED_ACCOUNTS_STORAGE_KEY = 'inwhatgrap_saved_accounts';

export function isPrimaryAdmin(user?: { role?: UserRole } | null): boolean {
  return user?.role === 'admin';
}

export function isAdminOrAssistant(user?: { role?: UserRole } | null): boolean {
  return user?.role === 'admin' || user?.role === 'assistant_admin';
}

export interface SavedAccountSession {
  id: string;
  username: string;
  fullName: string;
  avatarUrl: string;
  role: UserRole;
  isVerified: boolean;
  token: string;
  lastUsedAt: number;
}

function readStoredToken(): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const saved = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    return saved && saved.trim() ? saved.trim() : null;
  } catch {
    return null;
  }
}

let authToken: string | null = readStoredToken();

export function setAuthToken(
  token: string | null,
  options?: { persistStorage?: boolean }
): void {
  authToken = token;
  const shouldPersist = options?.persistStorage !== false;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (token && shouldPersist) {
        window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
      } else {
        window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage quota/privacy mode restrictions
  }
}

export function getAuthToken(): string | null {
  return authToken;
}

export function getSavedAccounts(): SavedAccountSession[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(SAVED_ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedAccountSession =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.username === 'string' &&
          typeof item.token === 'string' &&
          item.token.trim().length > 0
      )
      .sort((a, b) => (b.lastUsedAt || 0) - (a.lastUsedAt || 0));
  } catch {
    return [];
  }
}

function writeSavedAccounts(accounts: SavedAccountSession[]): SavedAccountSession[] {
  const sorted = [...accounts].sort((a, b) => (b.lastUsedAt || 0) - (a.lastUsedAt || 0));
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SAVED_ACCOUNTS_STORAGE_KEY, JSON.stringify(sorted));
    }
  } catch {
    // Ignore storage quota/privacy mode restrictions
  }
  return sorted;
}

export function upsertSavedAccount(
  user: {
    id: string;
    username: string;
    fullName: string;
    avatarUrl: string;
    role: UserRole;
    isVerified: boolean;
  } | null | undefined,
  token: string
): SavedAccountSession[] {
  if (!user?.id || !token || !token.trim()) return getSavedAccounts();
  const current = getSavedAccounts().filter((acc) => acc.id !== user.id);
  const next: SavedAccountSession = {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl || '',
    role: user.role,
    isVerified: Boolean(user.isVerified),
    token: token.trim(),
    lastUsedAt: Date.now(),
  };
  return writeSavedAccounts([next, ...current]);
}

export function updateSavedAccountUser(
  user: {
    id: string;
    username: string;
    fullName: string;
    avatarUrl: string;
    role: UserRole;
    isVerified: boolean;
  } | null | undefined
): SavedAccountSession[] {
  if (!user?.id) return getSavedAccounts();
  const current = getSavedAccounts();
  let changed = false;
  const updated = current.map((acc) => {
    if (acc.id !== user.id) return acc;
    changed = true;
    return {
      ...acc,
      username: user.username,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl || '',
      role: user.role,
      isVerified: Boolean(user.isVerified),
    };
  });
  return changed ? writeSavedAccounts(updated) : current;
}

export function removeSavedAccount(userId: string): SavedAccountSession[] {
  const next = getSavedAccounts().filter((acc) => acc.id !== userId);
  return writeSavedAccounts(next);
}

function extractHtmlTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) return '';
  return match[1].replace(/\s+/g, ' ').trim().slice(0, 70);
}

function isProxyAuthHtmlOrRedirect(res: Response, bodyText: string): boolean {
  if (
    res.redirected &&
    /accounts\.google\.com|aistudio\.google\.com|\/_?auth|signin|login/i.test(res.url || '')
  ) {
    return true;
  }
  return /accounts\.google\.com|ServiceLogin|Sign in - Google Accounts|تسجيل الدخول - حسابات Google/i.test(
    bodyText
  );
}

async function waitForBackendHealth(maxWaitMs = 6000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    try {
      const probe = await fetch('/api/health', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        credentials: 'same-origin',
      });
      const ct = (probe.headers.get('content-type') || '').toLowerCase();
      if (probe.ok && ct.includes('application/json')) {
        return true;
      }
      if (isProxyAuthHtmlOrRedirect(probe, '')) {
        return false;
      }
    } catch {
      // keep waiting until maxWaitMs
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
  return false;
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const method = (options.method || 'GET').toUpperCase();
  const isGet = method === 'GET';
  const retryDelaysMs = isGet ? [700, 1200, 1800, 2400] : [1000];
  const maxAttempts = retryDelaysMs.length + 1;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const canRetry = attempt < retryDelaysMs.length;
    const retryWaitMs = retryDelaysMs[attempt] || 1200;
    const timeoutController = !options.signal ? new AbortController() : null;
    const timeoutHandle = timeoutController
      ? setTimeout(() => timeoutController.abort(), url.includes('/api/upload') ? 60_000 : 40_000)
      : null;

    let res: Response;
    try {
      res = await fetch(url, {
        ...options,
        headers,
        cache: options.cache ?? 'no-store',
        credentials: options.credentials ?? 'same-origin',
        signal: options.signal ?? timeoutController?.signal,
      });
    } catch (err) {
      if (timeoutHandle) clearTimeout(timeoutHandle);
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error('استغرق الخادم وقتاً أطول من المعتاد؛ يرجى المحاولة مرة أخرى.');
      }
      if (isGet && canRetry) {
        await new Promise((r) => setTimeout(r, retryWaitMs));
        continue;
      }
      throw new Error('تعذر الاتصال بالخادم حالياً، يرجى التحقق من الاتصال أو إعادة المحاولة.');
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    }

    if (res.status === 204) {
      return {} as T;
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    let rawText = '';
    try {
      rawText = await res.text();
    } catch {
      if (isGet && canRetry) {
        await new Promise((r) => setTimeout(r, retryWaitMs));
        continue;
      }
      throw new Error('تعذر قراءة استجابة الخادم، يرجى المحاولة مرة أخرى.');
    }

    const trimmed = rawText.trim();
    const looksLikeHtml =
      contentType.includes('text/html') ||
      /^<!doctype\s+html/i.test(trimmed) ||
      /^<html[\s>]/i.test(trimmed);

    let data: unknown = null;
    let parseFailed = false;
    if (trimmed.length > 0 && !looksLikeHtml) {
      try {
        data = JSON.parse(trimmed);
      } catch {
        parseFailed = true;
      }
    } else if (trimmed.length === 0) {
      data = {};
    } else {
      parseFailed = true;
    }

    if (!res.ok) {
      const hasBackendJsonError =
        !looksLikeHtml &&
        !parseFailed &&
        data !== null &&
        typeof data === 'object' &&
        'error' in data &&
        typeof (data as { error?: unknown }).error === 'string';
      if (
        !hasBackendJsonError &&
        isGet &&
        canRetry &&
        (res.status === 502 || res.status === 503 || res.status === 504)
      ) {
        await new Promise((r) => setTimeout(r, retryWaitMs));
        continue;
      }
      const errMsg =
        hasBackendJsonError
          ? (data as { error: string }).error
          : res.status === 413
            ? 'حجم الملف أو البيانات المرسلة أكبر من الحد المسموح.'
            : res.status >= 500
              ? 'الخادم قيد التحديث أو مشغول مؤقتاً، يرجى المحاولة بعد لحظات.'
              : 'حدث خطأ أثناء الاتصال بالخادم.';
      throw new Error(errMsg);
    }

    if (looksLikeHtml) {
      const isAuthRedirect = isProxyAuthHtmlOrRedirect(res, trimmed);
      if (!isAuthRedirect && canRetry) {
        if (isGet) {
          await new Promise((r) => setTimeout(r, retryWaitMs));
          continue;
        }
        const backendHealthy = await waitForBackendHealth(5500);
        if (backendHealthy) {
          continue;
        }
      }
      const title = extractHtmlTitle(trimmed);
      const isStandalone =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(display-mode: standalone)').matches ||
          (window.navigator as { standalone?: boolean }).standalone === true);
      const diag = [
        `HTTP ${res.status}`,
        res.redirected ? 'redirect' : '',
        title ? title : '',
      ]
        .filter(Boolean)
        .join(' · ');
      if (isAuthRedirect) {
        throw new Error(
          isStandalone
            ? `انتهت جلسة الدخول الخاصة بـ Google في التطبيق المثبّت؛ افتح رابط التطبيق من Google AI Studio لتجديد الجلسة ثم عد إلى هنا. (${diag})`
            : `انتهت جلسة المعاينة في Google AI Studio؛ أعد تحميل الصفحة من المتصفح ثم حاول مجدداً. (${diag})`
        );
      }
      throw new Error(
        `انتهت مهلة جلسة المعاينة أو أن الخادم كان يعيد التشغيل؛ أعد تحميل الصفحة (أو افتح الرابط من Google AI Studio إذا كنت تستخدم التطبيق المثبت) ثم حاول مجدداً. (${diag})`
      );
    }

    if (parseFailed || data === null || typeof data !== 'object') {
      throw new Error('تعذر قراءة استجابة الخادم، يرجى المحاولة مرة أخرى.');
    }

    return data as T;
  }

  throw new Error('تعذر قراءة استجابة الخادم، يرجى المحاولة مرة أخرى.');
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة الملف.'));
    reader.readAsDataURL(file);
  });
}

async function compressImageIfNeeded(file: File): Promise<string> {
  const rawDataUrl = await fileToDataUrl(file);
  if (file.type === 'image/gif' || file.size <= 1.6 * 1024 * 1024) {
    return rawDataUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export async function uploadDataUrl(
  dataUrl: string
): Promise<{ url: string; mediaType: 'image' | 'video' | 'audio' }> {
  return apiRequest('/api/upload', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
}

export async function uploadMediaFile(
  file: File
): Promise<{ url: string; mediaType: 'image' | 'video' | 'audio' }> {
  const dataUrl = file.type.startsWith('image/')
    ? await compressImageIfNeeded(file)
    : await fileToDataUrl(file);
  return uploadDataUrl(dataUrl);
}

export async function uploadAudioBlob(blob: Blob): Promise<{ url: string; mediaType: 'audio' }> {
  const file = new File([blob], 'voice-note.webm', { type: blob.type || 'audio/webm' });
  const dataUrl = await fileToDataUrl(file);
  return apiRequest('/api/upload', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
}

export function formatRelativeTime(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'الآن';
  if (mins < 60) return `منذ ${mins} د`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `منذ ${hours} س`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `منذ ${days} ي`;
  return new Date(ts).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' });
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
