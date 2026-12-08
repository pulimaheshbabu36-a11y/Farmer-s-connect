import { getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';

let cachedAuth = null;
let configPromise = null;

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
  return err?.message || 'Firebase authentication failed.';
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
