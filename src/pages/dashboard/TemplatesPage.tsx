import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Layers, Plus, Search, Sparkles, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  BUILTIN_THEMES,
  isSafeExternalUrl,
  parseThemeShareCode,
  PROFILE_LAYOUTS,
  serializeThemeShareCode,
} from '../../lib/constants';
import {
  createUserNotification,
  deleteCommunityTheme,
  incrementCommunityThemeUses,
  listPublicCommunityThemes,
  publishCommunityTheme,
  updatePublicProfile,
} from '../../lib/voidService';
import { CommunityThemeRecord } from '../../types/void';

export function TemplatesPage() {
  const { profile, isPremium, isAdmin } = useAuth();
  const [communityThemes, setCommunityThemes] = useState<CommunityThemeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareCodeInput, setShareCodeInput] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Publish modal state
  const [publishOpen, setPublishOpen] = useState(false);
  const [pubTitle, setPubTitle] = useState('');
  const [pubDesc, setPubDesc] = useState('');
  const [pubTags, setPubTags] = useState('glass, dark');
  const [publishing, setPublishing] = useState(false);

  const loadThemes = () => {
    setLoading(true);
    listPublicCommunityThemes()
      .then((items) => {
        setCommunityThemes(items);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    loadThemes();
  }, []);

  const allTags = useMemo(() => {
    const s = new Set<string>(['all']);
    BUILTIN_THEMES.forEach((t) => t.tags.forEach((tg) => s.add(tg)));
    communityThemes.forEach((t) => (t.tags || []).forEach((tg) => s.add(tg)));
    return Array.from(s).slice(0, 10);
  }, [communityThemes]);

  const filteredBuiltins = useMemo(() => {
    const q = search.trim().toLowerCase();
    return BUILTIN_THEMES.filter((t) => {
      if (tagFilter !== 'all' && !t.tags.includes(tagFilter)) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [search, tagFilter]);

  const filteredCommunity = useMemo(() => {
    const q = search.trim().toLowerCase();
    return communityThemes.filter((t) => {
      if (tagFilter !== 'all' && !(t.tags || []).includes(tagFilter)) return false;
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.description.toLowerCase().includes(q) &&
        !t.authorUsername.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [communityThemes, search, tagFilter]);

  if (!profile) return null;

  const resolveSafeLayout = (targetLayout: CommunityThemeRecord['layout']) => {
    const meta = PROFILE_LAYOUTS.find((l) => l.id === targetLayout);
    if (meta?.premiumOnly && !isPremium) {
      return 'classic-glass';
    }
    return targetLayout;
  };

  const applyThemePreset = async (theme: {
    id: string;
    title: string;
    layout: CommunityThemeRecord['layout'];
    appearance: CommunityThemeRecord['appearance'];
    effects: CommunityThemeRecord['effects'];
    isCommunity?: boolean;
  }) => {
    setError('');
    setNotice('');
    setBusyId(theme.id);
    try {
      const nextLayout = resolveSafeLayout(theme.layout);
      await updatePublicProfile(profile.uid, {
        layout: nextLayout,
        appearance: { ...profile.appearance, ...theme.appearance },
        effects: { ...profile.effects, ...theme.effects },
      });
      if (theme.isCommunity) {
        await incrementCommunityThemeUses(theme.id);
        setCommunityThemes((prev) =>
          prev.map((c) => (c.id === theme.id ? { ...c, usesCount: (c.usesCount || 0) + 1 } : c))
        );
      }
      setNotice(`Applied "${theme.title}" to your live profile.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to apply theme.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyShareCode = async (theme: {
    id: string;
    layout: CommunityThemeRecord['layout'];
    appearance: CommunityThemeRecord['appearance'];
    effects: CommunityThemeRecord['effects'];
  }) => {
    try {
      const code = serializeThemeShareCode(theme);
      await navigator.clipboard.writeText(code);
      setCopiedId(theme.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const handleImportCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const parsed = parseThemeShareCode(shareCodeInput);
      const nextLayout = parsed.layout ? resolveSafeLayout(parsed.layout) : profile.layout;
      await updatePublicProfile(profile.uid, {
        layout: nextLayout,
        appearance: { ...profile.appearance, ...parsed.appearance },
        effects: { ...profile.effects, ...parsed.effects },
      });
      setShareCodeInput('');
      setNotice('Share code theme imported and applied to your live profile.');
    } catch {
      setError('Invalid VOID-THEME share code or JSON payload.');
    }
  };

  const handlePublishCurrent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (pubTitle.trim().length < 2) {
      setError('Theme title must be at least 2 characters.');
      return;
    }
    setPublishing(true);
    try {
      const created = await publishCommunityTheme({
        authorUid: profile.uid,
        authorUsername: profile.username,
        title: pubTitle,
        description: pubDesc || `Shared from void.lol/${profile.username}`,
        layout: profile.layout,
        appearance: profile.appearance,
        effects: profile.effects,
        previewImageUrl: profile.appearance.backgroundImageUrl || profile.bannerUrl || '',
        tags: pubTags.split(','),
      });
      setCommunityThemes((prev) => [created, ...prev]);
      await createUserNotification({
        uid: profile.uid,
        title: 'Theme Published to Marketplace',
        body: `"${created.title}" is now discoverable by other VOID.LOL creators.`,
        category: 'system',
        actionUrl: '/dashboard/templates',
      });
      setPublishOpen(false);
      setPubTitle('');
      setPubDesc('');
      setNotice(`Published "${created.title}" to the Community Marketplace.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish theme.');
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteTheme = async (themeId: string) => {
    await deleteCommunityTheme(themeId);
    setCommunityThemes((prev) => prev.filter((t) => t.id !== themeId));
    setNotice('Removed theme from marketplace.');
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-[#9B87F5]" />
            Community Theme Marketplace
          </h1>
          <p className="text-sm text-[#91919E] mt-1">
            Apply curated studio presets, browse community-published styles, or exchange compact VOID-THEME share codes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPublishOpen((o) => !o)}
          className="px-4 py-2.5 rounded-xl bg-[#9B87F5] hover:bg-[#AA99F8] text-[#08080B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Publish My Current Theme
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-xs text-emerald-300">
          {notice}
        </div>
      )}

      {/* Publish Panel */}
      {publishOpen && (
        <form onSubmit={handlePublishCurrent} className="rounded-2xl bg-[#141419] border border-[#9B87F5]/40 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Publish Current Profile Style</h2>
            <span className="text-xs text-[#91919E]">Layout: {profile.layout}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#91919E] mb-1">Theme Name</label>
              <input
                type="text"
                required
                maxLength={64}
                value={pubTitle}
                onChange={(e) => setPubTitle(e.target.value)}
                placeholder="Midnight Glass Noir"
                className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#91919E] mb-1">Tags (comma separated)</label>
              <input
                type="text"
                maxLength={80}
                value={pubTags}
                onChange={(e) => setPubTags(e.target.value)}
                placeholder="glass, neon, minimal"
                className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[#91919E] mb-1">Short Description</label>
            <input
              type="text"
              maxLength={240}
              value={pubDesc}
              onChange={(e) => setPubDesc(e.target.value)}
              placeholder="Atmospheric backdrop with floating avatar and mono typography."
              className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={publishing}
              className="px-4 py-2 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {publishing ? 'Publishing...' : 'Publish to Gallery'}
            </button>
            <button
              type="button"
              onClick={() => setPublishOpen(false)}
              className="px-4 py-2 rounded-xl bg-[#1B1B22] border border-[#26262E] text-xs cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Share Code Quick Importer + Search */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <form onSubmit={handleImportCode} className="lg:col-span-7 flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={shareCodeInput}
            onChange={(e) => setShareCodeInput(e.target.value)}
            placeholder="Paste VOID-THEME:... share code or JSON"
            className="flex-1 rounded-xl bg-[#141419] border border-[#26262E] px-3.5 py-2.5 text-xs font-mono-data"
          />
          <button
            type="submit"
            disabled={!shareCodeInput.trim()}
            className="px-4 py-2.5 rounded-xl bg-[#1B1B22] border border-[#26262E] hover:border-[#9B87F5]/60 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <Upload className="w-3.5 h-3.5 text-[#9B87F5]" />
            Import & Apply
          </button>
        </form>

        <div className="lg:col-span-5 flex items-center gap-2 rounded-xl bg-[#141419] border border-[#26262E] px-3.5 py-2.5">
          <Search className="w-4 h-4 text-[#91919E] shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search themes or creators..."
            className="w-full bg-transparent text-xs focus:outline-none"
          />
        </div>
      </div>

      {/* Tag Chips */}
      <div className="flex flex-wrap items-center gap-2">
        {allTags.map((tg) => (
          <button
            key={tg}
            type="button"
            onClick={() => setTagFilter(tg)}
            className={`px-3 py-1.5 rounded-lg text-xs capitalize transition-colors cursor-pointer ${
              tagFilter === tg
                ? 'bg-[#9B87F5] text-[#08080B] font-semibold'
                : 'bg-[#141419] border border-[#26262E] text-[#91919E] hover:text-[#F5F5F7]'
            }`}
          >
            {tg}
          </button>
        ))}
      </div>

      {/* Curated Studio Templates */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#9B87F5]" />
          Curated VOID.LOL Studio Presets
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredBuiltins.map((preset) => (
            <div
              key={preset.id}
              className="rounded-2xl bg-[#141419] border border-[#26262E] overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="h-36 relative overflow-hidden bg-[#101014] border-b border-[#26262E]">
                  {preset.appearance.backgroundImageUrl && isSafeExternalUrl(preset.appearance.backgroundImageUrl) && (
                    <img
                      src={preset.appearance.backgroundImageUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-75"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#141419] via-transparent to-black/30" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#F5F5F7]">{preset.title}</span>
                    <span className="text-[11px] font-mono-data px-2 py-0.5 rounded-md bg-black/60 border border-white/10 text-[#9B87F5]">
                      {preset.layout}
                    </span>
                  </div>
                </div>
                <div className="p-4 space-y-2">
                  <p className="text-xs text-[#91919E] leading-relaxed">{preset.description}</p>
                  <p className="text-[11px] text-[#91919E]">by @{preset.authorUsername}</p>
                </div>
              </div>

              <div className="px-4 pb-4 flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === preset.id}
                  onClick={() => applyThemePreset(preset)}
                  className="flex-1 py-2 rounded-xl bg-[#9B87F5] hover:bg-[#AA99F8] text-[#08080B] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {busyId === preset.id ? 'Applying...' : 'Apply Theme'}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyShareCode(preset)}
                  className="px-3 py-2 rounded-xl bg-[#1B1B22] border border-[#26262E] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === preset.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-[#9B87F5]" />}
                  {copiedId === preset.id ? 'Copied' : 'Code'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Community Published Themes */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold">Community Published Themes ({filteredCommunity.length})</h2>
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="h-56 rounded-2xl bg-[#141419] border border-[#26262E] animate-pulse" />
            ))}
          </div>
        ) : filteredCommunity.length === 0 ? (
          <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-10 text-center text-sm text-[#91919E]">
            No community themes match your filter yet. Publish your own style above to appear here!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCommunity.map((theme) => (
              <div key={theme.id} className="rounded-2xl bg-[#141419] border border-[#26262E] overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="h-28 relative bg-[#101014] border-b border-[#26262E]">
                    {theme.previewImageUrl && isSafeExternalUrl(theme.previewImageUrl) ? (
                      <img src={theme.previewImageUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover opacity-70" />
                    ) : (
                      <div
                        className="w-full h-full"
                        style={{ backgroundColor: theme.appearance?.backgroundColor || '#101014' }}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#141419] via-transparent to-black/20" />
                    <span className="absolute bottom-2.5 left-3 text-sm font-semibold text-[#F5F5F7] truncate max-w-[85%]">
                      {theme.title}
                    </span>
                  </div>
                  <div className="p-4 space-y-1.5">
                    <p className="text-xs text-[#91919E] line-clamp-2">{theme.description}</p>
                    <div className="flex items-center justify-between text-[11px] text-[#91919E] pt-1">
                      <span>by @{theme.authorUsername}</span>
                      <span className="font-mono-data tabular-nums">{theme.usesCount || 0} uses</span>
                    </div>
                  </div>
                </div>

                <div className="px-4 pb-4 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === theme.id}
                    onClick={() => applyThemePreset({ ...theme, isCommunity: true })}
                    className="flex-1 py-2 rounded-xl bg-[#9B87F5] hover:bg-[#AA99F8] text-[#08080B] text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {busyId === theme.id ? 'Applying...' : 'Apply'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyShareCode(theme)}
                    title="Copy VOID-THEME share code"
                    className="p-2 rounded-xl bg-[#1B1B22] border border-[#26262E] text-xs cursor-pointer"
                  >
                    {copiedId === theme.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-[#9B87F5]" />}
                  </button>
                  {(theme.authorUid === profile.uid || isAdmin) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTheme(theme.id)}
                      title="Delete theme"
                      className="p-2 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
