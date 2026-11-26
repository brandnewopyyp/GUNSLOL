import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  Lock,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  isSafeExternalUrl,
  isSafeSocialUrl,
  normalizeSocialInput,
  PRESET_IMAGES,
  PROFILE_LAYOUTS,
  SOCIAL_PLATFORM_MAP,
  SOCIAL_PLATFORMS,
} from '../../lib/constants';
import { listUserFiles, updatePublicProfile } from '../../lib/voidService';
import { CustomButton, MediaFileRecord, ProfileLayoutId, SocialLink, SocialPlatform } from '../../types/void';
import { getPlatformBrandColor, PlatformIcon } from '../../components/SocialIcons';
import { ProfileRenderer } from '../../components/profile/ProfileRenderer';

export function LinksManagerPage() {
  const { profile } = useAuth();
  const [links, setLinks] = useState<SocialLink[]>([]);
  const [buttons, setButtons] = useState<CustomButton[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  // Drag-and-drop reorder state
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  // Modal state for adding / editing a social platform link
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);
  const [modalPlatform, setModalPlatform] = useState<SocialPlatform>('discord');
  const [modalInput, setModalInput] = useState('');
  const [modalTitle, setModalTitle] = useState('');
  const [modalMode, setModalMode] = useState<'icon' | 'button'>('icon');
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    if (profile) {
      setLinks(profile.socialLinks || []);
      setButtons(profile.customButtons || []);
    }
  }, [profile]);

  if (!profile) return null;

  const persistLinks = async (nextLinks: SocialLink[], nextButtons: CustomButton[] = buttons) => {
    setSaving(true);
    setError('');
    try {
      await updatePublicProfile(profile.uid, {
        socialLinks: nextLinks,
        customButtons: nextButtons,
      });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save links.');
    } finally {
      setSaving(false);
    }
  };

  const openModalForPlatform = (platform: SocialPlatform, forceNew = false) => {
    setModalError('');
    const existing = !forceNew ? links.find((l) => l.platform === platform) : undefined;
    if (existing) {
      setEditingLinkId(existing.id);
      setModalPlatform(existing.platform);
      setModalInput(existing.url);
      setModalTitle(existing.title);
      setModalMode(existing.displayMode);
    } else {
      setEditingLinkId(null);
      setModalPlatform(platform);
      setModalInput('');
      setModalTitle(SOCIAL_PLATFORM_MAP[platform]?.label || 'Link');
      setModalMode('icon');
    }
    setModalOpen(true);
  };

  const openModalForEdit = (link: SocialLink) => {
    setModalError('');
    setEditingLinkId(link.id);
    setModalPlatform(link.platform);
    setModalInput(link.url);
    setModalTitle(link.title);
    setModalMode(link.displayMode);
    setModalOpen(true);
  };

  const normalizedPreview = normalizeSocialInput(modalPlatform, modalInput);
  const modalMeta = SOCIAL_PLATFORM_MAP[modalPlatform] || SOCIAL_PLATFORM_MAP.custom;
  const modalBrandColor = getPlatformBrandColor(modalPlatform);

  const handleSaveModalLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');

    const normalizedUrl = normalizeSocialInput(modalPlatform, modalInput);
    if (!isSafeSocialUrl(normalizedUrl, modalPlatform)) {
      setModalError(
        modalPlatform === 'email'
          ? 'Enter a valid email address (e.g. you@example.com).'
          : 'Enter a valid username, handle, or http(s):// URL.'
      );
      return;
    }

    const cleanTitle = modalTitle.trim().slice(0, 60) || modalMeta.label;
    let nextLinks: SocialLink[];

    if (editingLinkId) {
      nextLinks = links.map((l) =>
        l.id === editingLinkId
          ? {
              ...l,
              platform: modalPlatform,
              title: cleanTitle,
              url: normalizedUrl,
              displayMode: modalMode,
              color: modalBrandColor,
            }
          : l
      );
    } else {
      if (links.length >= 30) {
        setModalError('Maximum 30 social links reached.');
        return;
      }
      const newItem: SocialLink = {
        id: `lnk_${Date.now().toString(36)}`,
        platform: modalPlatform,
        title: cleanTitle,
        url: normalizedUrl,
        displayMode: modalMode,
        color: modalBrandColor,
        enabled: true,
      };
      nextLinks = [...links, newItem];
    }

    setLinks(nextLinks);
    setModalOpen(false);
    await persistLinks(nextLinks);
  };

  const handleDeleteFromModal = async () => {
    if (!editingLinkId) return;
    const nextLinks = links.filter((l) => l.id !== editingLinkId);
    setLinks(nextLinks);
    setModalOpen(false);
    await persistLinks(nextLinks);
  };

  const moveLink = (idx: number, dir: -1 | 1) => {
    const next = [...links];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setLinks(next);
  };

  const handleDropReorder = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) {
      setDragIdx(null);
      setDragOverIdx(null);
      return;
    }
    const next = [...links];
    const [moved] = next.splice(dragIdx, 1);
    next.splice(targetIdx, 0, moved);
    setLinks(next);
    setDragIdx(null);
    setDragOverIdx(null);
  };

  const handleSave = async () => {
    setError('');
    for (const btn of buttons) {
      if (btn.url.trim() && !isSafeExternalUrl(btn.url)) {
        setError(`Custom button "${btn.title || 'Untitled'}" requires a valid http:// or https:// URL.`);
        return;
      }
    }
    await persistLinks(links, buttons);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Social Links & Custom Buttons</h1>
          <p className="text-sm text-[#91919E] mt-1">
            Select any platform icon below to connect your handle, reorder via drag-and-drop, or fine-tune icon appearance in the Studio.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <RouterLink
            to="/dashboard/customize"
            className="px-3.5 py-2 rounded-xl bg-[#141419] border border-[#26262E] hover:border-[#9B87F5]/60 text-xs font-medium text-[#F5F5F7] inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#9B87F5]" />
            Icon Styling
          </RouterLink>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            {saving ? 'Saving...' : saved ? 'Saved' : 'Save Changes'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Platform Icon Selector Grid */}
      <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Social Platforms ({SOCIAL_PLATFORMS.length})</h2>
            <p className="text-xs text-[#91919E] mt-0.5">
              Click any icon to connect or edit. Connected platforms show a violet status indicator.
            </p>
          </div>
          <span className="text-xs font-mono-data text-[#91919E]">
            {links.length} / 30 connected
          </span>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2.5">
          {SOCIAL_PLATFORMS.map((platform) => {
            const count = links.filter((l) => l.platform === platform.id).length;
            const isConnected = count > 0;
            const brandColor = getPlatformBrandColor(platform.id);
            return (
              <button
                key={platform.id}
                type="button"
                onClick={() => openModalForPlatform(platform.id)}
                title={`${platform.label}${isConnected ? ' (Connected)' : ''}`}
                aria-label={`Configure ${platform.label}`}
                className={`group relative rounded-xl p-3 flex flex-col items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                  isConnected
                    ? 'bg-[#1A1826] border-[#9B87F5]/65 shadow-[0_0_18px_rgba(155,135,245,0.16)]'
                    : 'bg-[#101014] border-[#26262E] hover:border-[#3E3E4C] hover:bg-[#17171E]'
                }`}
              >
                {isConnected && (
                  <span
                    className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#9B87F5] text-[#08080B] text-[10px] font-bold flex items-center justify-center"
                  >
                    {count > 1 ? count : <Check className="w-2.5 h-2.5" />}
                  </span>
                )}
                <span
                  className="w-9 h-9 rounded-lg bg-[#141419]/90 border border-[#26262E] group-hover:scale-105 transition-transform flex items-center justify-center"
                  style={{ color: brandColor }}
                >
                  <PlatformIcon platform={platform.id} className="w-5 h-5" />
                </span>
                <span className="text-[10px] font-medium text-[#91919E] group-hover:text-[#F5F5F7] truncate max-w-full">
                  {platform.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Connected Links List (Drag & Drop + Order + Quick Actions) */}
      <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div>
            <h2 className="text-base font-semibold">Connected Links ({links.length})</h2>
            <p className="text-xs text-[#91919E]">
              Drag handles to reorder how icons appear on your profile, then click Save Changes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openModalForPlatform('custom', true)}
            className="px-3 py-1.5 rounded-xl bg-[#1B1B22] border border-[#26262E] hover:border-[#9B87F5]/50 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#9B87F5]" />
            Add Custom Link
          </button>
        </div>

        {links.length === 0 ? (
          <p className="text-sm text-[#91919E] rounded-xl bg-[#101014] border border-[#26262E] px-4 py-4">
            No social links connected yet. Pick any platform from the icon grid above.
          </p>
        ) : (
          <div className="space-y-2.5">
            {links.map((link, idx) => {
              const brandColor = getPlatformBrandColor(link.platform);
              const isDropTarget = dragOverIdx === idx && dragIdx !== idx;
              return (
                <div
                  key={link.id}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverIdx(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverIdx === idx) setDragOverIdx(null);
                  }}
                  onDrop={() => handleDropReorder(idx)}
                  onDragEnd={() => {
                    setDragIdx(null);
                    setDragOverIdx(null);
                  }}
                  className={`rounded-xl bg-[#101014] border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isDropTarget
                      ? 'border-[#9B87F5] bg-[#9B87F5]/10'
                      : 'border-[#26262E] hover:border-[#363642]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="text-[#91919E] hover:text-[#F5F5F7] cursor-grab active:cursor-grabbing shrink-0"
                      title="Drag to reorder"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                    <div
                      className="w-9 h-9 rounded-lg bg-[#1B1B22] border border-[#26262E] flex items-center justify-center shrink-0"
                      style={{ color: brandColor }}
                    >
                      <PlatformIcon platform={link.platform} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate text-[#F5F5F7]">{link.title}</p>
                      <p className="text-xs text-[#91919E] truncate">{link.url}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setLinks((prev) =>
                          prev.map((l, i) =>
                            i === idx ? { ...l, displayMode: l.displayMode === 'icon' ? 'button' : 'icon' } : l
                          )
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#1B1B22] text-xs text-[#91919E] hover:text-[#F5F5F7] cursor-pointer"
                    >
                      {link.displayMode === 'icon' ? 'Icon Row' : 'Button'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setLinks((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, enabled: !l.enabled } : l))
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg text-xs cursor-pointer ${
                        link.enabled ? 'bg-emerald-500/15 text-emerald-300' : 'bg-[#1B1B22] text-[#91919E]'
                      }`}
                    >
                      {link.enabled ? 'Enabled' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openModalForEdit(link)}
                      aria-label={`Edit ${link.title}`}
                      className="p-1.5 rounded-lg bg-[#1B1B22] text-[#91919E] hover:text-[#F5F5F7] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveLink(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move link up"
                      className="p-1.5 rounded-lg bg-[#1B1B22] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveLink(idx, 1)}
                      disabled={idx === links.length - 1}
                      aria-label="Move link down"
                      className="p-1.5 rounded-lg bg-[#1B1B22] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setLinks((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Delete ${link.title}`}
                      className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Optional Custom Action Buttons Section */}
      <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Custom Action Buttons ({buttons.length})</h2>
            <p className="text-xs text-[#91919E] mt-0.5">
              Optional full-width buttons rendered below your social icon row (can also be toggled in Customize Studio).
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setButtons((prev) => [
                ...prev,
                {
                  id: `btn_${Date.now().toString(36)}`,
                  title: 'My Link',
                  url: 'https://example.com',
                  showUrl: true,
                  shadow: true,
                  radius: 14,
                  align: 'center',
                  enabled: true,
                },
              ])
            }
            className="px-3 py-1.5 rounded-xl bg-[#1B1B22] border border-[#26262E] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#9B87F5]" />
            Add Button
          </button>
        </div>

        <div className="space-y-3">
          {buttons.map((btn, idx) => (
            <div key={btn.id} className="rounded-xl bg-[#101014] border border-[#26262E] p-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
              <input
                type="text"
                value={btn.title}
                onChange={(e) =>
                  setButtons((prev) => prev.map((b, i) => (i === idx ? { ...b, title: e.target.value } : b)))
                }
                placeholder="Button Title"
                className="rounded-lg bg-[#141419] border border-[#26262E] px-3 py-2 text-sm"
              />
              <input
                type="url"
                value={btn.url}
                onChange={(e) =>
                  setButtons((prev) => prev.map((b, i) => (i === idx ? { ...b, url: e.target.value } : b)))
                }
                placeholder="https://example.com"
                className="rounded-lg bg-[#141419] border border-[#26262E] px-3 py-2 text-sm"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setButtons((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-2 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add / Edit Platform Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveModalLink}
            className="w-full max-w-md rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl bg-[#101014] border border-[#26262E] flex items-center justify-center shrink-0"
                  style={{
                    color: modalBrandColor,
                    boxShadow: `0 0 18px ${modalBrandColor}26`,
                  }}
                >
                  <PlatformIcon platform={modalPlatform} className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[#F5F5F7]">
                    {editingLinkId ? `Edit ${modalMeta.label}` : `Connect ${modalMeta.label}`}
                  </h2>
                  <p className="text-[11px] text-[#91919E]">
                    Enter your handle or full destination URL
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#91919E] hover:text-[#F5F5F7] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editingLinkId && (
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => openModalForPlatform(modalPlatform, true)}
                  className="text-[11px] text-[#9B87F5] hover:underline cursor-pointer"
                >
                  + Add another {modalMeta.label} link instead
                </button>
              </div>
            )}

            {modalError && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
                {modalError}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#91919E] mb-1.5">
                {modalPlatform === 'email' ? 'Email Address' : 'Username or URL'}
              </label>
              <input
                type="text"
                autoFocus
                required
                value={modalInput}
                onChange={(e) => setModalInput(e.target.value)}
                placeholder={modalMeta.placeholder}
                className="w-full rounded-xl bg-[#101014] border border-[#26262E] focus:border-[#9B87F5] px-3.5 py-2.5 text-sm text-[#F5F5F7] focus:outline-none"
              />
              {modalInput.trim() && (
                <p
                  className={`mt-1.5 text-[11px] truncate ${
                    isSafeSocialUrl(normalizedPreview, modalPlatform) ? 'text-emerald-400' : 'text-[#91919E]'
                  }`}
                >
                  Destination: {normalizedPreview}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#91919E] mb-1.5">Display Label</label>
                <input
                  type="text"
                  maxLength={60}
                  value={modalTitle}
                  onChange={(e) => setModalTitle(e.target.value)}
                  placeholder={modalMeta.label}
                  className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-xs text-[#F5F5F7]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#91919E] mb-1.5">Display Style</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['icon', 'button'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setModalMode(mode)}
                      className={`py-2 rounded-xl border text-xs font-medium capitalize cursor-pointer ${
                        modalMode === mode
                          ? 'border-[#9B87F5] bg-[#9B87F5]/15 text-[#F5F5F7]'
                          : 'border-[#26262E] bg-[#101014] text-[#91919E]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#26262E]">
              {editingLinkId ? (
                <button
                  type="button"
                  onClick={handleDeleteFromModal}
                  className="px-3.5 py-2 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 hover:bg-rose-500/20 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#1B1B22] border border-[#26262E] text-xs font-medium text-[#91919E] hover:text-[#F5F5F7] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#9B87F5] hover:bg-[#AA99F8] text-[#08080B] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Save Link
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function LayoutSettingsPage() {
  const { profile, isPremium } = useAuth();
  const [selectedLayout, setSelectedLayout] = useState<ProfileLayoutId>('classic-glass');
  const [buttons, setButtons] = useState<CustomButton[]>([]);
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('center');
  const [showUrl, setShowUrl] = useState(true);
  const [shadow, setShadow] = useState(true);
  const [radius, setRadius] = useState(14);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (profile) {
      setSelectedLayout(profile.layout);
      setButtons(profile.customButtons || []);
      const first = profile.customButtons?.[0];
      if (first) {
        setAlign(first.align);
        setShowUrl(first.showUrl);
        setShadow(first.shadow);
        setRadius(first.radius);
      }
    }
  }, [profile]);

  if (!profile) return null;

  const applyButtonSettings = async () => {
    setSaving(true);
    const updatedButtons = buttons.map((b) => ({
      ...b,
      align,
      showUrl,
      shadow,
      radius,
    }));
    await updatePublicProfile(profile.uid, {
      layout: selectedLayout,
      customButtons: updatedButtons,
    });
    setSaving(false);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Profile Layout & Button Styling</h1>
          <p className="text-sm text-[#91919E] mt-1">Choose one of eight layouts and customize button geometry.</p>
        </div>
        <button
          type="button"
          onClick={applyButtonSettings}
          disabled={saving}
          className="px-4 py-2 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          {saving ? 'Saving...' : saved ? 'Saved' : 'Apply Layout'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {PROFILE_LAYOUTS.map((l) => {
          const locked = l.premiumOnly && !isPremium;
          const active = selectedLayout === l.id;
          return (
            <button
              key={l.id}
              type="button"
              disabled={locked}
              onClick={() => setSelectedLayout(l.id)}
              className={`rounded-2xl p-5 border text-left transition-colors ${
                active
                  ? 'bg-[#9B87F5]/15 border-[#9B87F5]'
                  : 'bg-[#141419] border-[#26262E] hover:border-[#3A3A46]'
              } disabled:opacity-50 cursor-pointer`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-[#F5F5F7]">{l.name}</span>
                {locked && <Lock className="w-3.5 h-3.5 text-[#9B87F5]" />}
              </div>
              <p className="text-xs text-[#91919E] leading-relaxed">{l.description}</p>
            </button>
          );
        })}
      </div>

      {/* Simplistic Button Layout Settings matching image_ec3e6de3.png */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-6 space-y-5">
          <h2 className="text-base font-semibold">Button Styling Settings</h2>
          <div>
            <label className="block text-xs text-[#91919E] mb-1.5">Button Text Align</label>
            <select
              value={align}
              onChange={(e) => setAlign(e.target.value as 'left' | 'center' | 'right')}
              className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2.5 text-sm"
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </div>
          <label className="flex items-center justify-between text-sm cursor-pointer">
            <span>Show URL on button</span>
            <input type="checkbox" checked={showUrl} onChange={(e) => setShowUrl(e.target.checked)} className="accent-[#9B87F5]" />
          </label>
          <label className="flex items-center justify-between text-sm cursor-pointer">
            <span>Button Shadow</span>
            <input type="checkbox" checked={shadow} onChange={(e) => setShadow(e.target.checked)} className="accent-[#9B87F5]" />
          </label>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#91919E]">Button Border Radius</span>
              <span className="font-mono-data">{radius}px</span>
            </div>
            <input
              type="range"
              min={6}
              max={30}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="w-full accent-[#9B87F5]"
            />
          </div>
        </div>

        <div className="rounded-2xl bg-[#101014] border border-[#26262E] overflow-hidden min-h-[420px]">
          <ProfileRenderer
            previewMode
            profile={{
              ...profile,
              layout: selectedLayout,
              customButtons: buttons.map((b) => ({ ...b, align, showUrl, shadow, radius })),
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function AssetsPage() {
  const { profile } = useAuth();
  const [files, setFiles] = useState<MediaFileRecord[]>([]);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [bgImageUrl, setBgImageUrl] = useState('');
  const [bgVideoUrl, setBgVideoUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (profile) {
      setAvatarUrl(profile.avatarUrl || '');
      setBannerUrl(profile.bannerUrl || '');
      setBgImageUrl(profile.appearance.backgroundImageUrl || '');
      setBgVideoUrl(profile.appearance.backgroundVideoUrl || '');
      listUserFiles(profile.uid).then(setFiles).catch(() => undefined);
    }
  }, [profile]);

  if (!profile) return null;

  const handleSave = async () => {
    setSaving(true);
    await updatePublicProfile(profile.uid, {
      avatarUrl: avatarUrl.trim(),
      bannerUrl: bannerUrl.trim(),
      appearance: {
        ...profile.appearance,
        backgroundImageUrl: bgImageUrl.trim(),
        backgroundVideoUrl: bgVideoUrl.trim(),
      },
    });
    setSaving(false);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Profile Media Assets</h1>
          <p className="text-sm text-[#91919E] mt-1">Assign avatar, banner, and background media from your hosted files or built-in presets.</p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          {saving ? 'Saving...' : saved ? 'Saved' : 'Save Assets'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-6 space-y-4">
          <h2 className="text-base font-semibold">Asset URLs</h2>
          <div>
            <label className="block text-xs text-[#91919E] mb-1">Avatar URL</label>
            <input type="text" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-[#91919E] mb-1">Banner URL</label>
            <input type="text" value={bannerUrl} onChange={(e) => setBannerUrl(e.target.value)} className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-[#91919E] mb-1">Background Image URL</label>
            <input type="text" value={bgImageUrl} onChange={(e) => setBgImageUrl(e.target.value)} className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-[#91919E] mb-1">Background Video URL (MP4/WEBM)</label>
            <input type="text" value={bgVideoUrl} onChange={(e) => setBgVideoUrl(e.target.value)} className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm" />
          </div>
        </div>

        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-6 space-y-4">
          <h2 className="text-base font-semibold">Quick Preset Gallery</h2>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Waterline BG', url: PRESET_IMAGES.nightWaterline, target: 'bg' },
              { label: 'Canopy BG', url: PRESET_IMAGES.midnightCanopy, target: 'bg' },
              { label: 'Monolith Avatar', url: PRESET_IMAGES.avatarMonolith, target: 'avatar' },
              { label: 'Studio Portrait', url: PRESET_IMAGES.avatarCreator, target: 'avatar' },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  if (item.target === 'bg') setBgImageUrl(item.url);
                  else setAvatarUrl(item.url);
                }}
                className="rounded-xl overflow-hidden border border-[#26262E] hover:border-[#9B87F5] bg-[#101014] text-left cursor-pointer"
              >
                <img src={item.url} alt="" referrerPolicy="no-referrer" className="w-full h-24 object-cover" />
                <p className="px-3 py-2 text-xs font-medium">{item.label}</p>
              </button>
            ))}
          </div>

          {files.length > 0 && (
            <div className="pt-3 border-t border-[#26262E]">
              <p className="text-xs font-medium text-[#91919E] mb-2">Your Hosted Files ({files.length})</p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {files.map((f) => (
                  <div key={f.id} className="flex items-center justify-between gap-2 text-xs bg-[#101014] px-3 py-2 rounded-lg">
                    <span className="truncate">{f.fileName}</span>
                    <div className="flex gap-1.5 shrink-0">
                      <button type="button" onClick={() => setAvatarUrl(f.url)} className="text-[#9B87F5] hover:underline cursor-pointer">
                        Avatar
                      </button>
                      <button type="button" onClick={() => (f.category === 'video' ? setBgVideoUrl(f.url) : setBgImageUrl(f.url))} className="text-[#9B87F5] hover:underline cursor-pointer">
                        BG
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
