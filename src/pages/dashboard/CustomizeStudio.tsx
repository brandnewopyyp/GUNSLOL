import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Monitor,
  Music2,
  Pause,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  Repeat,
  RotateCcw,
  Save,
  Share2,
  Shuffle,
  Smartphone,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ProfileRenderer } from '../../components/profile/ProfileRenderer';
import { AvatarCropModal } from '../../components/studio/AvatarCropModal';
import { UploadDropzone } from '../../components/studio/UploadDropzone';
import { extractAudioMetadata, formatDuration } from '../../lib/audioMetadata';
import { Link } from 'react-router-dom';
import {
  AVATAR_EFFECTS,
  CURSOR_PRESETS,
  DEFAULT_APPEARANCE,
  DEFAULT_DISCORD,
  DEFAULT_EFFECTS,
  DEFAULT_METADATA,
  DEFAULT_MUSIC,
  DEFAULT_PLATFORM_SETTINGS,
  DEFAULT_SECOND_TAB,
  isSafeExternalUrl,
  parseThemeShareCode,
  PRESET_IMAGES,
  PROFILE_FONTS,
  serializeThemeShareCode,
} from '../../lib/constants';
import {
  getPlatformSettings,
  listUserFiles,
  updatePublicProfile,
  uploadHostedFile,
} from '../../lib/voidService';
import {
  MediaFileRecord,
  ParticleEffectType,
  PlatformSettings,
  PublicProfile,
} from '../../types/void';

type EditorTab = 'info' | 'appearance' | 'effects' | 'music' | 'theme';

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const AVATAR_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif']);
const BG_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'mp4', 'webm']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'm4a']);

function getFileExtension(name: string): string {
  const parts = name.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function CustomizeStudio() {
  const { profile, isPremium, getProtectedHeaders } = useAuth();
  const [draft, setDraft] = useState<PublicProfile | null>(null);
  const draftRef = useRef<PublicProfile | null>(null);
  const [history, setHistory] = useState<PublicProfile[]>([]);
  const [redoStack, setRedoStack] = useState<PublicProfile[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState('');

  const [userFiles, setUserFiles] = useState<MediaFileRecord[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [tab, setTab] = useState<EditorTab>('info');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [fullscreen, setFullscreen] = useState(false);

  // Direct avatar upload & crop state
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const avatarAbortRef = useRef<AbortController | null>(null);
  const [avatarDragOver, setAvatarDragOver] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarProgress, setAvatarProgress] = useState(0);
  const [avatarError, setAvatarError] = useState('');
  const [showManualAvatarUrl, setShowManualAvatarUrl] = useState(false);

  // Direct background upload state
  const bgAbortRef = useRef<AbortController | null>(null);
  const lastBgFileRef = useRef<File | null>(null);
  const [bgUploading, setBgUploading] = useState(false);
  const [bgProgress, setBgProgress] = useState(0);
  const [bgActiveName, setBgActiveName] = useState('');
  const [bgError, setBgError] = useState('');
  const [showManualBgUrl, setShowManualBgUrl] = useState(false);

  // Direct music multi-upload & studio preview player state
  const musicAbortRef = useRef<AbortController | null>(null);
  const lastMusicQueueRef = useRef<File[]>([]);
  const replaceTrackTargetRef = useRef<string | null>(null);
  const replaceTrackInputRef = useRef<HTMLInputElement | null>(null);
  const studioAudioRef = useRef<HTMLAudioElement | null>(null);
  const [musicUploading, setMusicUploading] = useState(false);
  const [musicProgress, setMusicProgress] = useState(0);
  const [musicActiveName, setMusicActiveName] = useState('');
  const [musicQueueStatus, setMusicQueueStatus] = useState('');
  const [musicError, setMusicError] = useState('');
  const [showManualAudioUrl, setShowManualAudioUrl] = useState(false);
  const [studioPlayingId, setStudioPlayingId] = useState<string | null>(null);

  // Sub-modals
  const [showTypewriterModal, setShowTypewriterModal] = useState(false);
  const [typewriterInput, setTypewriterInput] = useState('');
  const [showFontModal, setShowFontModal] = useState(false);
  const [fontUploading, setFontUploading] = useState(false);
  const [showSecondTabModal, setShowSecondTabModal] = useState(false);

  // Playlist draft inputs (advanced manual entry)
  const [newTrackTitle, setNewTrackTitle] = useState('');
  const [newTrackArtist, setNewTrackArtist] = useState('');
  const [newTrackUrl, setNewTrackUrl] = useState('');

  // Theme Share Code import/copy
  const [shareCodeCopied, setShareCodeCopied] = useState(false);
  const [shareCodeInput, setShareCodeInput] = useState('');

  useEffect(() => {
    if (profile && !draft) {
      const initial = structuredClone(profile);
      draftRef.current = initial;
      setDraft(initial);
    }
  }, [profile, draft]);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    if (!profile) return;
    Promise.all([listUserFiles(profile.uid), getPlatformSettings()])
      .then(([files, settings]) => {
        setUserFiles(files);
        setPlatformSettings(settings);
      })
      .catch(() => undefined);
  }, [profile]);

  useEffect(() => {
    if (studioAudioRef.current && draft) {
      studioAudioRef.current.volume = Math.max(0, Math.min(1, (draft.music.volume ?? 65) / 100));
    }
  }, [draft?.music.volume]);

  useEffect(() => {
    return () => {
      avatarAbortRef.current?.abort();
      bgAbortRef.current?.abort();
      musicAbortRef.current?.abort();
    };
  }, []);

  // Warn before closing with unsaved changes
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const totalUsedBytes = useMemo(
    () => userFiles.reduce((acc, f) => acc + (f.sizeBytes || 0), 0),
    [userFiles]
  );
  const storageLimitMb = isPremium
    ? platformSettings.premiumStorageLimitMb
    : platformSettings.freeStorageLimitMb;
  const storageLimitBytes = storageLimitMb * 1024 * 1024;

  if (!draft || !profile) return null;

  const commitChange = (updater: (prev: PublicProfile) => PublicProfile) => {
    const current = draftRef.current;
    if (!current) return;
    const next = updater(current);
    draftRef.current = next;
    setHistory((h) => [...h.slice(-24), current]);
    setRedoStack([]);
    setDraft(next);
    setDirty(true);
    setSavedNotice(false);
  };

  const validateUploadCandidate = (
    file: File,
    allowedExts: Set<string>,
    allowedLabel: string,
    extraUsedBytes = 0
  ): string | null => {
    const ext = getFileExtension(file.name);
    if (!allowedExts.has(ext)) {
      return `Unsupported format ".${ext || 'unknown'}". Allowed formats: ${allowedLabel}.`;
    }
    if (file.size <= 0) {
      return 'Selected file is empty.';
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return `"${file.name}" exceeds the 50 MB per-file upload limit.`;
    }
    if (totalUsedBytes + extraUsedBytes + file.size > storageLimitBytes) {
      return `Storage quota exceeded (${storageLimitMb} MB limit). Remove unused hosted files or upgrade to Premium.`;
    }
    return null;
  };

  const handleAvatarFileChosen = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setAvatarError('');
    const validationErr = validateUploadCandidate(
      file,
      AVATAR_EXTS,
      'PNG, JPG, JPEG, WEBP, or GIF'
    );
    if (validationErr) {
      setAvatarError(validationErr);
      return;
    }
    setCropFile(file);
    setCropOpen(true);
  };

  const handleConfirmAvatarUpload = async (preparedFile: File) => {
    setAvatarError('');
    const validationErr = validateUploadCandidate(
      preparedFile,
      AVATAR_EXTS,
      'PNG, JPG, JPEG, WEBP, or GIF'
    );
    if (validationErr) {
      setAvatarError(validationErr);
      return;
    }

    avatarAbortRef.current?.abort();
    const controller = new AbortController();
    avatarAbortRef.current = controller;

    setAvatarUploading(true);
    setAvatarProgress(4);
    try {
      const headers = await getProtectedHeaders();
      if (!headers.Authorization) throw new Error('Please sign in again to upload media.');
      const uploaded = await uploadHostedFile({
        idToken: '',
        authHeaders: headers,
        uid: profile.uid,
        file: preparedFile,
        visibility: 'public',
        onProgress: setAvatarProgress,
        signal: controller.signal,
      });
      setUserFiles((prev) => [uploaded, ...prev]);
      commitChange((p) => ({
        ...p,
        avatarUrl: uploaded.url,
      }));
      setCropOpen(false);
      setCropFile(null);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setAvatarError('Avatar upload cancelled.');
      } else {
        setAvatarError(err instanceof Error ? err.message : 'Avatar upload failed.');
      }
    } finally {
      setAvatarUploading(false);
      setAvatarProgress(0);
      avatarAbortRef.current = null;
    }
  };

  const uploadBackgroundFile = async (file: File) => {
    setBgError('');
    const validationErr = validateUploadCandidate(
      file,
      BG_EXTS,
      'PNG, JPG, WEBP, GIF, MP4, or WEBM'
    );
    if (validationErr) {
      setBgError(validationErr);
      return;
    }

    lastBgFileRef.current = file;
    bgAbortRef.current?.abort();
    const controller = new AbortController();
    bgAbortRef.current = controller;

    setBgUploading(true);
    setBgProgress(4);
    setBgActiveName(file.name);
    try {
      const headers = await getProtectedHeaders();
      if (!headers.Authorization) throw new Error('Please sign in again to upload media.');
      const uploaded = await uploadHostedFile({
        idToken: '',
        authHeaders: headers,
        uid: profile.uid,
        file,
        visibility: 'public',
        onProgress: setBgProgress,
        signal: controller.signal,
      });
      setUserFiles((prev) => [uploaded, ...prev]);
      commitChange((p) => ({
        ...p,
        appearance: {
          ...p.appearance,
          backgroundImageUrl: uploaded.category === 'video' ? '' : uploaded.url,
          backgroundVideoUrl: uploaded.category === 'video' ? uploaded.url : '',
        },
      }));
      lastBgFileRef.current = null;
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setBgError('Background upload cancelled. You can retry anytime.');
      } else {
        setBgError(err instanceof Error ? err.message : 'Background upload failed.');
      }
    } finally {
      setBgUploading(false);
      setBgProgress(0);
      setBgActiveName('');
      bgAbortRef.current = null;
    }
  };

  const handleBackgroundFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    void uploadBackgroundFile(files[0]);
  };

  const uploadMusicFilesQueue = async (filesToUpload: File[]) => {
    if (filesToUpload.length === 0) return;
    setMusicError('');

    let extraBytes = 0;
    for (const f of filesToUpload) {
      const validationErr = validateUploadCandidate(
        f,
        AUDIO_EXTS,
        'MP3, WAV, OGG, or M4A',
        extraBytes
      );
      if (validationErr) {
        setMusicError(validationErr);
        return;
      }
      extraBytes += f.size;
    }

    lastMusicQueueRef.current = filesToUpload;
    musicAbortRef.current?.abort();
    const controller = new AbortController();
    musicAbortRef.current = controller;

    setMusicUploading(true);
    try {
      const headers = await getProtectedHeaders();
      if (!headers.Authorization) throw new Error('Please sign in again to upload audio.');

      const failedFiles: File[] = [];
      for (let i = 0; i < filesToUpload.length; i += 1) {
        if (controller.signal.aborted) {
          failedFiles.push(...filesToUpload.slice(i));
          break;
        }
        const file = filesToUpload[i];
        setMusicActiveName(file.name);
        setMusicQueueStatus(`Track ${i + 1} of ${filesToUpload.length}`);
        setMusicProgress(4);

        const meta = await extractAudioMetadata(
          file,
          draftRef.current?.displayName || profile.username
        );

        try {
          const uploaded = await uploadHostedFile({
            idToken: '',
            authHeaders: headers,
            uid: profile.uid,
            file,
            visibility: 'public',
            onProgress: setMusicProgress,
            signal: controller.signal,
          });
          setUserFiles((prev) => [uploaded, ...prev]);

          const newTrack = {
            id: `trk_${Date.now().toString(36)}_${i}`,
            title: meta.title,
            artist: meta.artist,
            url: uploaded.url,
            artworkUrl:
              draftRef.current?.music.artworkUrl ||
              draftRef.current?.avatarUrl ||
              '',
            durationSec: meta.durationSec,
          };

          commitChange((p) => ({
            ...p,
            music: {
              ...p.music,
              enabled: true,
              playlist: [...(p.music.playlist || []), newTrack].slice(0, 20),
            },
          }));
        } catch (err) {
          failedFiles.push(...filesToUpload.slice(i));
          if ((err as Error)?.name === 'AbortError') {
            setMusicError('Audio upload cancelled.');
          } else {
            setMusicError(err instanceof Error ? err.message : `Failed to upload ${file.name}.`);
          }
          break;
        }
      }

      lastMusicQueueRef.current = failedFiles;
    } finally {
      setMusicUploading(false);
      setMusicProgress(0);
      setMusicActiveName('');
      setMusicQueueStatus('');
      musicAbortRef.current = null;
    }
  };

  const handleReplaceTrackFile = async (trackId: string, file: File) => {
    setMusicError('');
    const validationErr = validateUploadCandidate(file, AUDIO_EXTS, 'MP3, WAV, OGG, or M4A');
    if (validationErr) {
      setMusicError(validationErr);
      return;
    }

    musicAbortRef.current?.abort();
    const controller = new AbortController();
    musicAbortRef.current = controller;

    setMusicUploading(true);
    setMusicActiveName(file.name);
    setMusicQueueStatus('Replacing track...');
    setMusicProgress(4);

    try {
      const headers = await getProtectedHeaders();
      if (!headers.Authorization) throw new Error('Please sign in again to replace track.');
      const meta = await extractAudioMetadata(
        file,
        draftRef.current?.displayName || profile.username
      );
      const uploaded = await uploadHostedFile({
        idToken: '',
        authHeaders: headers,
        uid: profile.uid,
        file,
        visibility: 'public',
        onProgress: setMusicProgress,
        signal: controller.signal,
      });
      setUserFiles((prev) => [uploaded, ...prev]);

      commitChange((p) => ({
        ...p,
        music: {
          ...p.music,
          enabled: true,
          playlist: (p.music.playlist || []).map((item) =>
            item.id === trackId
              ? {
                  ...item,
                  title: meta.title,
                  artist: meta.artist,
                  url: uploaded.url,
                  durationSec: meta.durationSec,
                }
              : item
          ),
        },
      }));
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setMusicError('Track replacement cancelled.');
      } else {
        setMusicError(err instanceof Error ? err.message : 'Failed to replace track.');
      }
    } finally {
      setMusicUploading(false);
      setMusicProgress(0);
      setMusicActiveName('');
      setMusicQueueStatus('');
      musicAbortRef.current = null;
    }
  };

  const toggleStudioTrackPreview = async (trackId: string, url: string) => {
    const el = studioAudioRef.current;
    if (!el || !url || !isSafeExternalUrl(url)) return;
    if (studioPlayingId === trackId) {
      el.pause();
      setStudioPlayingId(null);
      return;
    }
    try {
      el.src = url;
      el.volume = Math.max(0, Math.min(1, (draft.music.volume ?? 65) / 100));
      await el.play();
      setStudioPlayingId(trackId);
    } catch {
      setStudioPlayingId(null);
    }
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setRedoStack((r) => [...r, draft]);
    setHistory((h) => h.slice(0, -1));
    setDraft(prev);
    setDirty(true);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setHistory((h) => [...h, draft]);
    setRedoStack((r) => r.slice(0, -1));
    setDraft(next);
    setDirty(true);
  };

  const handleReset = () => {
    commitChange((prev) => ({
      ...prev,
      appearance: DEFAULT_APPEARANCE,
      effects: DEFAULT_EFFECTS,
      music: DEFAULT_MUSIC,
      secondTab: DEFAULT_SECOND_TAB,
      metadata: DEFAULT_METADATA,
    }));
  };

  const handlePublish = async () => {
    setSaving(true);
    setError('');
    try {
      await updatePublicProfile(profile.uid, {
        displayName: draft.displayName.trim() || profile.username,
        bio: draft.bio || '',
        pronouns: draft.pronouns || '',
        location: draft.location || '',
        statusMessage: draft.statusMessage || '',
        avatarUrl: draft.avatarUrl || '',
        bannerUrl: draft.bannerUrl || '',
        layout: draft.layout,
        appearance: draft.appearance,
        effects: draft.effects,
        music: draft.music,
        secondTab: draft.secondTab,
        discordConnection: draft.discordConnection,
        metadata: draft.metadata || DEFAULT_METADATA,
      });
      setDirty(false);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2400);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const exportTheme = () => {
    const payload = JSON.stringify(
      { appearance: draft.appearance, effects: draft.effects, layout: draft.layout },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `void-theme-${draft.username}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const applyParsedTheme = (rawText: string) => {
    const parsed = parseThemeShareCode(rawText);
    commitChange((prev) => ({
      ...prev,
      ...(parsed.layout ? { layout: parsed.layout } : {}),
      appearance: { ...prev.appearance, ...parsed.appearance },
      effects: { ...prev.effects, ...parsed.effects },
    }));
  };

  const importTheme = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        applyParsedTheme(String(reader.result));
      } catch {
        setError('Invalid theme JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const handleImportShareCode = () => {
    setError('');
    try {
      applyParsedTheme(shareCodeInput);
      setShareCodeInput('');
    } catch {
      setError('Invalid theme share code or JSON payload.');
    }
  };

  const handleCustomFontUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFontUploading(true);
    setError('');
    try {
      const headers = await getProtectedHeaders();
      if (!headers.Authorization) throw new Error('Authentication required');
      const uploaded = await uploadHostedFile({
        idToken: '',
        authHeaders: headers,
        uid: profile.uid,
        file,
        visibility: 'public',
      });
      setUserFiles((prev) => [uploaded, ...prev]);
      const cleanName = file.name.replace(/\.(woff2|woff|ttf|otf)$/i, '').slice(0, 40) || 'CustomFont';
      commitChange((p) => ({
        ...p,
        appearance: {
          ...p.appearance,
          customFontUrl: uploaded.url,
          customFontName: cleanName,
        },
      }));
      setShowFontModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Font upload failed.');
    } finally {
      setFontUploading(false);
    }
  };

  const handleAddPlaylistTrack = () => {
    setError('');
    if (!newTrackTitle.trim()) {
      setError('Track title is required.');
      return;
    }
    if (newTrackUrl.trim() && !isSafeExternalUrl(newTrackUrl)) {
      setError('Track URL must be a valid https/http or /uploads/ URL.');
      return;
    }
    const nextItem = {
      id: `trk_${Date.now().toString(36)}`,
      title: newTrackTitle.trim().slice(0, 80),
      artist: newTrackArtist.trim().slice(0, 60) || 'Unknown Artist',
      url: newTrackUrl.trim(),
      artworkUrl: draft.music.artworkUrl || draft.avatarUrl || '',
    };
    commitChange((p) => ({
      ...p,
      music: {
        ...p.music,
        playlist: [...(p.music.playlist || []), nextItem].slice(0, 20),
      },
    }));
    setNewTrackTitle('');
    setNewTrackArtist('');
    setNewTrackUrl('');
  };

  const moveTrack = (idx: number, dir: -1 | 1) => {
    const list = [...(draft.music.playlist || [])];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    commitChange((p) => ({
      ...p,
      music: { ...p.music, playlist: list },
    }));
  };

  const currentShareCode = serializeThemeShareCode({
    layout: draft.layout,
    appearance: draft.appearance,
    effects: draft.effects,
  });

  const hostedFonts = userFiles.filter((f) => f.category === 'font');
  const hostedImages = userFiles.filter((f) => f.category === 'image');
  const hostedAudio = userFiles.filter((f) => f.category === 'audio');
  const hostedVideos = userFiles.filter((f) => f.category === 'video');

  return (
    <div className="space-y-5">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Live Profile Studio</h1>
          <p className="text-xs text-[#91919E] mt-0.5">
            {dirty ? 'Unsaved draft changes' : savedNotice ? 'Published to public profile' : 'All changes synced'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={history.length === 0}
            onClick={handleUndo}
            title="Undo"
            className="p-2 rounded-xl bg-[#141419] border border-[#26262E] text-[#91919E] hover:text-[#F5F5F7] disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Redo"
            className="p-2 rounded-xl bg-[#141419] border border-[#26262E] text-[#91919E] hover:text-[#F5F5F7] disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 rounded-xl bg-[#141419] border border-[#26262E] text-xs font-medium text-[#91919E] hover:text-[#F5F5F7] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={handlePublish}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-[#9B87F5] hover:bg-[#AA99F8] text-[#08080B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {savedNotice ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Saving...' : savedNotice ? 'Published' : 'Save & Publish'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Split Live Editor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Controls */}
        <div className="xl:col-span-5 rounded-2xl bg-[#141419] border border-[#26262E] overflow-hidden">
          <div className="flex items-center gap-1 p-2 border-b border-[#26262E] bg-[#101014] overflow-x-auto">
            {(
              [
                { id: 'info', label: 'Info' },
                { id: 'appearance', label: 'Appearance' },
                { id: 'effects', label: 'Effects' },
                { id: 'music', label: 'Music' },
                { id: 'theme', label: 'Share / JSON' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  tab === item.id ? 'bg-[#9B87F5] text-[#08080B]' : 'text-[#91919E] hover:text-[#F5F5F7]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="p-4 sm:p-5 space-y-5 max-h-[680px] overflow-y-auto">
            {tab === 'info' && (
              <>
                {/* Profile Picture Direct Upload */}
                <div className="rounded-2xl bg-[#101014] border border-[#26262E] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#F5F5F7]">Profile Picture</p>
                      <p className="text-[11px] text-[#91919E]">PNG, JPG, WEBP, or animated GIF · Crop & zoom supported</p>
                    </div>
                  </div>

                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setAvatarDragOver(true);
                    }}
                    onDragLeave={() => setAvatarDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setAvatarDragOver(false);
                      handleAvatarFileChosen(e.dataTransfer.files);
                    }}
                    className={`rounded-xl border border-dashed p-3 flex flex-wrap items-center gap-3.5 transition-colors ${
                      avatarDragOver ? 'border-[#9B87F5] bg-[#9B87F5]/10' : 'border-[#26262E] bg-[#141419]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      className="relative group w-16 h-16 rounded-full overflow-hidden border-2 border-[#9B87F5]/70 bg-[#1B1B22] shrink-0 cursor-pointer"
                      title="Click to upload profile picture"
                    >
                      {draft.avatarUrl && isSafeExternalUrl(draft.avatarUrl) ? (
                        <img
                          src={draft.avatarUrl}
                          alt="Current avatar"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-lg font-bold text-[#F5F5F7]">
                          {(draft.displayName || draft.username).slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <span className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Upload className="w-4 h-4 text-white" />
                      </span>
                    </button>

                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.gif,image/png,image/jpeg,image/webp,image/gif"
                      onChange={(e) => {
                        handleAvatarFileChosen(e.target.files);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />

                    <div className="flex-1 min-w-[160px] space-y-2">
                      <p className="text-[11px] text-[#91919E]">
                        Click the circle, drop an image here, or choose from your device.
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => avatarInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-lg bg-[#9B87F5] hover:bg-[#AA99F8] text-[#08080B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {draft.avatarUrl ? 'Replace' : 'Upload Avatar'}
                        </button>
                        {draft.avatarUrl && (
                          <button
                            type="button"
                            onClick={() => commitChange((p) => ({ ...p, avatarUrl: '' }))}
                            className="px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-xs font-medium text-rose-300 hover:bg-rose-500/20 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {avatarError && (
                    <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300 flex items-center justify-between gap-2">
                      <span>{avatarError}</span>
                      <button type="button" onClick={() => setAvatarError('')} className="cursor-pointer">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div>
                    <button
                      type="button"
                      onClick={() => setShowManualAvatarUrl((v) => !v)}
                      className="text-[11px] text-[#91919E] hover:text-[#F5F5F7] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {showManualAvatarUrl ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      Advanced: Enter avatar URL manually
                    </button>
                    {showManualAvatarUrl && (
                      <input
                        type="text"
                        value={draft.avatarUrl || ''}
                        onChange={(e) => commitChange((p) => ({ ...p, avatarUrl: e.target.value }))}
                        placeholder="/uploads/... or https://..."
                        className="mt-2 w-full rounded-xl bg-[#141419] border border-[#26262E] px-3 py-2 text-xs text-[#F5F5F7]"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#91919E] mb-1.5">Display Name</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={draft.displayName}
                    onChange={(e) => commitChange((p) => ({ ...p, displayName: e.target.value }))}
                    className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm text-[#F5F5F7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#91919E] mb-1.5">Biography</label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={draft.bio || ''}
                    onChange={(e) => commitChange((p) => ({ ...p, bio: e.target.value }))}
                    className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm text-[#F5F5F7]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#91919E] mb-1.5">Pronouns</label>
                    <input
                      type="text"
                      maxLength={32}
                      value={draft.pronouns || ''}
                      onChange={(e) => commitChange((p) => ({ ...p, pronouns: e.target.value }))}
                      placeholder="they/them"
                      className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm text-[#F5F5F7]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#91919E] mb-1.5">Location</label>
                    <input
                      type="text"
                      maxLength={64}
                      value={draft.location || ''}
                      onChange={(e) => commitChange((p) => ({ ...p, location: e.target.value }))}
                      placeholder="Tokyo, JP"
                      className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm text-[#F5F5F7]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#91919E] mb-1.5">Status Message</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={draft.statusMessage || ''}
                    onChange={(e) => commitChange((p) => ({ ...p, statusMessage: e.target.value }))}
                    placeholder="Currently shipping..."
                    className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm text-[#F5F5F7]"
                  />
                </div>

                {/* Discord Live Presence Card Controls */}
                <div className="pt-3 border-t border-[#26262E] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#F5F5F7]">Discord Live Presence Card</p>
                      <p className="text-[11px] text-[#91919E]">
                        {draft.discordConnection?.connected
                          ? `Linked as @${draft.discordConnection.username}`
                          : 'Connect Discord via OAuth in Account Settings first'}
                      </p>
                    </div>
                    {!draft.discordConnection?.connected && (
                      <Link
                        to="/dashboard/settings"
                        className="px-2.5 py-1 rounded-lg bg-[#5865F2]/20 border border-[#5865F2]/40 text-[11px] font-medium text-[#C7CEFF] shrink-0"
                      >
                        Connect
                      </Link>
                    )}
                  </div>

                  <div className="rounded-xl bg-[#101014] border border-[#26262E] p-3.5 space-y-2.5">
                    <label className="flex items-center justify-between text-xs cursor-pointer gap-2">
                      <span>Display Live Discord Card on Profile</span>
                      <input
                        type="checkbox"
                        checked={Boolean(draft.discordConnection?.presenceConsent)}
                        onChange={(e) =>
                          commitChange((p) => ({
                            ...p,
                            discordConnection: {
                              ...DEFAULT_DISCORD,
                              ...p.discordConnection,
                              presenceConsent: e.target.checked,
                            },
                          }))
                        }
                        className="accent-[#9B87F5]"
                      />
                    </label>
                    <label className="flex items-center justify-between text-xs cursor-pointer gap-2">
                      <span>Show Playing / Spotify Activity</span>
                      <input
                        type="checkbox"
                        checked={draft.discordConnection?.showActivity !== false}
                        onChange={(e) =>
                          commitChange((p) => ({
                            ...p,
                            discordConnection: {
                              ...DEFAULT_DISCORD,
                              ...p.discordConnection,
                              showActivity: e.target.checked,
                            },
                          }))
                        }
                        className="accent-[#9B87F5]"
                      />
                    </label>
                    <label className="flex items-center justify-between text-xs cursor-pointer gap-2">
                      <span>Show Online Status Indicator</span>
                      <input
                        type="checkbox"
                        checked={draft.discordConnection?.showStatus !== false}
                        onChange={(e) =>
                          commitChange((p) => ({
                            ...p,
                            discordConnection: {
                              ...DEFAULT_DISCORD,
                              ...p.discordConnection,
                              showStatus: e.target.checked,
                            },
                          }))
                        }
                        className="accent-[#9B87F5]"
                      />
                    </label>
                    <label className="flex items-center justify-between text-xs cursor-pointer gap-2">
                      <span>Hide Card When Offline / Unavailable</span>
                      <input
                        type="checkbox"
                        checked={Boolean(draft.discordConnection?.hideWhenOffline)}
                        onChange={(e) =>
                          commitChange((p) => ({
                            ...p,
                            discordConnection: {
                              ...DEFAULT_DISCORD,
                              ...p.discordConnection,
                              hideWhenOffline: e.target.checked,
                            },
                          }))
                        }
                        className="accent-[#9B87F5]"
                      />
                    </label>

                    <div className="pt-1.5 space-y-2 border-t border-[#26262E]">
                      <div>
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="text-[#91919E]">Presence Card Opacity</span>
                          <span className="font-mono-data">{draft.discordConnection?.cardOpacity ?? 65}%</span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={100}
                          value={draft.discordConnection?.cardOpacity ?? 65}
                          onChange={(e) =>
                            commitChange((p) => ({
                              ...p,
                              discordConnection: {
                                ...DEFAULT_DISCORD,
                                ...p.discordConnection,
                                cardOpacity: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-full accent-[#9B87F5] cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="text-[#91919E]">Presence Card Blur</span>
                          <span className="font-mono-data">{draft.discordConnection?.cardBlur ?? 18}px</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={32}
                          value={draft.discordConnection?.cardBlur ?? 18}
                          onChange={(e) =>
                            commitChange((p) => ({
                              ...p,
                              discordConnection: {
                                ...DEFAULT_DISCORD,
                                ...p.discordConnection,
                                cardBlur: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-full accent-[#9B87F5] cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Custom SEO & Social Share Metadata */}
                <div className="pt-3 border-t border-[#26262E] space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-[#F5F5F7]">Profile SEO & Social Metadata</p>
                    <p className="text-[11px] text-[#91919E]">Controls browser tab title, OpenGraph preview, and keywords.</p>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#91919E] mb-1">Custom Page Title</label>
                    <input
                      type="text"
                      maxLength={80}
                      value={draft.metadata?.customTitle || ''}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          metadata: { ...(p.metadata || DEFAULT_METADATA), customTitle: e.target.value },
                        }))
                      }
                      placeholder={`@${draft.username} — VOID.LOL`}
                      className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-xs text-[#F5F5F7]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#91919E] mb-1">Meta Description</label>
                    <textarea
                      rows={2}
                      maxLength={200}
                      value={draft.metadata?.metaDescription || ''}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          metadata: { ...(p.metadata || DEFAULT_METADATA), metaDescription: e.target.value },
                        }))
                      }
                      placeholder="Short summary for Discord/X link cards..."
                      className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-xs text-[#F5F5F7]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#91919E] mb-1">OpenGraph Share Image URL</label>
                    <input
                      type="text"
                      maxLength={300}
                      value={draft.metadata?.ogImageUrl || ''}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          metadata: { ...(p.metadata || DEFAULT_METADATA), ogImageUrl: e.target.value },
                        }))
                      }
                      placeholder="/uploads/... or https://..."
                      className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-xs text-[#F5F5F7]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#91919E] mb-1">Keywords (comma-separated)</label>
                    <input
                      type="text"
                      maxLength={140}
                      value={draft.metadata?.keywords || ''}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          metadata: { ...(p.metadata || DEFAULT_METADATA), keywords: e.target.value },
                        }))
                      }
                      placeholder="creator, designer, music, bio"
                      className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-xs text-[#F5F5F7]"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-[#26262E] flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[#F5F5F7]">Second Tab Card</p>
                    <p className="text-[11px] text-[#91919E]">
                      {draft.secondTab.enabled ? `Active: ${draft.secondTab.platform}` : 'Disabled'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSecondTabModal(true)}
                    className="px-3 py-1.5 rounded-lg bg-[#1B1B22] border border-[#26262E] text-xs font-medium hover:border-[#9B87F5]/60 cursor-pointer shrink-0"
                  >
                    Manage Second Tab
                  </button>
                </div>
              </>
            )}

            {tab === 'appearance' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      { key: 'backgroundColor', label: 'Background' },
                      { key: 'cardColor', label: 'Card Surface' },
                      { key: 'textColor', label: 'Text Color' },
                      { key: 'accentColor', label: 'Accent Color' },
                      { key: 'iconColor', label: 'Icon Color' },
                      { key: 'borderColor', label: 'Border Color' },
                    ] as const
                  ).map((c) => (
                    <label key={c.key} className="block">
                      <span className="block text-xs text-[#91919E] mb-1">{c.label}</span>
                      <div className="flex items-center gap-2 rounded-xl bg-[#101014] border border-[#26262E] px-2.5 py-1.5">
                        <input
                          type="color"
                          value={draft.appearance[c.key]}
                          onChange={(e) =>
                            commitChange((p) => ({
                              ...p,
                              appearance: { ...p.appearance, [c.key]: e.target.value },
                            }))
                          }
                          className="w-6 h-6 rounded bg-transparent cursor-pointer"
                        />
                        <span className="text-xs font-mono-data text-[#F5F5F7]">{draft.appearance[c.key]}</span>
                      </div>
                    </label>
                  ))}
                </div>

                {/* Direct Background Media Upload */}
                <div className="rounded-2xl bg-[#101014] border border-[#26262E] p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#F5F5F7]">Profile Background</p>
                      <p className="text-[11px] text-[#91919E]">
                        Upload PNG, JPG, WEBP, GIF, MP4, or WEBM (max 50 MB)
                      </p>
                    </div>
                    {(draft.appearance.backgroundImageUrl || draft.appearance.backgroundVideoUrl) && (
                      <button
                        type="button"
                        onClick={() =>
                          commitChange((p) => ({
                            ...p,
                            appearance: {
                              ...p.appearance,
                              backgroundImageUrl: '',
                              backgroundVideoUrl: '',
                            },
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/25 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Remove
                      </button>
                    )}
                  </div>

                  {/* Live Background Thumbnail Preview */}
                  {(draft.appearance.backgroundVideoUrl || draft.appearance.backgroundImageUrl) && (
                    <div className="relative h-28 w-full rounded-xl overflow-hidden border border-[#26262E] bg-[#08080B]">
                      {draft.appearance.backgroundVideoUrl &&
                      isSafeExternalUrl(draft.appearance.backgroundVideoUrl) ? (
                        <video
                          src={draft.appearance.backgroundVideoUrl}
                          autoPlay
                          loop
                          muted
                          playsInline
                          className="w-full h-full object-cover"
                          style={{
                            objectPosition: draft.appearance.backgroundPosition || 'center',
                            filter: `blur(${Math.min(8, draft.appearance.backgroundBlur || 0)}px)`,
                            opacity: Math.max(0.1, (draft.appearance.backgroundOpacity ?? 100) / 100),
                            transform: `scale(${((draft.appearance.backgroundScale ?? 100) / 100).toFixed(2)})`,
                          }}
                        />
                      ) : isSafeExternalUrl(draft.appearance.backgroundImageUrl) ? (
                        <img
                          src={draft.appearance.backgroundImageUrl}
                          alt="Background preview"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          style={{
                            objectPosition: draft.appearance.backgroundPosition || 'center',
                            filter: `blur(${Math.min(8, draft.appearance.backgroundBlur || 0)}px)`,
                            opacity: Math.max(0.1, (draft.appearance.backgroundOpacity ?? 100) / 100),
                            transform: `scale(${((draft.appearance.backgroundScale ?? 105) / 100).toFixed(2)})`,
                          }}
                        />
                      ) : null}
                      <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-[10px] font-medium text-[#F5F5F7]">
                        {draft.appearance.backgroundVideoUrl ? 'Video Background' : 'Image Background'}
                      </div>
                    </div>
                  )}

                  <UploadDropzone
                    accept=".png,.jpg,.jpeg,.webp,.gif,.mp4,.webm,image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
                    icon="image"
                    title="Drag & drop a background image, GIF, or video"
                    subtitle="PNG, JPG, WEBP, GIF, MP4, or WEBM · Persists automatically"
                    browseLabel="Browse Files"
                    uploading={bgUploading}
                    progress={bgProgress}
                    activeFileName={bgActiveName}
                    error={bgError}
                    canRetry={Boolean(lastBgFileRef.current)}
                    onFiles={handleBackgroundFiles}
                    onCancel={() => bgAbortRef.current?.abort()}
                    onRetry={() => {
                      if (lastBgFileRef.current) {
                        void uploadBackgroundFile(lastBgFileRef.current);
                      }
                    }}
                    onClearError={() => setBgError('')}
                  />

                  {/* Background Position, Scale, and Opacity Controls */}
                  <div className="space-y-3 pt-1">
                    <div>
                      <label className="block text-xs text-[#91919E] mb-1.5">Background Position</label>
                      <div className="grid grid-cols-5 gap-1.5">
                        {(['center', 'top', 'bottom', 'left', 'right'] as const).map((pos) => (
                          <button
                            key={pos}
                            type="button"
                            onClick={() =>
                              commitChange((p) => ({
                                ...p,
                                appearance: { ...p.appearance, backgroundPosition: pos },
                              }))
                            }
                            className={`py-1.5 rounded-lg border text-[11px] capitalize cursor-pointer ${
                              (draft.appearance.backgroundPosition || 'center') === pos
                                ? 'border-[#9B87F5] bg-[#9B87F5]/15 text-[#F5F5F7] font-semibold'
                                : 'border-[#26262E] bg-[#141419] text-[#91919E]'
                            }`}
                          >
                            {pos}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#91919E]">Background Scale</span>
                        <span className="font-mono-data tabular-nums text-[#F5F5F7]">
                          {draft.appearance.backgroundScale ?? 105}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={100}
                        max={160}
                        value={draft.appearance.backgroundScale ?? 105}
                        onChange={(e) =>
                          commitChange((p) => ({
                            ...p,
                            appearance: { ...p.appearance, backgroundScale: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#9B87F5] cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#91919E]">Background Opacity</span>
                        <span className="font-mono-data tabular-nums text-[#F5F5F7]">
                          {draft.appearance.backgroundOpacity ?? 100}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={draft.appearance.backgroundOpacity ?? 100}
                        onChange={(e) =>
                          commitChange((p) => ({
                            ...p,
                            appearance: { ...p.appearance, backgroundOpacity: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#9B87F5] cursor-pointer"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-[#91919E] mb-1.5">Quick Presets</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: 'Waterline', url: PRESET_IMAGES.nightWaterline },
                        { label: 'Canopy', url: PRESET_IMAGES.midnightCanopy },
                        { label: 'Obsidian', url: PRESET_IMAGES.heroAtmosphere },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() =>
                            commitChange((p) => ({
                              ...p,
                              appearance: {
                                ...p.appearance,
                                backgroundImageUrl: preset.url,
                                backgroundVideoUrl: '',
                              },
                            }))
                          }
                          className={`rounded-lg overflow-hidden border text-xs py-1.5 px-2 cursor-pointer ${
                            !draft.appearance.backgroundVideoUrl &&
                            draft.appearance.backgroundImageUrl === preset.url
                              ? 'border-[#9B87F5] bg-[#9B87F5]/15'
                              : 'border-[#26262E] bg-[#141419]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(hostedImages.length > 0 || hostedVideos.length > 0) && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] text-[#91919E]">Your Hosted Backgrounds</p>
                      <div className="flex flex-wrap gap-1.5">
                        {hostedImages.slice(0, 4).map((img) => (
                          <button
                            key={img.id}
                            type="button"
                            onClick={() =>
                              commitChange((p) => ({
                                ...p,
                                appearance: {
                                  ...p.appearance,
                                  backgroundImageUrl: img.url,
                                  backgroundVideoUrl: '',
                                },
                              }))
                            }
                            className="px-2 py-1 rounded-md bg-[#1B1B22] border border-[#26262E] text-[11px] text-[#9B87F5] hover:border-[#9B87F5]/50 cursor-pointer truncate max-w-[150px] inline-flex items-center gap-1"
                          >
                            <ImageIcon className="w-3 h-3 shrink-0" />
                            <span className="truncate">{img.fileName}</span>
                          </button>
                        ))}
                        {hostedVideos.slice(0, 3).map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() =>
                              commitChange((p) => ({
                                ...p,
                                appearance: {
                                  ...p.appearance,
                                  backgroundVideoUrl: v.url,
                                  backgroundImageUrl: '',
                                },
                              }))
                            }
                            className="px-2 py-1 rounded-md bg-[#1B1B22] border border-[#26262E] text-[11px] text-[#9B87F5] hover:border-[#9B87F5]/50 cursor-pointer truncate max-w-[150px]"
                          >
                            Video: {v.fileName}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <button
                      type="button"
                      onClick={() => setShowManualBgUrl((v) => !v)}
                      className="text-[11px] text-[#91919E] hover:text-[#F5F5F7] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {showManualBgUrl ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      Advanced: Enter background URL manually
                    </button>
                    {showManualBgUrl && (
                      <div className="mt-2 space-y-2">
                        <input
                          type="text"
                          value={draft.appearance.backgroundImageUrl || ''}
                          onChange={(e) =>
                            commitChange((p) => ({
                              ...p,
                              appearance: { ...p.appearance, backgroundImageUrl: e.target.value },
                            }))
                          }
                          placeholder="Image URL (/uploads/... or https://...)"
                          className="w-full rounded-xl bg-[#141419] border border-[#26262E] px-3 py-2 text-xs text-[#F5F5F7]"
                        />
                        <input
                          type="text"
                          value={draft.appearance.backgroundVideoUrl || ''}
                          onChange={(e) =>
                            commitChange((p) => ({
                              ...p,
                              appearance: { ...p.appearance, backgroundVideoUrl: e.target.value },
                            }))
                          }
                          placeholder="Video URL (/uploads/...mp4 or leave empty)"
                          className="w-full rounded-xl bg-[#141419] border border-[#26262E] px-3 py-2 text-xs text-[#F5F5F7]"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {(
                  [
                    { key: 'cardOpacity', label: 'Card Opacity', min: 10, max: 100, unit: '%' },
                    { key: 'cardBlur', label: 'Card Blur', min: 0, max: 32, unit: 'px' },
                    { key: 'backgroundBlur', label: 'Background Blur', min: 0, max: 24, unit: 'px' },
                    { key: 'borderRadius', label: 'Corner Radius', min: 0, max: 36, unit: 'px' },
                    { key: 'cardWidth', label: 'Card Width', min: 380, max: 760, unit: 'px' },
                    { key: 'borderThickness', label: 'Border Thickness', min: 0, max: 4, unit: 'px' },
                    { key: 'fontSize', label: 'Base Font Size', min: 13, max: 19, unit: 'px' },
                  ] as const
                ).map((slider) => (
                  <div key={slider.key}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#91919E]">{slider.label}</span>
                      <span className="font-mono-data tabular-nums text-[#F5F5F7]">
                        {draft.appearance[slider.key]}
                        {slider.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={slider.min}
                      max={slider.max}
                      value={draft.appearance[slider.key]}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          appearance: { ...p.appearance, [slider.key]: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#9B87F5] cursor-pointer"
                    />
                  </div>
                ))}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#91919E] mb-1">Text Alignment</label>
                    <select
                      value={draft.appearance.textAlign}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          appearance: { ...p.appearance, textAlign: e.target.value as 'left' | 'center' | 'right' },
                        }))
                      }
                      className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-xs text-[#F5F5F7]"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#91919E] mb-1">Profile Position</label>
                    <select
                      value={draft.appearance.profilePosition}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          appearance: { ...p.appearance, profilePosition: e.target.value as 'center' | 'top' | 'bottom' },
                        }))
                      }
                      className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-xs text-[#F5F5F7]"
                    >
                      <option value="center">Center</option>
                      <option value="top">Top</option>
                      <option value="bottom">Bottom</option>
                    </select>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#26262E] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium">Typography & Custom Font</p>
                    <p className="text-[11px] text-[#91919E] truncate">
                      {draft.appearance.customFontUrl
                        ? `Uploaded: ${draft.appearance.customFontName || 'Custom Font'}`
                        : draft.appearance.fontFamily}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowFontModal(true)}
                    className="px-3 py-1.5 rounded-lg bg-[#1B1B22] border border-[#26262E] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Type className="w-3.5 h-3.5 text-[#9B87F5]" />
                    Manage Font
                  </button>
                </div>

                {/* Social Media Icons Styling */}
                <div className="pt-2 border-t border-[#26262E] space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-[#F5F5F7]">Social Media Icons</p>
                    <p className="text-[11px] text-[#91919E]">Controls the standalone centered icon row below your Discord card.</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#91919E]">Icon Size</span>
                        <span className="font-mono-data tabular-nums text-[#F5F5F7]">
                          {draft.appearance.socialIconSize ?? 24}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={16}
                        max={36}
                        value={draft.appearance.socialIconSize ?? 24}
                        onChange={(e) =>
                          commitChange((p) => ({
                            ...p,
                            appearance: { ...p.appearance, socialIconSize: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#9B87F5] cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#91919E]">Icon Spacing</span>
                        <span className="font-mono-data tabular-nums text-[#F5F5F7]">
                          {draft.appearance.socialIconSpacing ?? 14}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={6}
                        max={28}
                        value={draft.appearance.socialIconSpacing ?? 14}
                        onChange={(e) =>
                          commitChange((p) => ({
                            ...p,
                            appearance: { ...p.appearance, socialIconSpacing: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#9B87F5] cursor-pointer"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-[#91919E] mb-1.5">Icon Color Mode</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'brand', label: 'Brand' },
                          { id: 'custom', label: 'Custom' },
                          { id: 'monochrome', label: 'Mono' },
                        ] as const
                      ).map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() =>
                            commitChange((p) => ({
                              ...p,
                              appearance: { ...p.appearance, socialIconColorMode: mode.id },
                            }))
                          }
                          className={`py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                            (draft.appearance.socialIconColorMode || 'brand') === mode.id
                              ? 'border-[#9B87F5] bg-[#9B87F5]/15 text-[#F5F5F7]'
                              : 'border-[#26262E] bg-[#101014] text-[#91919E]'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {draft.appearance.socialIconColorMode === 'custom' && (
                    <label className="block">
                      <span className="block text-xs text-[#91919E] mb-1">Custom Social Icon Color</span>
                      <div className="flex items-center gap-2 rounded-xl bg-[#101014] border border-[#26262E] px-2.5 py-1.5">
                        <input
                          type="color"
                          value={draft.appearance.socialIconCustomColor || draft.appearance.iconColor || '#F5F5F7'}
                          onChange={(e) =>
                            commitChange((p) => ({
                              ...p,
                              appearance: { ...p.appearance, socialIconCustomColor: e.target.value },
                            }))
                          }
                          className="w-6 h-6 rounded bg-transparent cursor-pointer"
                        />
                        <span className="text-xs font-mono-data text-[#F5F5F7]">
                          {draft.appearance.socialIconCustomColor || draft.appearance.iconColor || '#F5F5F7'}
                        </span>
                      </div>
                    </label>
                  )}

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>Social Icon Glow Effect</span>
                    <input
                      type="checkbox"
                      checked={draft.appearance.socialIconGlow !== false}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          appearance: { ...p.appearance, socialIconGlow: e.target.checked },
                        }))
                      }
                      className="accent-[#9B87F5]"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>Hover Scale & Lift Animation</span>
                    <input
                      type="checkbox"
                      checked={draft.appearance.socialIconHoverAnimation !== false}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          appearance: { ...p.appearance, socialIconHoverAnimation: e.target.checked },
                        }))
                      }
                      className="accent-[#9B87F5]"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>Show Optional Custom Buttons</span>
                    <input
                      type="checkbox"
                      checked={draft.appearance.showCustomButtons !== false}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          appearance: { ...p.appearance, showCustomButtons: e.target.checked },
                        }))
                      }
                      className="accent-[#9B87F5]"
                    />
                  </label>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-[#26262E]">
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>Click-to-Enter Splash Screen</span>
                    <input
                      type="checkbox"
                      checked={draft.appearance.enterScreenEnabled}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          appearance: { ...p.appearance, enterScreenEnabled: e.target.checked },
                        }))
                      }
                      className="accent-[#9B87F5]"
                    />
                  </label>
                  {draft.appearance.enterScreenEnabled && (
                    <input
                      type="text"
                      maxLength={40}
                      value={draft.appearance.enterScreenText}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          appearance: { ...p.appearance, enterScreenText: e.target.value },
                        }))
                      }
                      placeholder="Click to enter"
                      className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-xs"
                    />
                  )}
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>Show View Counter</span>
                    <input
                      type="checkbox"
                      checked={draft.appearance.showViewCounter}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          appearance: { ...p.appearance, showViewCounter: e.target.checked },
                        }))
                      }
                      className="accent-[#9B87F5]"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>Show VOID.LOL Footer Mark {isPremium ? '' : '(Premium to hide)'}</span>
                    <input
                      type="checkbox"
                      disabled={!isPremium}
                      checked={draft.appearance.showBranding !== false}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          appearance: { ...p.appearance, showBranding: e.target.checked },
                        }))
                      }
                      className="accent-[#9B87F5]"
                    />
                  </label>
                </div>
              </>
            )}

            {tab === 'effects' && (
              <>
                <div>
                  <label className="block text-xs text-[#91919E] mb-1.5">Background Particle Effect</label>
                  <select
                    value={draft.effects.particleEffect}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        effects: { ...p.effects, particleEffect: e.target.value as ParticleEffectType },
                      }))
                    }
                    className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm"
                  >
                    <option value="none">None</option>
                    <option value="stars">Falling Stars</option>
                    <option value="snow">Snow Particles</option>
                    <option value="particles">Floating Particles</option>
                    <option value="rain">Rain Animation</option>
                    <option value="sparkles">Sparkle Dust</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#91919E] mb-1.5">Avatar Motion Effect</label>
                  <select
                    value={draft.effects.avatarEffect || (draft.effects.avatarRotation ? 'spin' : 'none')}
                    onChange={(e) => {
                      const val = e.target.value as NonNullable<typeof draft.effects.avatarEffect>;
                      commitChange((p) => ({
                        ...p,
                        effects: {
                          ...p.effects,
                          avatarEffect: val,
                          avatarRotation: val === 'spin',
                        },
                      }));
                    }}
                    className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm"
                  >
                    {AVATAR_EFFECTS.map((ef) => (
                      <option key={ef.id} value={ef.id}>
                        {ef.label} — {ef.description}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#91919E] mb-1.5">Cursor Effect</label>
                  <select
                    value={draft.effects.cursorEffect}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        effects: {
                          ...p.effects,
                          cursorEffect: e.target.value as typeof draft.effects.cursorEffect,
                        },
                      }))
                    }
                    className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm"
                  >
                    {CURSOR_PRESETS.map((cp) => (
                      <option key={cp.id} value={cp.id}>
                        {cp.label}
                      </option>
                    ))}
                  </select>
                </div>

                {draft.effects.cursorEffect === 'custom' && (
                  <div className="space-y-2 rounded-xl bg-[#101014] border border-[#26262E] p-3">
                    <label className="block text-[11px] text-[#91919E]">Custom Pointer Image URL (PNG/WEBP/GIF)</label>
                    <input
                      type="text"
                      value={draft.effects.customCursorUrl || ''}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          effects: { ...p.effects, customCursorUrl: e.target.value },
                        }))
                      }
                      placeholder="/uploads/...png"
                      className="w-full rounded-lg bg-[#141419] border border-[#26262E] px-2.5 py-1.5 text-xs text-[#F5F5F7]"
                    />
                    {hostedImages.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {hostedImages.slice(0, 4).map((img) => (
                          <button
                            key={img.id}
                            type="button"
                            onClick={() =>
                              commitChange((p) => ({
                                ...p,
                                effects: { ...p.effects, customCursorUrl: img.url },
                              }))
                            }
                            className="px-2 py-1 rounded-md bg-[#1B1B22] border border-[#26262E] text-[11px] text-[#9B87F5] cursor-pointer truncate max-w-[140px]"
                          >
                            {img.fileName}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-xs text-[#91919E] mb-1.5">Entrance Animation</label>
                  <select
                    value={draft.effects.entranceAnimation}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        effects: { ...p.effects, entranceAnimation: e.target.value as 'fade' | 'scale' | 'slide' | 'none' },
                      }))
                    }
                    className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm"
                  >
                    <option value="fade">Smooth Fade</option>
                    <option value="scale">Scale In</option>
                    <option value="slide">Slide Up</option>
                    <option value="none">None</option>
                  </select>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#26262E]">
                  {(
                    [
                      { key: 'ambientGlow', label: 'Ambient Accent Glow' },
                      { key: 'animatedGradient', label: 'Animated Aura Backdrop' },
                      { key: 'textShimmer', label: 'Display Name Shimmer' },
                      { key: 'reduceMotion', label: 'Disable All Motion (Accessibility)' },
                    ] as const
                  ).map((item) => (
                    <label key={item.key} className="flex items-center justify-between text-xs cursor-pointer">
                      <span>{item.label}</span>
                      <input
                        type="checkbox"
                        checked={draft.effects[item.key]}
                        onChange={(e) =>
                          commitChange((p) => ({
                            ...p,
                            effects: { ...p.effects, [item.key]: e.target.checked },
                          }))
                        }
                        className="accent-[#9B87F5]"
                      />
                    </label>
                  ))}
                </div>

                <div className="pt-2 border-t border-[#26262E] flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium">Typewriter Biography</p>
                    <p className="text-[11px] text-[#91919E]">
                      {draft.effects.typewriterEnabled
                        ? `${draft.effects.typewriterTexts.length} phrases active`
                        : 'Disabled'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTypewriterModal(true)}
                    className="px-3 py-1.5 rounded-lg bg-[#1B1B22] border border-[#26262E] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#9B87F5]" />
                    Manage Typewriter
                  </button>
                </div>
              </>
            )}

            {tab === 'music' && (
              <>
                <audio
                  ref={studioAudioRef}
                  onEnded={() => setStudioPlayingId(null)}
                  className="hidden"
                />
                <input
                  ref={replaceTrackInputRef}
                  type="file"
                  accept=".mp3,.wav,.ogg,.m4a,audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/x-m4a"
                  onChange={(e) => {
                    const targetId = replaceTrackTargetRef.current;
                    const chosen = e.target.files?.[0];
                    if (targetId && chosen) {
                      void handleReplaceTrackFile(targetId, chosen);
                    }
                    replaceTrackTargetRef.current = null;
                    e.target.value = '';
                  }}
                  className="hidden"
                />

                <div className="space-y-2.5">
                  <label className="flex items-center justify-between text-sm font-medium cursor-pointer">
                    <span>Enable Background Profile Audio</span>
                    <input
                      type="checkbox"
                      checked={draft.music.enabled}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          music: { ...p.music, enabled: e.target.checked },
                        }))
                      }
                      className="accent-[#9B87F5]"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-[#91919E] cursor-pointer">
                    <span>Autoplay on profile entry (minimal floating mute button bottom-left)</span>
                    <input
                      type="checkbox"
                      checked={draft.music.autoplay !== false}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          music: { ...p.music, autoplay: e.target.checked },
                        }))
                      }
                      className="accent-[#9B87F5]"
                    />
                  </label>
                </div>

                {/* Direct Multi-Song Audio Upload */}
                <UploadDropzone
                  accept=".mp3,.wav,.ogg,.m4a,audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/x-m4a"
                  multiple
                  icon="audio"
                  title="Drop audio tracks here or browse"
                  subtitle="MP3, WAV, OGG, or M4A · Select multiple songs at once"
                  browseLabel="Select Audio Files"
                  uploading={musicUploading}
                  progress={musicProgress}
                  activeFileName={musicActiveName}
                  queueStatus={musicQueueStatus}
                  error={musicError}
                  canRetry={lastMusicQueueRef.current.length > 0}
                  onFiles={(list) => {
                    void uploadMusicFilesQueue(Array.from(list));
                  }}
                  onCancel={() => musicAbortRef.current?.abort()}
                  onRetry={() => {
                    if (lastMusicQueueRef.current.length > 0) {
                      void uploadMusicFilesQueue(lastMusicQueueRef.current);
                    }
                  }}
                  onClearError={() => setMusicError('')}
                />

                {/* Volume, Loop, and Shuffle Controls */}
                <div className="rounded-xl bg-[#101014] border border-[#26262E] p-3.5 space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-[#91919E] inline-flex items-center gap-1.5">
                        <Volume2 className="w-3.5 h-3.5 text-[#9B87F5]" />
                        Default Player Volume
                      </span>
                      <span className="font-mono-data tabular-nums text-[#F5F5F7]">
                        {draft.music.volume ?? 65}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={draft.music.volume ?? 65}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          music: { ...p.music, volume: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#9B87F5] cursor-pointer"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        commitChange((p) => ({
                          ...p,
                          music: { ...p.music, loop: !p.music.loop },
                        }))
                      }
                      className={`py-2 px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        draft.music.loop
                          ? 'border-[#9B87F5] bg-[#9B87F5]/15 text-[#F5F5F7]'
                          : 'border-[#26262E] bg-[#141419] text-[#91919E]'
                      }`}
                    >
                      <Repeat className="w-3.5 h-3.5" />
                      Loop {draft.music.loop ? 'On' : 'Off'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        commitChange((p) => ({
                          ...p,
                          music: { ...p.music, shuffle: !p.music.shuffle },
                        }))
                      }
                      className={`py-2 px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        draft.music.shuffle
                          ? 'border-[#9B87F5] bg-[#9B87F5]/15 text-[#F5F5F7]'
                          : 'border-[#26262E] bg-[#141419] text-[#91919E]'
                      }`}
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      Shuffle {draft.music.shuffle ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>

                {/* Playlist Track Queue */}
                <div className="pt-2 border-t border-[#26262E] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold flex items-center gap-1.5">
                      <Music2 className="w-3.5 h-3.5 text-[#9B87F5]" />
                      Playlist Tracks ({draft.music.playlist?.length || 0})
                    </p>
                  </div>

                  {(draft.music.playlist || []).length === 0 ? (
                    <p className="text-xs text-[#91919E] rounded-xl bg-[#101014] border border-[#26262E] px-3 py-3">
                      No playlist tracks yet. Upload MP3, WAV, OGG, or M4A files above to build your profile soundtrack.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {draft.music.playlist.map((trk, idx) => (
                        <div
                          key={trk.id}
                          className="rounded-xl bg-[#101014] border border-[#26262E] p-2.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <button
                                type="button"
                                disabled={!trk.url}
                                onClick={() => toggleStudioTrackPreview(trk.id, trk.url)}
                                aria-label={studioPlayingId === trk.id ? 'Pause preview' : 'Play preview'}
                                className="w-7 h-7 rounded-lg bg-[#9B87F5]/20 text-[#9B87F5] hover:bg-[#9B87F5]/30 flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
                              >
                                {studioPlayingId === trk.id ? (
                                  <Pause className="w-3.5 h-3.5" />
                                ) : (
                                  <Play className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <div className="min-w-0 flex-1">
                                <input
                                  type="text"
                                  value={trk.title}
                                  maxLength={80}
                                  onChange={(e) =>
                                    commitChange((p) => ({
                                      ...p,
                                      music: {
                                        ...p.music,
                                        playlist: p.music.playlist.map((item) =>
                                          item.id === trk.id ? { ...item, title: e.target.value } : item
                                        ),
                                      },
                                    }))
                                  }
                                  aria-label="Track title"
                                  className="w-full bg-transparent text-xs font-semibold text-[#F5F5F7] focus:outline-none focus:border-b focus:border-[#9B87F5]"
                                />
                                <div className="flex items-center gap-2 text-[11px] text-[#91919E]">
                                  <input
                                    type="text"
                                    value={trk.artist}
                                    maxLength={60}
                                    onChange={(e) =>
                                      commitChange((p) => ({
                                        ...p,
                                        music: {
                                          ...p.music,
                                          playlist: p.music.playlist.map((item) =>
                                            item.id === trk.id ? { ...item, artist: e.target.value } : item
                                          ),
                                        },
                                      }))
                                    }
                                    aria-label="Track artist"
                                    className="bg-transparent text-[11px] text-[#91919E] focus:outline-none focus:text-[#F5F5F7] min-w-0 flex-1"
                                  />
                                  {trk.durationSec ? (
                                    <span className="font-mono-data tabular-nums shrink-0">
                                      {formatDuration(trk.durationSec)}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                title="Replace audio file"
                                disabled={musicUploading}
                                onClick={() => {
                                  replaceTrackTargetRef.current = trk.id;
                                  replaceTrackInputRef.current?.click();
                                }}
                                className="p-1.5 rounded-lg bg-[#1B1B22] hover:bg-[#24242E] text-[#9B87F5] cursor-pointer disabled:opacity-40"
                                aria-label="Replace track file"
                              >
                                <RefreshCw className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveTrack(idx, -1)}
                                disabled={idx === 0}
                                className="p-1.5 rounded-lg bg-[#1B1B22] cursor-pointer disabled:opacity-30"
                                aria-label="Move track up"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveTrack(idx, 1)}
                                disabled={idx === draft.music.playlist.length - 1}
                                className="p-1.5 rounded-lg bg-[#1B1B22] cursor-pointer disabled:opacity-30"
                                aria-label="Move track down"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (studioPlayingId === trk.id && studioAudioRef.current) {
                                    studioAudioRef.current.pause();
                                    setStudioPlayingId(null);
                                  }
                                  commitChange((p) => ({
                                    ...p,
                                    music: {
                                      ...p.music,
                                      playlist: p.music.playlist.filter((item) => item.id !== trk.id),
                                    },
                                  }));
                                }}
                                className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                                aria-label="Remove track"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {hostedAudio.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[11px] text-[#91919E]">Add from your hosted audio library:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {hostedAudio.slice(0, 5).map((aud) => (
                          <button
                            key={aud.id}
                            type="button"
                            onClick={() =>
                              commitChange((p) => ({
                                ...p,
                                music: {
                                  ...p.music,
                                  enabled: true,
                                  playlist: [
                                    ...(p.music.playlist || []),
                                    {
                                      id: `trk_${Date.now().toString(36)}`,
                                      title: aud.fileName.replace(/\.[^.]+$/, ''),
                                      artist: p.displayName || p.username,
                                      url: aud.url,
                                      artworkUrl: p.music.artworkUrl || p.avatarUrl || '',
                                    },
                                  ].slice(0, 20),
                                },
                              }))
                            }
                            className="px-2 py-1 rounded-md bg-[#1B1B22] border border-[#26262E] text-[11px] text-[#9B87F5] cursor-pointer truncate max-w-[160px]"
                          >
                            + {aud.fileName}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Optional Advanced Manual Audio URL Controls */}
                <div className="pt-2 border-t border-[#26262E]">
                  <button
                    type="button"
                    onClick={() => setShowManualAudioUrl((v) => !v)}
                    className="text-[11px] text-[#91919E] hover:text-[#F5F5F7] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {showManualAudioUrl ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    Advanced: Add or override audio by URL
                  </button>

                  {showManualAudioUrl && (
                    <div className="mt-3 space-y-3">
                      <div className="space-y-2 rounded-xl bg-[#101014] border border-[#26262E] p-3">
                        <p className="text-[11px] font-medium text-[#91919E]">Add Track by URL</p>
                        <input
                          type="text"
                          value={newTrackTitle}
                          onChange={(e) => setNewTrackTitle(e.target.value)}
                          placeholder="Track Title"
                          className="w-full rounded-lg bg-[#141419] border border-[#26262E] px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={newTrackArtist}
                          onChange={(e) => setNewTrackArtist(e.target.value)}
                          placeholder="Artist"
                          className="w-full rounded-lg bg-[#141419] border border-[#26262E] px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={newTrackUrl}
                          onChange={(e) => setNewTrackUrl(e.target.value)}
                          placeholder="/uploads/...mp3 or https://..."
                          className="w-full rounded-lg bg-[#141419] border border-[#26262E] px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={handleAddPlaylistTrack}
                          className="w-full py-2 rounded-lg bg-[#1B1B22] hover:bg-[#23232D] border border-[#26262E] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 text-[#9B87F5]" />
                          Add URL to Playlist
                        </button>
                      </div>

                      <div className="space-y-2 rounded-xl bg-[#101014] border border-[#26262E] p-3">
                        <p className="text-[11px] font-medium text-[#91919E]">Optional Fallback Single Audio URL</p>
                        <input
                          type="text"
                          value={draft.music.trackTitle}
                          onChange={(e) =>
                            commitChange((p) => ({
                              ...p,
                              music: { ...p.music, trackTitle: e.target.value },
                            }))
                          }
                          placeholder="Primary Track Title"
                          className="w-full rounded-lg bg-[#141419] border border-[#26262E] px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={draft.music.artistName}
                          onChange={(e) =>
                            commitChange((p) => ({
                              ...p,
                              music: { ...p.music, artistName: e.target.value },
                            }))
                          }
                          placeholder="Primary Artist Name"
                          className="w-full rounded-lg bg-[#141419] border border-[#26262E] px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={draft.music.audioUrl}
                          onChange={(e) =>
                            commitChange((p) => ({
                              ...p,
                              music: { ...p.music, audioUrl: e.target.value },
                            }))
                          }
                          placeholder="/uploads/... or https://..."
                          className="w-full rounded-lg bg-[#141419] border border-[#26262E] px-2.5 py-1.5 text-xs"
                        />
                        {draft.music.audioUrl && !isSafeExternalUrl(draft.music.audioUrl) && (
                          <p className="text-[11px] text-rose-400">Enter a valid http/https or hosted /uploads/ URL.</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {tab === 'theme' && (
              <div className="space-y-5">
                <div>
                  <p className="text-xs font-semibold text-[#F5F5F7] mb-1">Portable Theme Share Code</p>
                  <p className="text-xs text-[#91919E] leading-relaxed">
                    Share your layout, colors, and effects with a compact <code className="text-[#9B87F5]">VOID-THEME:</code> code or paste one from the Community Marketplace.
                  </p>
                </div>

                <div className="rounded-xl bg-[#101014] border border-[#26262E] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#91919E] flex items-center gap-1.5">
                      <Share2 className="w-3.5 h-3.5 text-[#9B87F5]" />
                      Your Current Theme Code
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(currentShareCode);
                          setShareCodeCopied(true);
                          window.setTimeout(() => setShareCodeCopied(false), 1800);
                        } catch {
                          // ignore
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#9B87F5] text-[#08080B] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {shareCodeCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {shareCodeCopied ? 'Copied' : 'Copy Code'}
                    </button>
                  </div>
                  <p className="text-[11px] font-mono-data text-[#91919E] break-all line-clamp-2">
                    {currentShareCode}
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#91919E]">Paste Share Code or Theme JSON</label>
                  <textarea
                    rows={3}
                    value={shareCodeInput}
                    onChange={(e) => setShareCodeInput(e.target.value)}
                    placeholder="VOID-THEME:..."
                    className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-xs font-mono-data"
                  />
                  <button
                    type="button"
                    disabled={!shareCodeInput.trim()}
                    onClick={handleImportShareCode}
                    className="w-full py-2 px-4 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold disabled:opacity-45 cursor-pointer"
                  >
                    Apply Share Code
                  </button>
                </div>

                <div className="flex flex-col gap-2.5 pt-2 border-t border-[#26262E]">
                  <button
                    type="button"
                    onClick={exportTheme}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#1B1B22] border border-[#26262E] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#23232D] cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#9B87F5]" />
                    Export Theme JSON File
                  </button>

                  <label className="w-full py-2.5 px-4 rounded-xl bg-[#1B1B22] border border-[#26262E] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#23232D] cursor-pointer">
                    <Upload className="w-4 h-4 text-[#9B87F5]" />
                    Import Theme JSON File
                    <input type="file" accept="application/json" onChange={importTheme} className="hidden" />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Live Interactive Preview */}
        <div
          className={`xl:col-span-7 rounded-2xl bg-[#101014] border border-[#26262E] overflow-hidden ${
            fullscreen ? 'fixed inset-4 z-50' : ''
          }`}
        >
          <div className="px-4 py-3 border-b border-[#26262E] bg-[#141419] flex items-center justify-between">
            <span className="text-xs font-medium text-[#91919E]">Live Interactive Preview</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={`p-1.5 rounded-lg cursor-pointer ${
                  previewDevice === 'desktop' ? 'bg-[#9B87F5] text-[#08080B]' : 'text-[#91919E]'
                }`}
                title="Desktop Preview"
              >
                <Monitor className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={`p-1.5 rounded-lg cursor-pointer ${
                  previewDevice === 'mobile' ? 'bg-[#9B87F5] text-[#08080B]' : 'text-[#91919E]'
                }`}
                title="Mobile Preview"
              >
                <Smartphone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFullscreen((f) => !f)}
                className="p-1.5 rounded-lg text-[#91919E] hover:text-[#F5F5F7] cursor-pointer"
                title="Toggle Fullscreen"
              >
                {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div
            className={`p-2 sm:p-4 flex justify-center bg-[#08080B] ${
              fullscreen ? 'h-[calc(100%-49px)] overflow-y-auto' : 'min-h-[580px] sm:min-h-[640px]'
            }`}
          >
            <div
              className={
                previewDevice === 'mobile'
                  ? 'w-full max-w-[375px] h-[640px] border border-[#26262E] rounded-2xl overflow-hidden'
                  : 'w-full'
              }
            >
              <ProfileRenderer profile={draft} previewMode />
            </div>
          </div>
        </div>
      </div>

      {/* Manage Typewriter Modal */}
      {showTypewriterModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Manage Typewriter</h2>
              <button type="button" onClick={() => setShowTypewriterModal(false)} className="text-[#91919E] hover:text-[#F5F5F7] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                commitChange((p) => ({
                  ...p,
                  effects: { ...p.effects, typewriterEnabled: !p.effects.typewriterEnabled },
                }))
              }
              className={`w-full py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                draft.effects.typewriterEnabled
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#1B1B22] border-[#26262E] text-[#F5F5F7]'
              }`}
            >
              {draft.effects.typewriterEnabled ? 'Disable Typewriter' : 'Enable Typewriter'}
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#91919E] mb-1">Line Prefix</label>
                <input
                  type="text"
                  maxLength={12}
                  value={draft.effects.typewriterPrefix || ''}
                  onChange={(e) =>
                    commitChange((p) => ({
                      ...p,
                      effects: { ...p.effects, typewriterPrefix: e.target.value },
                    }))
                  }
                  placeholder="$ or >"
                  className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#91919E] mb-1">Cursor Style</label>
                <select
                  value={draft.effects.typewriterCursorStyle || 'bar'}
                  onChange={(e) =>
                    commitChange((p) => ({
                      ...p,
                      effects: {
                        ...p.effects,
                        typewriterCursorStyle: e.target.value as 'bar' | 'underscore' | 'block',
                      },
                    }))
                  }
                  className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-xs"
                >
                  <option value="bar">Bar ( | )</option>
                  <option value="underscore">Underscore ( _ )</option>
                  <option value="block">Terminal Block ( █ )</option>
                </select>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={typewriterInput}
                onChange={(e) => setTypewriterInput(e.target.value)}
                placeholder="Enter phrase..."
                className="flex-1 min-w-0 rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  const val = typewriterInput.trim();
                  if (!val || draft.effects.typewriterTexts.length >= 10) return;
                  commitChange((p) => ({
                    ...p,
                    effects: { ...p.effects, typewriterTexts: [...p.effects.typewriterTexts, val] },
                  }));
                  setTypewriterInput('');
                }}
                className="px-4 py-2 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold cursor-pointer shrink-0"
              >
                Add
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {draft.effects.typewriterTexts.map((txt, idx) => (
                <span key={idx} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#101014] border border-[#26262E] text-xs">
                  {txt}
                  <button
                    type="button"
                    onClick={() =>
                      commitChange((p) => ({
                        ...p,
                        effects: {
                          ...p.effects,
                          typewriterTexts: p.effects.typewriterTexts.filter((_, i) => i !== idx),
                        },
                      }))
                    }
                    className="text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#91919E]">Typewriter Speed</span>
                <span className="font-mono-data">{draft.effects.typewriterSpeed}ms</span>
              </div>
              <input
                type="range"
                min={25}
                max={140}
                value={draft.effects.typewriterSpeed}
                onChange={(e) =>
                  commitChange((p) => ({
                    ...p,
                    effects: { ...p.effects, typewriterSpeed: Number(e.target.value) },
                  }))
                }
                className="w-full accent-[#9B87F5]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#91919E]">Delete Speed</span>
                <span className="font-mono-data">{draft.effects.typewriterDeleteSpeed}ms</span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                value={draft.effects.typewriterDeleteSpeed}
                onChange={(e) =>
                  commitChange((p) => ({
                    ...p,
                    effects: { ...p.effects, typewriterDeleteSpeed: Number(e.target.value) },
                  }))
                }
                className="w-full accent-[#9B87F5]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#91919E]">Pause Between Phrases</span>
                <span className="font-mono-data">{draft.effects.typewriterPauseMs || 1200}ms</span>
              </div>
              <input
                type="range"
                min={300}
                max={3500}
                step={100}
                value={draft.effects.typewriterPauseMs || 1200}
                onChange={(e) =>
                  commitChange((p) => ({
                    ...p,
                    effects: { ...p.effects, typewriterPauseMs: Number(e.target.value) },
                  }))
                }
                className="w-full accent-[#9B87F5]"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowTypewriterModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Manage Text Font Modal (Google Fonts + Custom Font Uploads) */}
      {showFontModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Manage Typography & Custom Font</h2>
              <button type="button" onClick={() => setShowFontModal(false)} className="text-[#91919E] hover:text-[#F5F5F7] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#101014] border border-[#26262E] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">Upload Custom Font</span>
                {draft.appearance.customFontUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      commitChange((p) => ({
                        ...p,
                        appearance: { ...p.appearance, customFontUrl: '', customFontName: '' },
                      }))
                    }
                    className="text-[11px] text-rose-400 hover:underline cursor-pointer"
                  >
                    Clear Custom Font
                  </button>
                )}
              </div>
              <label className="w-full py-2 px-3 rounded-lg bg-[#1B1B22] hover:bg-[#23232D] border border-[#26262E] text-xs font-medium flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#9B87F5]" />
                {fontUploading ? 'Uploading & verifying...' : 'Upload .WOFF2, .WOFF, .TTF, or .OTF'}
                <input
                  type="file"
                  accept=".woff2,.woff,.ttf,.otf"
                  disabled={fontUploading}
                  onChange={handleCustomFontUpload}
                  className="hidden"
                />
              </label>

              {hostedFonts.length > 0 && (
                <div className="space-y-1 pt-1">
                  <p className="text-[11px] text-[#91919E]">Or pick from your uploaded fonts:</p>
                  {hostedFonts.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        commitChange((p) => ({
                          ...p,
                          appearance: {
                            ...p.appearance,
                            customFontUrl: f.url,
                            customFontName: f.fileName.replace(/\.[^.]+$/, ''),
                          },
                        }));
                        setShowFontModal(false);
                      }}
                      className={`w-full px-3 py-1.5 rounded-lg border text-left text-xs flex items-center justify-between cursor-pointer ${
                        draft.appearance.customFontUrl === f.url
                          ? 'border-[#9B87F5] bg-[#9B87F5]/15'
                          : 'border-[#26262E] bg-[#141419]'
                      }`}
                    >
                      <span className="truncate">{f.fileName}</span>
                      <span className="text-[10px] text-[#9B87F5] shrink-0">Apply</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {PROFILE_FONTS.map((f) => {
                const locked = f.premiumOnly && !isPremium;
                const active = !draft.appearance.customFontUrl && draft.appearance.fontFamily === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      commitChange((p) => ({
                        ...p,
                        appearance: { ...p.appearance, fontFamily: f.id, customFontUrl: '', customFontName: '' },
                      }));
                      setShowFontModal(false);
                    }}
                    style={{ fontFamily: f.cssFamily }}
                    className={`w-full px-4 py-3 rounded-xl border text-left text-sm flex items-center justify-between transition-colors ${
                      active
                        ? 'bg-[#9B87F5]/15 border-[#9B87F5] text-[#F5F5F7]'
                        : 'bg-[#101014] border-[#26262E] text-[#F5F5F7] hover:border-[#3A3A46]'
                    } disabled:opacity-45 cursor-pointer`}
                  >
                    <span>{f.label}</span>
                    {locked && <span className="text-[11px] font-sans text-[#9B87F5]">Premium</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Manage Second Tab Modal */}
      {showSecondTabModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Manage Second Tab</h2>
              <button type="button" onClick={() => setShowSecondTabModal(false)} className="text-[#91919E] hover:text-[#F5F5F7] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                commitChange((p) => ({
                  ...p,
                  secondTab: { ...p.secondTab, enabled: !p.secondTab.enabled },
                }))
              }
              className={`w-full py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                draft.secondTab.enabled
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#1B1B22] border-[#26262E] text-[#F5F5F7]'
              }`}
            >
              {draft.secondTab.enabled ? 'Disable Second Tab' : 'Enable Second Tab'}
            </button>

            <div className="grid grid-cols-3 gap-2">
              {(['youtube', 'spotify', 'discord', 'telegram', 'roblox', 'github', 'lastfm'] as const).map((plat) => (
                <button
                  key={plat}
                  type="button"
                  onClick={() =>
                    commitChange((p) => ({
                      ...p,
                      secondTab: { ...p.secondTab, platform: plat },
                    }))
                  }
                  className={`py-2 px-3 rounded-xl border text-xs capitalize cursor-pointer ${
                    draft.secondTab.platform === plat
                      ? 'border-[#9B87F5] bg-[#9B87F5]/15 text-[#F5F5F7]'
                      : 'border-[#26262E] bg-[#101014] text-[#91919E]'
                  }`}
                >
                  {plat}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={draft.secondTab.label}
              onChange={(e) =>
                commitChange((p) => ({
                  ...p,
                  secondTab: { ...p.secondTab, label: e.target.value },
                }))
              }
              placeholder="Card Label"
              className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm"
            />
            <input
              type="url"
              value={draft.secondTab.url}
              onChange={(e) =>
                commitChange((p) => ({
                  ...p,
                  secondTab: { ...p.secondTab, url: e.target.value },
                }))
              }
              placeholder="https://..."
              className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm"
            />

            <button
              type="button"
              onClick={() => setShowSecondTabModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Avatar Crop & Reposition Modal */}
      <AvatarCropModal
        open={cropOpen}
        file={cropFile}
        uploading={avatarUploading}
        progress={avatarProgress}
        error={avatarError}
        onCancelUpload={() => avatarAbortRef.current?.abort()}
        onClose={() => {
          setCropOpen(false);
          setCropFile(null);
          setAvatarError('');
        }}
        onConfirmUpload={handleConfirmAvatarUpload}
      />
    </div>
  );
}
