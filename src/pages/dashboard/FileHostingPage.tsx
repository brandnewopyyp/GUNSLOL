import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileAudio,
  FileVideo,
  Image as ImageIcon,
  Search,
  Trash2,
  Type,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  deleteHostedFile,
  getPlatformSettings,
  listUserFiles,
  updateMediaFileMetadata,
  uploadHostedFile,
} from '../../lib/voidService';
import { DEFAULT_PLATFORM_SETTINGS } from '../../lib/constants';
import { MediaFileRecord, PlatformSettings } from '../../types/void';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function FileHostingPage() {
  const { profile, isPremium, getProtectedHeaders } = useAuth();
  const [files, setFiles] = useState<MediaFileRecord[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [filterCat, setFilterCat] = useState<'all' | 'image' | 'video' | 'audio' | 'font'>('all');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  useEffect(() => {
    if (!profile) return;
    setLoading(true);
    Promise.all([listUserFiles(profile.uid), getPlatformSettings()])
      .then(([userFiles, plat]) => {
        setFiles(userFiles);
        setSettings(plat);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [profile]);

  const totalUsedBytes = useMemo(() => files.reduce((acc, f) => acc + (f.sizeBytes || 0), 0), [files]);
  const limitMb = isPremium ? settings.premiumStorageLimitMb : settings.freeStorageLimitMb;
  const limitBytes = limitMb * 1024 * 1024;
  const usedPct = Math.min(100, Math.round((totalUsedBytes / limitBytes) * 100));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files.filter((f) => {
      if (filterCat !== 'all' && f.category !== filterCat) return false;
      if (q && !f.fileName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [files, filterCat, search]);

  if (!profile) return null;

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0];
    setError('');
    if (totalUsedBytes + file.size > limitBytes) {
      setError(`Storage limit reached (${limitMb} MB). Upgrade to Premium or remove unused files.`);
      return;
    }

    setUploading(true);
    setProgress(10);
    try {
      const headers = await getProtectedHeaders();
      if (!headers.Authorization) throw new Error('Authentication required');
      const created = await uploadHostedFile({
        idToken: '',
        authHeaders: headers,
        uid: profile.uid,
        file,
        visibility: 'public',
        onProgress: setProgress,
      });
      setFiles((prev) => [created, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleCopy = async (file: MediaFileRecord) => {
    const fullUrl = `${window.location.origin}${file.url}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedId(file.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleDelete = async (file: MediaFileRecord) => {
    try {
      const headers = await getProtectedHeaders();
      if (!headers.Authorization) return;
      await deleteHostedFile(headers, file);
      setFiles((prev) => prev.filter((f) => f.id !== file.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleToggleVisibility = async (file: MediaFileRecord) => {
    const next = file.visibility === 'public' ? 'private' : 'public';
    await updateMediaFileMetadata(file.id, { visibility: next });
    setFiles((prev) => prev.map((f) => (f.id === file.id ? { ...f, visibility: next } : f)));
  };

  const handleRenameSubmit = async (file: MediaFileRecord) => {
    const next = renameValue.trim();
    if (!next) {
      setRenamingId(null);
      return;
    }
    await updateMediaFileMetadata(file.id, { fileName: next });
    setFiles((prev) => prev.map((f) => (f.id === file.id ? { ...f, fileName: next } : f)));
    setRenamingId(null);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Secure Media & Font Hosting</h1>
          <p className="text-sm text-[#91919E] mt-1">
            Signature-verified hosting for PNG, JPG, WEBP, GIF, MP4, WEBM, MP3, WAV, OGG, M4A, WOFF2, WOFF, TTF, and OTF assets.
          </p>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-xs text-[#91919E] tabular-nums">
            {formatBytes(totalUsedBytes)} / {limitMb} MB used ({usedPct}%)
          </p>
          <div className="w-44 h-2 rounded-full bg-[#1B1B22] mt-1.5 overflow-hidden">
            <div className="h-full bg-[#9B87F5]" style={{ width: `${usedPct}%` }} />
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Drag & Drop Upload Zone */}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFilesSelected(e.dataTransfer.files);
        }}
        className={`block rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-colors cursor-pointer ${
          dragOver ? 'border-[#9B87F5] bg-[#9B87F5]/10' : 'border-[#26262E] bg-[#141419] hover:border-[#3A3A46]'
        }`}
      >
        <UploadCloud className="w-8 h-8 text-[#9B87F5] mx-auto mb-3" />
        <p className="text-sm font-semibold">
          {uploading ? `Uploading & verifying signature (${progress}%)...` : 'Drop a media or font file here or click to browse'}
        </p>
        <p className="mt-1 text-xs text-[#91919E]">
          Max 50 MB per file · Arbitrary HTML, SVG, and executable uploads are blocked
        </p>
        <input
          type="file"
          accept=".png,.jpg,.jpeg,.webp,.gif,.mp4,.webm,.mp3,.wav,.ogg,.m4a,.woff2,.woff,.ttf,.otf"
          onChange={(e) => handleFilesSelected(e.target.files)}
          className="hidden"
        />
      </label>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#141419] border border-[#26262E]">
          {(['all', 'image', 'video', 'audio', 'font'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer transition-colors ${
                filterCat === cat ? 'bg-[#9B87F5] text-[#08080B]' : 'text-[#91919E] hover:text-[#F5F5F7]'
              }`}
            >
              {cat === 'font' ? 'Fonts' : cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-[#141419] border border-[#26262E] px-3 py-2 w-full sm:w-auto">
          <Search className="w-4 h-4 text-[#91919E] shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search files..."
            className="bg-transparent text-xs text-[#F5F5F7] focus:outline-none w-full sm:w-44"
          />
        </div>
      </div>

      {/* File Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-52 rounded-2xl bg-[#141419] border border-[#26262E] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-12 text-center text-sm text-[#91919E]">
          No uploaded files match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((f) => (
            <div key={f.id} className="rounded-2xl bg-[#141419] border border-[#26262E] overflow-hidden flex flex-col">
              <div className="h-40 bg-[#101014] flex items-center justify-center overflow-hidden">
                {f.category === 'image' ? (
                  <img src={f.url} alt={f.fileName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                ) : f.category === 'video' ? (
                  <video src={f.url} controls className="w-full h-full object-cover" />
                ) : f.category === 'font' ? (
                  <div className="p-4 w-full flex flex-col items-center justify-center gap-2 text-center">
                    <div className="w-10 h-10 rounded-xl bg-[#9B87F5]/15 border border-[#9B87F5]/30 flex items-center justify-center">
                      <Type className="w-5 h-5 text-[#9B87F5]" />
                    </div>
                    <p className="text-xl font-bold tracking-tight text-[#F5F5F7]">Aa Bb 123</p>
                    <span className="text-[11px] font-mono-data text-[#91919E] uppercase">{f.mimeType.split('/').pop()}</span>
                  </div>
                ) : (
                  <div className="p-4 w-full flex flex-col items-center gap-3">
                    <FileAudio className="w-8 h-8 text-[#9B87F5]" />
                    <audio src={f.url} controls className="w-full h-8" />
                  </div>
                )}
              </div>

              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  {renamingId === f.id ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        className="flex-1 rounded-lg bg-[#101014] border border-[#26262E] px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleRenameSubmit(f)}
                        className="px-2 py-1 rounded-lg bg-[#9B87F5] text-[#08080B] text-xs font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm font-medium truncate">{f.fileName}</p>
                  )}
                  <p className="mt-1 text-xs text-[#91919E] flex items-center gap-2 tabular-nums">
                    {f.category === 'image' ? (
                      <ImageIcon className="w-3 h-3" />
                    ) : f.category === 'video' ? (
                      <FileVideo className="w-3 h-3" />
                    ) : f.category === 'font' ? (
                      <Type className="w-3 h-3" />
                    ) : (
                      <FileAudio className="w-3 h-3" />
                    )}
                    <span>{formatBytes(f.sizeBytes)}</span>
                    <span>·</span>
                    <span className="capitalize">{f.visibility}</span>
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#26262E]">
                  <button
                    type="button"
                    onClick={() => handleCopy(f)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1B1B22] hover:bg-[#23232D] text-xs cursor-pointer"
                  >
                    {copiedId === f.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-[#9B87F5]" />}
                    {copiedId === f.id ? 'Copied' : 'Copy URL'}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      title="Toggle public/private"
                      onClick={() => handleToggleVisibility(f)}
                      className="p-1.5 rounded-lg bg-[#1B1B22] hover:bg-[#23232D] cursor-pointer"
                    >
                      {f.visibility === 'public' ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-[#91919E]" />}
                    </button>
                    <button
                      type="button"
                      title="Rename file"
                      onClick={() => {
                        setRenamingId(f.id);
                        setRenameValue(f.fileName);
                      }}
                      className="p-1.5 rounded-lg bg-[#1B1B22] hover:bg-[#23232D] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete file"
                      onClick={() => handleDelete(f)}
                      className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
