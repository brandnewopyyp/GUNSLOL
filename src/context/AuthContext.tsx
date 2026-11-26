import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { normalizePublicProfile, sanitizeLegacyMusicConfig } from '../lib/constants';
import { registerOrTouchSession, updatePublicProfile } from '../lib/voidService';
import { PublicProfile, UserPrivateAccount } from '../types/void';

const BOOTSTRAP_OWNER_EMAIL = 'temuujintemuujin2101@gmail.com';
const SESSION_ID_KEY = 'void_session_id';
const SESSION_STARTED_KEY = 'void_session_started_at';

function getOrCreateSessionId(): string {
  if (typeof localStorage === 'undefined') return 'session_default';
  let existing = localStorage.getItem(SESSION_ID_KEY);
  if (!existing || !/^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
    existing =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `sess_${Date.now().toString(36)}`;
    localStorage.setItem(SESSION_ID_KEY, existing);
  }
  if (!localStorage.getItem(SESSION_STARTED_KEY)) {
    localStorage.setItem(SESSION_STARTED_KEY, String(Date.now()));
  }
  return existing;
}

function getDeviceSummary(): { deviceLabel: string; userAgentSummary: string } {
  if (typeof navigator === 'undefined') {
    return { deviceLabel: 'Web Browser', userAgentSummary: 'Unknown' };
  }
  const ua = navigator.userAgent;
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Mac OS X/.test(ua)
    ? 'macOS'
    : /Android/.test(ua)
    ? 'Android'
    : /iPhone|iPad/.test(ua)
    ? 'iOS'
    : /Linux/.test(ua)
    ? 'Linux'
    : 'Desktop';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
    ? 'Chrome'
    : /Firefox\//.test(ua)
    ? 'Firefox'
    : /Safari\//.test(ua)
    ? 'Safari'
    : 'Browser';
  return {
    deviceLabel: `${browser} on ${os}`,
    userAgentSummary: ua.slice(0, 180),
  };
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: PublicProfile | null;
  privateAccount: UserPrivateAccount | null;
  isAdmin: boolean;
  isPremium: boolean;
  authReady: boolean;
  profileLoading: boolean;
  currentSessionId: string;
  requiresTwoFactorChallenge: boolean;
  completeTwoFactorChallenge: (twoFactorProof?: string) => void;
  setSessionProofToken: (uid: string, sessionProof: string, twoFactorProof?: string) => void;
  markSessionTimestampCurrent: () => void;
  signInWithGoogle: () => Promise<User>;
  logout: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  getProtectedHeaders: () => Promise<Record<string, string>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [privateAccount, setPrivateAccount] = useState<UserPrivateAccount | null>(null);
  const [adminDocExists, setAdminDocExists] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [twoFactorVerified, setTwoFactorVerified] = useState(false);

  const currentSessionId = useMemo(() => getOrCreateSessionId(), []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user && typeof sessionStorage !== 'undefined') {
        const stored = sessionStorage.getItem(`void_2fa_ok_${user.uid}`) === '1';
        setTwoFactorVerified(stored);
      } else {
        setTwoFactorVerified(false);
      }
      if (!user) {
        setProfile(null);
        setPrivateAccount(null);
        setAdminDocExists(false);
        setProfileLoading(false);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!firebaseUser) return;
    setProfileLoading(true);

    const { deviceLabel, userAgentSummary } = getDeviceSummary();
    registerOrTouchSession({
      uid: firebaseUser.uid,
      sessionId: currentSessionId,
      deviceLabel,
      userAgentSummary,
    });

    const unsubProfile = onSnapshot(
      doc(db, 'profiles', firebaseUser.uid),
      (snap) => {
        if (!snap.exists()) {
          setProfile(null);
          setProfileLoading(false);
          return;
        }
        const raw = snap.data() as PublicProfile;
        const normalized = normalizePublicProfile(raw);
        setProfile(normalized);
        setProfileLoading(false);

        const rawMusic = raw.music;
        const hasLegacySeed =
          rawMusic &&
          ((!rawMusic.audioUrl &&
            (rawMusic.trackTitle === 'Midnight Telemetry' || rawMusic.artistName === 'VOID Audio')) ||
            (Array.isArray(rawMusic.playlist) &&
              rawMusic.playlist.some(
                (t) =>
                  !t?.url &&
                  (t?.id === 't1' ||
                    t?.id === 't2' ||
                    t?.artist === 'VOID Audio' ||
                    t?.title === 'Midnight Telemetry' ||
                    t?.title === 'Obsidian Echoes')
              )));
        if (hasLegacySeed) {
          updatePublicProfile(firebaseUser.uid, {
            music: sanitizeLegacyMusicConfig(rawMusic),
          }).catch(() => undefined);
        }
      },
      (err) => {
        setProfileLoading(false);
        handleFirestoreError(err, OperationType.GET, `profiles/${firebaseUser.uid}`);
      }
    );

    const unsubPrivate = onSnapshot(
      doc(db, 'users', firebaseUser.uid, 'private', 'account'),
      (snap) => {
        const acct = snap.exists() ? (snap.data() as UserPrivateAccount) : null;
        setPrivateAccount(acct);

        if (acct?.sessionInvalidatedBefore && typeof localStorage !== 'undefined') {
          const startedAt = Number(localStorage.getItem(SESSION_STARTED_KEY) || 0);
          if (startedAt > 0 && startedAt < acct.sessionInvalidatedBefore) {
            signOut(auth).catch(() => undefined);
          }
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}/private/account`);
      }
    );

    const unsubAdmin = onSnapshot(
      doc(db, 'admins', firebaseUser.uid),
      (snap) => {
        setAdminDocExists(snap.exists());
      },
      () => {
        setAdminDocExists(false);
      }
    );

    return () => {
      unsubProfile();
      unsubPrivate();
      unsubAdmin();
    };
  }, [firebaseUser, currentSessionId]);

  const markSessionTimestampCurrent = () => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SESSION_STARTED_KEY, String(Date.now() + 1000));
    }
  };

  const completeTwoFactorChallenge = (twoFactorProof?: string) => {
    setTwoFactorVerified(true);
    if (firebaseUser && typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(`void_2fa_ok_${firebaseUser.uid}`, '1');
      if (twoFactorProof) {
        sessionStorage.setItem(`void_2fa_proof_${firebaseUser.uid}`, twoFactorProof);
      }
    }
  };

  const setSessionProofToken = (uid: string, sessionProof: string, twoFactorProof?: string) => {
    if (typeof localStorage !== 'undefined' && sessionProof) {
      localStorage.setItem(`void_session_proof_${uid}`, sessionProof);
    }
    if (typeof sessionStorage !== 'undefined' && twoFactorProof) {
      sessionStorage.setItem(`void_2fa_proof_${uid}`, twoFactorProof);
    }
  };

  const signInWithGoogle = async () => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SESSION_STARTED_KEY, String(Date.now()));
    }
    const res = await signInWithPopup(auth, googleProvider);
    return res.user;
  };

  const logout = async () => {
    if (firebaseUser) {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(`void_2fa_ok_${firebaseUser.uid}`);
        sessionStorage.removeItem(`void_2fa_proof_${firebaseUser.uid}`);
      }
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(`void_session_proof_${firebaseUser.uid}`);
      }
    }
    await signOut(auth);
  };

  const getIdToken = async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  };

  const getProtectedHeaders = async (): Promise<Record<string, string>> => {
    const token = await getIdToken();
    if (!token) return {};
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
    };
    const uid = auth.currentUser?.uid;
    if (uid && typeof sessionStorage !== 'undefined') {
      const twoFaProof = sessionStorage.getItem(`void_2fa_proof_${uid}`);
      if (twoFaProof) headers['X-Void-2FA'] = twoFaProof;
    }
    if (uid && typeof localStorage !== 'undefined') {
      const sessProof = localStorage.getItem(`void_session_proof_${uid}`);
      if (sessProof) headers['X-Void-Session'] = sessProof;
    }
    return headers;
  };

  const isBootstrapOwner =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email?.toLowerCase() === BOOTSTRAP_OWNER_EMAIL;

  const isAdmin =
    isBootstrapOwner ||
    adminDocExists ||
    (privateAccount?.role !== undefined && privateAccount.role !== 'user');

  const isPremium =
    isBootstrapOwner ||
    privateAccount?.membershipTier === 'premium' ||
    Boolean(profile?.earnedBadges?.includes('premium'));

  const requiresTwoFactorChallenge = Boolean(
    firebaseUser &&
      privateAccount?.twoFactorEnabled &&
      privateAccount?.totpSecret &&
      !twoFactorVerified
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        privateAccount,
        isAdmin,
        isPremium,
        authReady,
        profileLoading,
        currentSessionId,
        requiresTwoFactorChallenge,
        completeTwoFactorChallenge,
        setSessionProofToken,
        markSessionTimestampCurrent,
        signInWithGoogle,
        logout,
        getIdToken,
        getProtectedHeaders,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
