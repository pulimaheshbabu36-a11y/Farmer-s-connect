import { getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  createUserWithEmailAndPassword,
  getAuth,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';

let cachedAuth = null;
let configPromise = null;
let recaptchaVerifier = null;

function getBuildTimeConfig() {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID;
  if (apiKey && authDomain && projectId && appId) {
    return {
      apiKey,
      authDomain,
      projectId,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
      appId,
    };
  }
  return null;
}

export async function initFirebaseAuth() {
  if (cachedAuth) return { enabled: true, auth: cachedAuth };

  if (!configPromise) {
    configPromise = (async () => {
      let config = getBuildTimeConfig();
      if (!config) {
        const res = await fetch('/api/auth/firebase-config').catch(() => null);
        if (res && res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data.enabled && data.config) {
            config = data.config;
          }
        }
      }
      if (!config) return null;
      const app = getApps().length ? getApps()[0] : initializeApp(config);
      cachedAuth = getAuth(app);
      return cachedAuth;
    })();
  }

  const auth = await configPromise;
  return { enabled: Boolean(auth), auth };
}

export function formatFirebaseError(err) {
  const code = err?.code || '';
  if (code === 'auth/popup-closed-by-user') return 'Google sign-in popup was closed before finishing.';
  if (code === 'auth/unauthorized-domain') {
    return `Domain "${window.location.hostname}" is not added in Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/email-already-in-use') return 'An account with this email already exists. Switch to Login instead.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email address or password.';
  }
  if (code === 'auth/weak-password') return 'Password must be at least 6 characters long.';
  if (code === 'auth/operation-not-allowed') {
    return 'This sign-in provider is not enabled yet in Firebase Console → Authentication → Sign-in method.';
  }
  if (code === 'auth/invalid-phone-number') {
    return 'Please enter a valid 10-digit mobile number (e.g., 9876543210 or +919876543210).';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many OTP requests for this number. Please wait a little while and try again.';
  }
  if (code === 'auth/invalid-verification-code') {
    return 'Invalid 6-digit OTP. Please check the SMS and try again.';
  }
  if (code === 'auth/code-expired') {
    return 'This OTP has expired. Please tap Resend OTP.';
  }
  if (code === 'auth/captcha-check-failed' || code === 'auth/missing-client-identifier') {
    return 'reCAPTCHA verification failed. Please refresh the page and try again.';
  }
  if (code === 'auth/billing-not-enabled') {
    return 'Firebase Phone Auth requires enabling billing (Blaze plan) or adding test phone numbers in Firebase Console.';
  }
  if (code === 'auth/quota-exceeded') {
    return 'SMS quota exceeded in Firebase Console. Please try again later.';
  }
  return err?.message || 'Firebase authentication failed.';
}

export function formatE164Phone(rawPhone) {
  const stripped = String(rawPhone || '').replace(/[\s\-().]/g, '').trim();
  if (/^\+91\d{10}$/.test(stripped)) return stripped;
  if (/^91\d{10}$/.test(stripped)) return `+${stripped}`;
  if (/^0\d{10}$/.test(stripped)) return `+91${stripped.slice(1)}`;
  if (/^\d{10}$/.test(stripped)) return `+91${stripped}`;
  if (/^\+\d{8,15}$/.test(stripped)) return stripped;
  throw new Error('Please enter a valid 10-digit mobile number (e.g., 9876543210 or +919876543210).');
}

export function clearPhoneRecaptcha() {
  if (recaptchaVerifier) {
    try {
      recaptchaVerifier.clear();
    } catch {
      // ignore
    }
    recaptchaVerifier = null;
  }
  if (typeof document !== 'undefined') {
    const el = document.getElementById('fc-recaptcha-container');
    if (el) el.innerHTML = '';
  }
}

export async function sendFirebasePhoneOtp(rawPhone, containerId = 'fc-recaptcha-container') {
  const { enabled, auth } = await initFirebaseAuth();
  if (!enabled || !auth) throw new Error('Firebase Authentication is not configured yet.');
  const e164 = formatE164Phone(rawPhone);
  clearPhoneRecaptcha();
  recaptchaVerifier = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
  return signInWithPhoneNumber(auth, e164, recaptchaVerifier);
}

export async function verifyFirebasePhoneOtp(confirmationResult, otpCode) {
  if (!confirmationResult) throw new Error('Please request an OTP on your mobile number first.');
  const cleanCode = String(otpCode || '').replace(/\s+/g, '').trim();
  if (!/^\d{6}$/.test(cleanCode)) throw new Error('Please enter the 6-digit OTP.');
  const result = await confirmationResult.confirm(cleanCode);
  const idToken = await result.user.getIdToken(true);
  return { user: result.user, idToken };
}

export async function signInWithGoogle() {
  const { enabled, auth } = await initFirebaseAuth();
  if (!enabled || !auth) throw new Error('Firebase Authentication is not configured yet.');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  const idToken = await result.user.getIdToken();
  return { user: result.user, idToken };
}

export async function signInWithFirebaseEmail(email, password) {
  const { enabled, auth } = await initFirebaseAuth();
  if (!enabled || !auth) throw new Error('Firebase Authentication is not configured yet.');
  const result = await signInWithEmailAndPassword(auth, email, password);
  const idToken = await result.user.getIdToken();
  return { user: result.user, idToken };
}

export async function signUpWithFirebaseEmail(email, password, displayName) {
  const { enabled, auth } = await initFirebaseAuth();
  if (!enabled || !auth) throw new Error('Firebase Authentication is not configured yet.');
  const result = await createUserWithEmailAndPassword(auth, email, password);
  if (displayName) {
    await updateProfile(result.user, { displayName });
  }
  const idToken = await result.user.getIdToken(true);
  return { user: result.user, idToken };
}

export async function resetFirebasePassword(email) {
  const { enabled, auth } = await initFirebaseAuth();
  if (!enabled || !auth) throw new Error('Firebase Authentication is not configured yet.');
  await sendPasswordResetEmail(auth, email);
}

export async function firebaseSignOut() {
  if (cachedAuth) {
    await signOut(cachedAuth).catch(() => {});
  }
}
