import type { User, UserRole } from '../types';
import { apiRequest } from './api';

const BIOMETRIC_STORAGE_KEY = 'inwhatgrap_biometric_accounts';

export interface BiometricEnrolledAccount {
  userId: string;
  username: string;
  fullName: string;
  avatarUrl: string;
  role: UserRole;
  isVerified: boolean;
  credentialId: string;
  createdAt: number;
}

export function isBiometricSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.credentials?.create) &&
    Boolean(navigator.credentials?.get)
  );
}

function bufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function bufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64UrlToUint8Array(b64u: string): Uint8Array {
  const pad = '='.repeat((4 - (b64u.length % 4)) % 4);
  const b64 = (b64u + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    arr[i] = raw.charCodeAt(i);
  }
  return arr;
}

export function getBiometricAccounts(): BiometricEnrolledAccount[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(BIOMETRIC_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is BiometricEnrolledAccount =>
          Boolean(item) &&
          typeof item.userId === 'string' &&
          typeof item.username === 'string' &&
          typeof item.credentialId === 'string'
      )
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch {
    return [];
  }
}

function writeBiometricAccounts(list: BiometricEnrolledAccount[]): BiometricEnrolledAccount[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(BIOMETRIC_STORAGE_KEY, JSON.stringify(list));
    }
  } catch {
    // ignore storage limits
  }
  return list;
}

export function upsertBiometricAccount(
  user: Pick<User, 'id' | 'username' | 'fullName' | 'avatarUrl' | 'role' | 'isVerified'>,
  credentialId: string
): BiometricEnrolledAccount[] {
  const current = getBiometricAccounts().filter((a) => a.userId !== user.id);
  const next: BiometricEnrolledAccount = {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl || '',
    role: user.role,
    isVerified: Boolean(user.isVerified),
    credentialId,
    createdAt: Date.now(),
  };
  return writeBiometricAccounts([next, ...current]);
}

export function removeBiometricAccount(userId?: string, credentialId?: string): BiometricEnrolledAccount[] {
  const next = getBiometricAccounts().filter((a) => {
    if (credentialId && a.credentialId === credentialId) return false;
    if (userId && a.userId === userId && !credentialId) return false;
    return true;
  });
  return writeBiometricAccounts(next);
}

function detectFriendlyDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'هذا الجهاز';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad/i.test(ua)) return 'بصمة Face ID / Touch ID';
  if (/Android/i.test(ua)) return 'بصمة جهاز أندرويد';
  if (/Mac/i.test(ua)) return 'Touch ID على Mac';
  if (/Windows/i.test(ua)) return 'Windows Hello';
  return 'بصمة الجهاز';
}

function mapWebAuthnError(err: unknown): Error {
  const name = err instanceof DOMException || err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : '';
  if (name === 'SecurityError' || /iframe|publickey-credentials/i.test(msg)) {
    return new Error(
      'المتصفح داخل إطار المعاينة يمنع البصمة؛ افتح رابط التطبيق مباشرة في Chrome أو Safari أو التطبيق المثبّت لتفعيل البصمة.'
    );
  }
  if (name === 'NotAllowedError') {
    return new Error('تم إلغاء التحقق بالبصمة أو انتهت مهلتها؛ يمكنك المحاولة مجدداً.');
  }
  if (name === 'InvalidStateError') {
    return new Error('هذا الجهاز مسجّل بالبصمة لهذا الحساب بالفعل.');
  }
  if (err instanceof Error && err.message) {
    return err;
  }
  return new Error('تعذر إتمام التحقق بالبصمة على هذا الجهاز.');
}

export async function registerBiometricPasskey(user: User): Promise<BiometricEnrolledAccount[]> {
  if (!isBiometricSupported()) {
    throw new Error('هذا المتصفح لا يدعم تسجيل الدخول بالبصمة.');
  }

  try {
    const opts = await apiRequest<{
      challengeId: string;
      challenge: string;
      rp: { name: string; id: string };
      user: { id: string; name: string; displayName: string };
      excludeCredentials?: Array<{ id: string; type: 'public-key' }>;
    }>('/api/auth/biometric/register-options', {
      method: 'POST',
      body: JSON.stringify({}),
    });

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: base64UrlToUint8Array(opts.challenge) as BufferSource,
        rp: opts.rp,
        user: {
          id: base64UrlToUint8Array(opts.user.id) as BufferSource,
          name: opts.user.name,
          displayName: opts.user.displayName,
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          residentKey: 'preferred',
          userVerification: 'required',
        },
        timeout: 60_000,
        attestation: 'none',
        excludeCredentials: (opts.excludeCredentials || []).map((c) => ({
          type: 'public-key',
          id: base64UrlToUint8Array(c.id) as BufferSource,
        })),
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      throw new Error('لم يتم إنشاء مفتاح البصمة.');
    }

    const response = credential.response as AuthenticatorAttestationResponse;
    const spkiBuf =
      typeof response.getPublicKey === 'function' ? response.getPublicKey() : null;
    if (!spkiBuf) {
      throw new Error('متصفحك الحالي لا يوفّر استخراج مفتاح البصمة العام؛ استخدم Chrome أو Safari حديث.');
    }

    const alg =
      typeof response.getPublicKeyAlgorithm === 'function'
        ? response.getPublicKeyAlgorithm()
        : -7;

    const verifyRes = await apiRequest<{ ok: boolean; credential: { id: string } }>(
      '/api/auth/biometric/register-verify',
      {
        method: 'POST',
        body: JSON.stringify({
          challengeId: opts.challengeId,
          credentialId: credential.id || bufferToBase64Url(credential.rawId),
          clientDataJSON: bufferToBase64Url(response.clientDataJSON),
          publicKeySpkiB64: bufferToBase64(spkiBuf),
          alg,
          deviceLabel: detectFriendlyDeviceLabel(),
        }),
      }
    );

    return upsertBiometricAccount(user, verifyRes.credential.id);
  } catch (err) {
    throw mapWebAuthnError(err);
  }
}

export async function loginWithBiometricPasskey(params: {
  credentialIds?: string[];
  identifier?: string;
}): Promise<{ token: string; user: User; credentialId: string }> {
  if (!isBiometricSupported()) {
    throw new Error('هذا المتصفح لا يدعم الدخول بالبصمة.');
  }

  try {
    const opts = await apiRequest<{
      challengeId: string;
      challenge: string;
      rpId: string;
      allowCredentials: Array<{ id: string; type: 'public-key' }>;
    }>('/api/auth/biometric/login-options', {
      method: 'POST',
      body: JSON.stringify(params),
    });

    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: base64UrlToUint8Array(opts.challenge) as BufferSource,
        rpId: opts.rpId,
        allowCredentials: opts.allowCredentials.map((c) => ({
          type: 'public-key',
          id: base64UrlToUint8Array(c.id) as BufferSource,
        })),
        userVerification: 'required',
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      throw new Error('لم يتم التحقق من البصمة.');
    }

    const response = assertion.response as AuthenticatorAssertionResponse;
    return await apiRequest<{ token: string; user: User; credentialId: string }>(
      '/api/auth/biometric/login-verify',
      {
        method: 'POST',
        body: JSON.stringify({
          challengeId: opts.challengeId,
          credentialId: assertion.id || bufferToBase64Url(assertion.rawId),
          clientDataJSON: bufferToBase64Url(response.clientDataJSON),
          authenticatorData: bufferToBase64Url(response.authenticatorData),
          signature: bufferToBase64Url(response.signature),
        }),
      }
    );
  } catch (err) {
    throw mapWebAuthnError(err);
  }
}
