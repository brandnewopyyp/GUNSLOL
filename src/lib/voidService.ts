import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_DISCORD,
  DEFAULT_EFFECTS,
  DEFAULT_METADATA,
  DEFAULT_MUSIC,
  DEFAULT_PLATFORM_SETTINGS,
  DEFAULT_SECOND_TAB,
  PRESET_IMAGES,
  normalizePublicProfile,
  validateUsernameFormat,
} from './constants';
import {
  AnalyticsEventRecord,
  AppearanceConfig,
  AuditLogRecord,
  BadgeId,
  CommunityThemeRecord,
  CustomDomainRecord,
  EffectsConfig,
  MediaFileRecord,
  NotificationRecord,
  PlatformSettings,
  ProfileLayoutId,
  PublicProfile,
  RedeemCodeRecord,
  SafetyReportRecord,
  UserPrivateAccount,
  UserRole,
  UserSessionRecord,
} from '../types/void';

const BOOTSTRAP_OWNER_EMAIL = 'temuujintemuujin2101@gmail.com';

function createClientId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '');
  }
  return `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function getCreatedAtMillis(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export async function checkUsernameAvailability(rawUsername: string): Promise<{
  available: boolean;
  normalized: string;
  reason?: string;
}> {
  const normalized = rawUsername.trim().toLowerCase();
  const formatCheck = validateUsernameFormat(normalized);
  if (!formatCheck.valid) {
    return { available: false, normalized, reason: formatCheck.reason };
  }

  const path = `usernames/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', normalized));
    if (snap.exists()) {
      return { available: false, normalized, reason: 'This username is already claimed.' };
    }
    return { available: true, normalized };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function claimUsernameAndCreateProfile(params: {
  uid: string;
  email: string;
  username: string;
  displayName: string;
}): Promise<PublicProfile> {
  const normalized = params.username.trim().toLowerCase();
  const avail = await checkUsernameAvailability(normalized);
  if (!avail.available) {
    throw new Error(avail.reason || 'Username is not available.');
  }

  let uidNumber = Math.floor(100 + Math.random() * 900);
  try {
    const countSnap = await getCountFromServer(
      query(collection(db, 'profiles'), where('isPublic', '==', true), where('isSuspended', '==', false))
    );
    uidNumber = Math.max(1, countSnap.data().count + 1);
  } catch {
    // Fallback numeric UID if count query is unavailable
  }

  const isOwnerEmail = params.email.toLowerCase() === BOOTSTRAP_OWNER_EMAIL;
  const batch = writeBatch(db);

  batch.set(doc(db, 'usernames', normalized), {
    uid: params.uid,
    username: normalized,
    createdAt: serverTimestamp(),
  });

  const privateAccount: UserPrivateAccount = {
    uid: params.uid,
    email: params.email,
    role: isOwnerEmail ? 'owner' : 'user',
    membershipTier: isOwnerEmail ? 'premium' : 'free',
    twoFactorEnabled: false,
    usernameHistory: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  batch.set(doc(db, 'users', params.uid, 'private', 'account'), privateAccount);

  const profileData: PublicProfile = {
    uid: params.uid,
    uidNumber,
    username: normalized,
    alias: '',
    displayName: params.displayName.trim().slice(0, 60) || normalized,
    bio: 'Building my space on VOID.LOL.',
    pronouns: '',
    location: '',
    statusMessage: '',
    avatarUrl: PRESET_IMAGES.avatarMonolith,
    bannerUrl: PRESET_IMAGES.heroAtmosphere,
    layout: 'classic-glass',
    appearance: DEFAULT_APPEARANCE,
    effects: DEFAULT_EFFECTS,
    music: DEFAULT_MUSIC,
    socialLinks: [],
    customButtons: [],
    secondTab: DEFAULT_SECOND_TAB,
    discordConnection: DEFAULT_DISCORD,
    metadata: DEFAULT_METADATA,
    earnedBadges: [],
    hiddenBadges: [],
    isPublic: true,
    allowIndexing: true,
    isSuspended: false,
    viewsCount: 0,
    clicksCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  batch.set(doc(db, 'profiles', params.uid), profileData);

  const notifId = createClientId();
  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    uid: params.uid,
    title: `Welcome to VOID.LOL, @${normalized}`,
    body: 'Customize your layout, upload media assets, or explore community templates from your dashboard.',
    category: 'system',
    read: false,
    actionUrl: '/dashboard/customize',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return profileData;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `profiles/${params.uid}`);
  }
}

export async function changeUsername(params: {
  uid: string;
  oldUsername: string;
  newUsername: string;
  currentHistory: string[];
  authHeaders?: Record<string, string>;
}): Promise<string> {
  const next = params.newUsername.trim().toLowerCase();
  if (next === params.oldUsername) return next;

  const avail = await checkUsernameAvailability(next);
  if (!avail.available) {
    throw new Error(avail.reason || 'Username unavailable.');
  }

  const userDomains = await listUserCustomDomains(params.uid).catch(() => []);
  const batch = writeBatch(db);
  batch.delete(doc(db, 'usernames', params.oldUsername));
  batch.set(doc(db, 'usernames', next), {
    uid: params.uid,
    username: next,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'profiles', params.uid), {
    username: next,
    updatedAt: serverTimestamp(),
  });
  const updatedHistory = [params.oldUsername, ...params.currentHistory].slice(0, 20);
  batch.update(doc(db, 'users', params.uid, 'private', 'account'), {
    usernameHistory: updatedHistory,
    updatedAt: serverTimestamp(),
  });
  for (const dom of userDomains) {
    batch.update(doc(db, 'customDomains', dom.domain), {
      username: next,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    if (params.authHeaders && userDomains.length > 0) {
      await fetch('/api/domains/sync-username', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...params.authHeaders,
        },
        body: JSON.stringify({ username: next }),
      }).catch(() => undefined);
    }
    return next;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `usernames/${next}`);
  }
}

export async function getProfileByUsernameOrAlias(slug: string): Promise<PublicProfile | null> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized || !/^[a-z0-9_-]{1,32}$/.test(normalized)) return null;

  try {
    const usernameSnap = await getDoc(doc(db, 'usernames', normalized));
    if (usernameSnap.exists()) {
      const uid = usernameSnap.data().uid as string;
      const profileSnap = await getDoc(doc(db, 'profiles', uid));
      if (profileSnap.exists()) {
        return normalizePublicProfile(profileSnap.data() as PublicProfile);
      }
    }

    const aliasQuery = query(
      collection(db, 'profiles'),
      where('alias', '==', normalized),
      where('isPublic', '==', true),
      where('isSuspended', '==', false),
      limit(1)
    );
    const aliasSnap = await getDocs(aliasQuery);
    if (!aliasSnap.empty) {
      return normalizePublicProfile(aliasSnap.docs[0].data() as PublicProfile);
    }
    return null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `usernames/${normalized}`);
  }
}

export async function updatePublicProfile(
  uid: string,
  updates: Partial<
    Pick<
      PublicProfile,
      | 'alias'
      | 'displayName'
      | 'bio'
      | 'pronouns'
      | 'location'
      | 'statusMessage'
      | 'avatarUrl'
      | 'bannerUrl'
      | 'layout'
      | 'appearance'
      | 'effects'
      | 'music'
      | 'socialLinks'
      | 'customButtons'
      | 'secondTab'
      | 'discordConnection'
      | 'metadata'
      | 'hiddenBadges'
      | 'isPublic'
      | 'allowIndexing'
    >
  >
): Promise<void> {
  const path = `profiles/${uid}`;
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

function getDeviceCategory(): 'desktop' | 'mobile' | 'tablet' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(ua)) return 'tablet';
  if (/mobi|android|iphone|ipod/.test(ua)) return 'mobile';
  return 'desktop';
}

function getReferrerCategory(): AnalyticsEventRecord['referrerCategory'] {
  if (typeof document === 'undefined' || !document.referrer) return 'direct';
  const ref = document.referrer.toLowerCase();
  if (ref.includes('discord')) return 'discord';
  if (ref.includes('twitter.com') || ref.includes('x.com') || ref.includes('t.co')) return 'x';
  if (ref.includes('youtube.com') || ref.includes('youtu.be')) return 'youtube';
  if (ref.includes('github.com')) return 'github';
  if (ref.includes('google.') || ref.includes('bing.') || ref.includes('duckduckgo.')) return 'search';
  return 'other';
}

export async function recordProfileView(profileUid: string): Promise<void> {
  const sessionKey = `void_viewed_${profileUid}`;
  if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(sessionKey)) {
    return;
  }
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem(sessionKey, '1');
  }

  const eventId = createClientId();
  const dayKey = new Date().toISOString().slice(0, 10);
  try {
    await updateDoc(doc(db, 'profiles', profileUid), {
      viewsCount: increment(1),
    });
    await setDoc(doc(db, 'analyticsEvents', eventId), {
      id: eventId,
      profileUid,
      eventType: 'view',
      referrerCategory: getReferrerCategory(),
      deviceCategory: getDeviceCategory(),
      dayKey,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking telemetry
  }
}

export async function recordLinkClick(profileUid: string, linkId: string): Promise<void> {
  const eventId = createClientId();
  const dayKey = new Date().toISOString().slice(0, 10);
  try {
    await updateDoc(doc(db, 'profiles', profileUid), {
      clicksCount: increment(1),
    });
    await setDoc(doc(db, 'analyticsEvents', eventId), {
      id: eventId,
      profileUid,
      eventType: 'click',
      linkId: linkId.slice(0, 64),
      referrerCategory: getReferrerCategory(),
      deviceCategory: getDeviceCategory(),
      dayKey,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking telemetry
  }
}

export async function getAnalyticsEvents(profileUid: string): Promise<AnalyticsEventRecord[]> {
  const path = 'analyticsEvents';
  try {
    const q = query(
      collection(db, 'analyticsEvents'),
      where('profileUid', '==', profileUid),
      limit(500)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as AnalyticsEventRecord)
      .sort((a, b) => getCreatedAtMillis(b.createdAt) - getCreatedAtMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function getLeaderboardProfiles(maxCount = 40): Promise<PublicProfile[]> {
  const path = 'profiles';
  try {
    const q = query(
      collection(db, 'profiles'),
      where('isPublic', '==', true),
      where('isSuspended', '==', false),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => normalizePublicProfile(d.data() as PublicProfile))
      .sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))
      .slice(0, maxCount);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function getPlatformStats(): Promise<{
  publicProfilesCount: number;
  totalViews: number;
}> {
  try {
    const profiles = await getLeaderboardProfiles(100);
    const totalViews = profiles.reduce((acc, p) => acc + (p.viewsCount || 0), 0);
    return { publicProfilesCount: profiles.length, totalViews };
  } catch {
    return { publicProfilesCount: 0, totalViews: 0 };
  }
}

export async function uploadHostedFile(params: {
  idToken: string;
  authHeaders?: Record<string, string>;
  uid: string;
  file: File;
  visibility: 'public' | 'private';
  onProgress?: (pct: number) => void;
  signal?: AbortSignal;
}): Promise<MediaFileRecord> {
  if (params.signal?.aborted) {
    throw new DOMException('Upload cancelled', 'AbortError');
  }

  const formData = new FormData();
  formData.append('file', params.file);

  const headers = params.authHeaders || {
    Authorization: `Bearer ${params.idToken}`,
  };

  params.onProgress?.(2);

  const payload = await new Promise<{
    storedName: string;
    url: string;
    mimeType: string;
    category: 'image' | 'video' | 'audio' | 'font';
    sizeBytes: number;
  }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/files/upload');

    for (const [k, v] of Object.entries(headers)) {
      if (v) xhr.setRequestHeader(k, v);
    }

    const onAbortSignal = () => {
      xhr.abort();
    };
    params.signal?.addEventListener('abort', onAbortSignal, { once: true });

    const cleanup = () => {
      params.signal?.removeEventListener('abort', onAbortSignal);
    };

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        const pct = Math.min(88, Math.max(4, Math.round((ev.loaded / ev.total) * 88)));
        params.onProgress?.(pct);
      }
    };

    xhr.onabort = () => {
      cleanup();
      reject(new DOMException('Upload cancelled', 'AbortError'));
    };

    xhr.onerror = () => {
      cleanup();
      reject(new Error('Network error during upload. Check your connection and retry.'));
    };

    xhr.onload = () => {
      cleanup();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(xhr.responseText || '{}') as Record<string, unknown>;
      } catch {
        parsed = {};
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        const msg =
          typeof parsed.error === 'string' && parsed.error
            ? parsed.error
            : xhr.status === 413
            ? 'File exceeds the 50 MB upload limit.'
            : 'File upload rejected.';
        reject(new Error(msg));
        return;
      }
      resolve(
        parsed as {
          storedName: string;
          url: string;
          mimeType: string;
          category: 'image' | 'video' | 'audio' | 'font';
          sizeBytes: number;
        }
      );
    };

    xhr.send(formData);
  });

  if (params.signal?.aborted) {
    throw new DOMException('Upload cancelled', 'AbortError');
  }

  params.onProgress?.(94);

  const fileId = createClientId();
  const record: MediaFileRecord = {
    id: fileId,
    ownerUid: params.uid,
    fileName: params.file.name.slice(0, 180) || payload.storedName,
    storedName: payload.storedName,
    mimeType: payload.mimeType,
    category: payload.category,
    sizeBytes: payload.sizeBytes,
    url: payload.url,
    visibility: params.visibility,
    moderationStatus: 'active',
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'mediaFiles', fileId), record);
    params.onProgress?.(100);
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `mediaFiles/${fileId}`);
  }
}

export async function listUserFiles(uid: string): Promise<MediaFileRecord[]> {
  try {
    const q = query(
      collection(db, 'mediaFiles'),
      where('ownerUid', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as MediaFileRecord)
      .sort((a, b) => getCreatedAtMillis(b.createdAt) - getCreatedAtMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'mediaFiles');
  }
}

export async function updateMediaFileMetadata(
  fileId: string,
  updates: { fileName?: string; visibility?: 'public' | 'private' }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'mediaFiles', fileId), updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `mediaFiles/${fileId}`);
  }
}

export async function deleteHostedFile(
  idTokenOrHeaders: string | Record<string, string>,
  file: MediaFileRecord
): Promise<void> {
  const headers =
    typeof idTokenOrHeaders === 'string'
      ? { Authorization: `Bearer ${idTokenOrHeaders}` }
      : idTokenOrHeaders;
  const res = await fetch(`/api/files/${encodeURIComponent(file.storedName)}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok && res.status !== 404) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Unable to delete hosted file.');
  }
  try {
    await deleteDoc(doc(db, 'mediaFiles', file.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `mediaFiles/${file.id}`);
  }
}

export async function redeemPremiumCode(uid: string, rawCode: string): Promise<void> {
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,64}$/.test(code)) {
    throw new Error('Invalid code format.');
  }

  const codeSnap = await getDoc(doc(db, 'redeemCodes', code));
  if (!codeSnap.exists()) {
    throw new Error('Redeem code does not exist.');
  }
  const codeData = codeSnap.data() as RedeemCodeRecord;
  if (!codeData.active || codeData.usedCount >= codeData.maxUses) {
    throw new Error('This redeem code has expired or reached its usage limit.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'redeemCodes', code), {
    usedCount: increment(1),
  });
  batch.update(doc(db, 'users', uid, 'private', 'account'), {
    membershipTier: 'premium',
    redeemedCode: code,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `redeemCodes/${code}`);
  }
}

export async function updateAccountSecurityPrefs(
  uid: string,
  updates: Partial<
    Pick<
      UserPrivateAccount,
      | 'twoFactorEnabled'
      | 'totpSecret'
      | 'recoveryCodeHashes'
      | 'recoveryEmail'
      | 'sessionInvalidatedBefore'
      | 'discordId'
    >
  >
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'account'), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/private/account`);
  }
}

// --- Active Session Management ---

export async function registerOrTouchSession(params: {
  uid: string;
  sessionId: string;
  deviceLabel: string;
  userAgentSummary: string;
}): Promise<void> {
  const ref = doc(db, 'users', params.uid, 'sessions', params.sessionId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        active: true,
        lastActiveAt: Date.now(),
        deviceLabel: params.deviceLabel.slice(0, 120),
        userAgentSummary: params.userAgentSummary.slice(0, 200),
      });
    } else {
      await setDoc(ref, {
        id: params.sessionId,
        uid: params.uid,
        deviceLabel: params.deviceLabel.slice(0, 120),
        userAgentSummary: params.userAgentSummary.slice(0, 200),
        active: true,
        lastActiveAt: Date.now(),
        createdAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking session tracking
  }
}

export async function listUserSessions(uid: string): Promise<UserSessionRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'sessions'), limit(30)));
    return snap.docs
      .map((d) => d.data() as UserSessionRecord)
      .sort((a, b) => (b.lastActiveAt || 0) - (a.lastActiveAt || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/sessions`);
  }
}

export async function revokeUserSession(uid: string, sessionId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'sessions', sessionId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/sessions/${sessionId}`);
  }
}

export async function revokeAllOtherSessions(
  uid: string,
  currentSessionId: string,
  authHeaders?: Record<string, string>
): Promise<{ sessionProof?: string; twoFactorProof?: string }> {
  const now = Date.now();
  let serverProofs: { sessionProof?: string; twoFactorProof?: string } = {};
  if (authHeaders && Object.keys(authHeaders).length > 0) {
    const res = await fetch('/api/sessions/revoke-all', {
      method: 'POST',
      headers: authHeaders,
    });
    const body = (await res.json().catch(() => ({}))) as {
      sessionProof?: string;
      twoFactorProof?: string;
      error?: string;
    };
    if (!res.ok) {
      throw new Error(body.error || 'Unable to revoke server-side sessions.');
    }
    serverProofs = {
      sessionProof: body.sessionProof,
      twoFactorProof: body.twoFactorProof,
    };
  }
  try {
    await updateAccountSecurityPrefs(uid, { sessionInvalidatedBefore: now });
    const sessions = await listUserSessions(uid);
    const batch = writeBatch(db);
    for (const s of sessions) {
      if (s.id !== currentSessionId) {
        batch.delete(doc(db, 'users', uid, 'sessions', s.id));
      }
    }
    await batch.commit();
    return serverProofs;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/sessions`);
  }
}

// --- Community Theme Marketplace ---

export async function listPublicCommunityThemes(): Promise<CommunityThemeRecord[]> {
  try {
    const q = query(
      collection(db, 'communityThemes'),
      where('isPublic', '==', true),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CommunityThemeRecord)
      .sort((a, b) => (b.usesCount || 0) - (a.usesCount || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'communityThemes');
  }
}

export async function publishCommunityTheme(params: {
  authorUid: string;
  authorUsername: string;
  title: string;
  description: string;
  layout: ProfileLayoutId;
  appearance: AppearanceConfig;
  effects: EffectsConfig;
  previewImageUrl?: string;
  tags: string[];
}): Promise<CommunityThemeRecord> {
  const themeId = createClientId();
  const record: CommunityThemeRecord = {
    id: themeId,
    authorUid: params.authorUid,
    authorUsername: params.authorUsername,
    title: params.title.trim().slice(0, 64) || 'Untitled Theme',
    description: params.description.trim().slice(0, 240),
    layout: params.layout,
    appearance: params.appearance,
    effects: params.effects,
    previewImageUrl: (params.previewImageUrl || '').slice(0, 500),
    tags: params.tags.map((t) => t.trim().toLowerCase().slice(0, 24)).filter(Boolean).slice(0, 8),
    isPublic: true,
    usesCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'communityThemes', themeId), record);
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `communityThemes/${themeId}`);
  }
}

export async function incrementCommunityThemeUses(themeId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'communityThemes', themeId), {
      usesCount: increment(1),
    });
  } catch {
    // Non-blocking counter
  }
}

export async function deleteCommunityTheme(themeId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'communityThemes', themeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `communityThemes/${themeId}`);
  }
}

// --- Custom Domain Management ---

export async function listUserCustomDomains(uid: string): Promise<CustomDomainRecord[]> {
  try {
    const q = query(
      collection(db, 'customDomains'),
      where('ownerUid', '==', uid),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CustomDomainRecord)
      .sort((a, b) => getCreatedAtMillis(b.createdAt) - getCreatedAtMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'customDomains');
  }
}

export async function registerCustomDomain(params: {
  domain: string;
  ownerUid: string;
  username: string;
}): Promise<CustomDomainRecord> {
  const cleanDomain = params.domain.trim().toLowerCase().replace(/\.$/, '');
  const txtToken = `void_${createClientId().slice(0, 20)}`;
  const record: CustomDomainRecord = {
    domain: cleanDomain,
    ownerUid: params.ownerUid,
    username: params.username,
    txtToken,
    verified: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'customDomains', cleanDomain), record);
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `customDomains/${cleanDomain}`);
  }
}

export async function markCustomDomainVerified(
  domain: string,
  verificationProof: string,
  verifiedAt: number
): Promise<void> {
  try {
    await updateDoc(doc(db, 'customDomains', domain), {
      verified: true,
      verificationProof,
      verifiedAt,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `customDomains/${domain}`);
  }
}

export async function removeCustomDomain(
  domain: string,
  authHeaders?: Record<string, string>
): Promise<void> {
  if (authHeaders && Object.keys(authHeaders).length > 0) {
    const res = await fetch(`/api/domains/${encodeURIComponent(domain)}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    if (!res.ok && res.status !== 404) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || 'Unable to remove custom domain routing.');
    }
  }
  try {
    await deleteDoc(doc(db, 'customDomains', domain));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `customDomains/${domain}`);
  }
}

// --- Notification Center ---

export async function listUserNotifications(uid: string): Promise<NotificationRecord[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('uid', '==', uid),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as NotificationRecord)
      .sort((a, b) => getCreatedAtMillis(b.createdAt) - getCreatedAtMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notifications');
  }
}

export async function createUserNotification(params: {
  uid: string;
  title: string;
  body: string;
  category: NotificationRecord['category'];
  actionUrl?: string;
}): Promise<void> {
  const id = createClientId();
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      uid: params.uid,
      title: params.title.slice(0, 100),
      body: params.body.slice(0, 300),
      category: params.category,
      read: false,
      ...(params.actionUrl ? { actionUrl: params.actionUrl.slice(0, 120) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking notification
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function markAllNotificationsRead(uid: string): Promise<void> {
  try {
    const items = await listUserNotifications(uid);
    const unread = items.filter((n) => !n.read);
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    for (const item of unread) {
      batch.update(doc(db, 'notifications', item.id), { read: true });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'notifications');
  }
}

export async function deleteUserAccountData(uid: string, username: string): Promise<void> {
  const batch = writeBatch(db);
  if (username) {
    batch.delete(doc(db, 'usernames', username));
  }
  batch.delete(doc(db, 'profiles', uid));
  batch.delete(doc(db, 'users', uid, 'private', 'account'));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `profiles/${uid}`);
  }
}

export async function submitSafetyReport(params: {
  reporterUid: string;
  targetType: SafetyReportRecord['targetType'];
  targetId: string;
  reason: string;
  details: string;
}): Promise<void> {
  const reportId = createClientId();
  try {
    await setDoc(doc(db, 'reports', reportId), {
      id: reportId,
      reporterUid: params.reporterUid || 'anonymous',
      targetType: params.targetType,
      targetId: params.targetId.trim().slice(0, 128),
      reason: params.reason.trim().slice(0, 120),
      details: params.details.trim().slice(0, 1000),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
  }
}

export async function getPlatformSettings(): Promise<PlatformSettings> {
  try {
    const snap = await getDoc(doc(db, 'platformSettings', 'global'));
    if (snap.exists()) {
      return snap.data() as PlatformSettings;
    }
    return DEFAULT_PLATFORM_SETTINGS;
  } catch {
    return DEFAULT_PLATFORM_SETTINGS;
  }
}

// --- Admin Operations ---

export async function writeAuditLog(params: {
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
}): Promise<void> {
  const logId = createClientId();
  try {
    await setDoc(doc(db, 'auditLogs', logId), {
      id: logId,
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      details: params.details.slice(0, 600),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `auditLogs/${logId}`);
  }
}

export async function adminListAllProfiles(): Promise<PublicProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'profiles'), orderBy('uidNumber', 'asc'), limit(200)));
    return snap.docs.map((d) => d.data() as PublicProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'profiles');
  }
}

export async function adminToggleSuspendProfile(
  actor: { uid: string; email: string },
  targetUid: string,
  suspend: boolean,
  reason: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'profiles', targetUid), {
      isSuspended: suspend,
      suspensionReason: suspend ? reason.slice(0, 300) : '',
      updatedAt: serverTimestamp(),
    });
    await createUserNotification({
      uid: targetUid,
      title: suspend ? 'Profile Suspended by Moderation' : 'Profile Restriction Lifted',
      body: suspend
        ? `Reason: ${reason || 'Community guidelines violation'}. You may submit an appeal at /report.`
        : 'Your profile has been restored and is publicly visible again.',
      category: 'moderation',
      actionUrl: '/report?type=appeal',
    });
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: suspend ? 'SUSPEND_PROFILE' : 'UNSUSPEND_PROFILE',
      targetType: 'profile',
      targetId: targetUid,
      details: suspend ? `Suspended: ${reason}` : 'Restored profile',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `profiles/${targetUid}`);
  }
}

export async function adminSetProfileBadges(
  actor: { uid: string; email: string },
  targetUid: string,
  badges: BadgeId[]
): Promise<void> {
  try {
    await updateDoc(doc(db, 'profiles', targetUid), {
      earnedBadges: badges.slice(0, 15),
      updatedAt: serverTimestamp(),
    });
    await createUserNotification({
      uid: targetUid,
      title: 'Profile Badges Updated',
      body: `Active badges updated: ${badges.length > 0 ? badges.join(', ') : 'none'}.`,
      category: 'badge',
      actionUrl: '/dashboard/badges',
    });
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'UPDATE_BADGES',
      targetType: 'profile',
      targetId: targetUid,
      details: `Assigned badges: ${badges.join(', ') || 'none'}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `profiles/${targetUid}`);
  }
}

export async function adminSetUserMembershipAndRole(
  actor: { uid: string; email: string },
  targetUid: string,
  targetEmail: string,
  updates: { membershipTier?: 'free' | 'premium'; role?: UserRole }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid, 'private', 'account'), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    if (updates.role) {
      if (updates.role === 'user') {
        await deleteDoc(doc(db, 'admins', targetUid)).catch(() => undefined);
      } else {
        await setDoc(doc(db, 'admins', targetUid), {
          uid: targetUid,
          email: targetEmail,
          role: updates.role,
          grantedBy: actor.uid,
          createdAt: serverTimestamp(),
        });
      }
    }
    if (updates.membershipTier === 'premium') {
      await createUserNotification({
        uid: targetUid,
        title: 'Premium Membership Activated',
        body: 'All Premium layouts, custom fonts, and expanded media quotas are now unlocked on your account.',
        category: 'premium',
        actionUrl: '/dashboard/premium',
      });
    }
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'UPDATE_ENTITLEMENTS',
      targetType: 'user',
      targetId: targetUid,
      details: JSON.stringify(updates),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}/private/account`);
  }
}

export async function adminListReports(): Promise<SafetyReportRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(150)));
    return snap.docs.map((d) => d.data() as SafetyReportRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reports');
  }
}

export async function adminUpdateReportStatus(
  actor: { uid: string; email: string },
  reportId: string,
  status: SafetyReportRecord['status'],
  resolutionNote: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      resolutionNote: resolutionNote.slice(0, 500),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'UPDATE_REPORT',
      targetType: 'report',
      targetId: reportId,
      details: `${status}: ${resolutionNote}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function adminListAllMediaFiles(): Promise<MediaFileRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'mediaFiles'), orderBy('createdAt', 'desc'), limit(150)));
    return snap.docs.map((d) => d.data() as MediaFileRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'mediaFiles');
  }
}

export async function adminModerateFile(
  actor: { uid: string; email: string },
  fileId: string,
  moderationStatus: MediaFileRecord['moderationStatus']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'mediaFiles', fileId), { moderationStatus });
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'MODERATE_FILE',
      targetType: 'mediaFile',
      targetId: fileId,
      details: `Set status to ${moderationStatus}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `mediaFiles/${fileId}`);
  }
}

export async function adminListAllCommunityThemes(): Promise<CommunityThemeRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'communityThemes'), orderBy('createdAt', 'desc'), limit(150)));
    return snap.docs.map((d) => d.data() as CommunityThemeRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'communityThemes');
  }
}

export async function adminModerateCommunityTheme(
  actor: { uid: string; email: string },
  theme: CommunityThemeRecord,
  isPublic: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'communityThemes', theme.id), {
      isPublic,
      updatedAt: serverTimestamp(),
    });
    await createUserNotification({
      uid: theme.authorUid,
      title: isPublic ? 'Community Theme Restored' : 'Community Theme Hidden',
      body: isPublic
        ? `Your theme "${theme.title}" is visible in the Community Marketplace again.`
        : `Your theme "${theme.title}" was hidden from public listing by moderation.`,
      category: 'moderation',
      actionUrl: '/dashboard/templates',
    });
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: isPublic ? 'RESTORE_COMMUNITY_THEME' : 'HIDE_COMMUNITY_THEME',
      targetType: 'communityTheme',
      targetId: theme.id,
      details: `${isPublic ? 'Published' : 'Hidden'} theme "${theme.title}" by @${theme.authorUsername}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `communityThemes/${theme.id}`);
  }
}

export async function adminDeleteCommunityTheme(
  actor: { uid: string; email: string },
  theme: CommunityThemeRecord
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'communityThemes', theme.id));
    await createUserNotification({
      uid: theme.authorUid,
      title: 'Community Theme Removed',
      body: `Your theme "${theme.title}" was removed from the Community Marketplace by moderation.`,
      category: 'moderation',
      actionUrl: '/dashboard/templates',
    });
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'DELETE_COMMUNITY_THEME',
      targetType: 'communityTheme',
      targetId: theme.id,
      details: `Deleted theme "${theme.title}" by @${theme.authorUsername}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `communityThemes/${theme.id}`);
  }
}

export async function adminListRedeemCodes(): Promise<RedeemCodeRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'redeemCodes'), orderBy('createdAt', 'desc'), limit(100)));
    return snap.docs.map((d) => d.data() as RedeemCodeRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'redeemCodes');
  }
}

export async function adminCreateRedeemCode(
  actor: { uid: string; email: string },
  codeRaw: string,
  maxUses: number
): Promise<void> {
  const code = codeRaw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!code || code.length < 4) throw new Error('Code must be at least 4 alphanumeric characters.');
  try {
    await setDoc(doc(db, 'redeemCodes', code), {
      code,
      tier: 'premium',
      maxUses: Math.max(1, Math.min(10000, maxUses)),
      usedCount: 0,
      active: true,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'CREATE_REDEEM_CODE',
      targetType: 'redeemCode',
      targetId: code,
      details: `Max uses: ${maxUses}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `redeemCodes/${code}`);
  }
}

export async function adminToggleRedeemCode(
  actor: { uid: string; email: string },
  code: string,
  active: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'redeemCodes', code), { active });
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'TOGGLE_REDEEM_CODE',
      targetType: 'redeemCode',
      targetId: code,
      details: `Active: ${active}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `redeemCodes/${code}`);
  }
}

export async function adminListAuditLogs(): Promise<AuditLogRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(150)));
    return snap.docs.map((d) => d.data() as AuditLogRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'auditLogs');
  }
}

export async function adminUpdatePlatformSettings(
  actor: { uid: string; email: string },
  settings: PlatformSettings
): Promise<void> {
  try {
    await setDoc(doc(db, 'platformSettings', 'global'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'UPDATE_PLATFORM_SETTINGS',
      targetType: 'platformSettings',
      targetId: 'global',
      details: JSON.stringify(settings),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'platformSettings/global');
  }
}
