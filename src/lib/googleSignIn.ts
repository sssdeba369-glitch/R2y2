import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { auth } from './firebase';

export const GOOGLE_CLIENT_ID = String(firebaseConfig.oAuthClientId || '').trim();

export interface VerifiedGoogleUser {
  sub: string;
  email: string;
  name: string;
  picture: string;
  emailVerified: boolean;
}

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsIdApi {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    use_fedcm_for_prompt?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      width?: number;
      logo_alignment?: 'left' | 'center';
    },
  ) => void;
  prompt: () => void;
  disableAutoSelect: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsIdApi;
      };
    };
  }
}

export const GIS_USER_STORAGE_KEY = 'r2y2_gis_user_v1';

export function loadSavedGisUser(): VerifiedGoogleUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GIS_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VerifiedGoogleUser>;
    if (
      parsed &&
      typeof parsed.sub === 'string' &&
      typeof parsed.email === 'string' &&
      parsed.email.includes('@')
    ) {
      return {
        sub: parsed.sub,
        email: parsed.email,
        name: typeof parsed.name === 'string' ? parsed.name : parsed.email.split('@')[0],
        picture:
          typeof parsed.picture === 'string' && parsed.picture.startsWith('https://')
            ? parsed.picture
            : '',
        emailVerified: Boolean(parsed.emailVerified),
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveGisUser(user: VerifiedGoogleUser | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!user) {
      window.localStorage.removeItem(GIS_USER_STORAGE_KEY);
    } else {
      window.localStorage.setItem(GIS_USER_STORAGE_KEY, JSON.stringify(user));
    }
  } catch {
    // ignore storage errors
  }
}

export function signOutGoogleIdentity(): void {
  saveGisUser(null);
  try {
    window.google?.accounts?.id?.disableAutoSelect();
  } catch {
    // ignore if SDK not loaded
  }
}

function waitForGoogleSdk(timeoutMs = 8000): Promise<GoogleAccountsIdApi | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google.accounts.id);
  }
  return new Promise((resolve) => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      if (window.google?.accounts?.id) {
        window.clearInterval(timer);
        resolve(window.google.accounts.id);
        return;
      }
      if (Date.now() - start >= timeoutMs) {
        window.clearInterval(timer);
        resolve(null);
      }
    }, 120);
  });
}

let activeCallback: ((resp: GoogleCredentialResponse) => void) | null = null;
let initializedClientId: string | null = null;

async function handleCredentialResponse(
  response: GoogleCredentialResponse,
  callbacks: {
    onSuccess: (user: VerifiedGoogleUser, firebaseLinked: boolean) => void;
    onError: (message: string) => void;
    onBusy?: (busy: boolean) => void;
  },
): Promise<void> {
  const idToken = response?.credential;
  if (!idToken) {
    callbacks.onError('No Google credential returned. Please try again.');
    return;
  }

  callbacks.onBusy?.(true);
  try {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: idToken }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      user?: VerifiedGoogleUser;
      error?: string;
    };

    if (!res.ok || !data.success || !data.user) {
      callbacks.onError(data.error || 'Google token verification failed.');
      return;
    }

    // Attempt to link the verified ID token to Firebase Auth as well so Cloud Firestore
    // unlocks automatically when Google Sign-In is enabled in Firebase Console.
    let firebaseLinked = false;
    try {
      const cred = GoogleAuthProvider.credential(idToken);
      await signInWithCredential(auth, cred);
      firebaseLinked = true;
    } catch (fbErr) {
      const code = (fbErr as { code?: string })?.code ?? '';
      if (code !== 'auth/operation-not-allowed') {
        console.warn('Firebase credential link skipped:', code || fbErr);
      }
    }

    saveGisUser(data.user);
    callbacks.onSuccess(data.user, firebaseLinked);
  } catch (err) {
    callbacks.onError(err instanceof Error ? err.message : 'Google authentication error.');
  } finally {
    callbacks.onBusy?.(false);
  }
}

export async function initGoogleSignInButton(
  buttonEl: HTMLElement,
  options: {
    onSuccess: (user: VerifiedGoogleUser, firebaseLinked: boolean) => void;
    onError: (message: string) => void;
    onBusy?: (busy: boolean) => void;
    enableOneTap?: boolean;
    theme?: 'outline' | 'filled_blue' | 'filled_black';
    width?: number;
  },
): Promise<boolean> {
  if (!GOOGLE_CLIENT_ID) {
    options.onError('Google OAuth Client ID is not configured.');
    return false;
  }

  const gsi = await waitForGoogleSdk();
  if (!gsi) {
    return false;
  }

  activeCallback = (resp) => {
    void handleCredentialResponse(resp, options);
  };

  if (initializedClientId !== GOOGLE_CLIENT_ID) {
    gsi.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: (resp) => {
        activeCallback?.(resp);
      },
      auto_select: false,
      cancel_on_tap_outside: true,
    });
    initializedClientId = GOOGLE_CLIENT_ID;
  }

  buttonEl.innerHTML = '';
  gsi.renderButton(buttonEl, {
    theme: options.theme ?? 'filled_black',
    size: 'large',
    text: 'continue_with',
    shape: 'rectangular',
    width: options.width ?? 248,
  });

  if (options.enableOneTap) {
    try {
      gsi.prompt();
    } catch {
      // One Tap may be suppressed by browser/FedCM settings; rendered button still works.
    }
  }
  return true;
}
