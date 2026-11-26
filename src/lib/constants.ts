import {
  AppearanceConfig,
  BadgeId,
  DiscordConnection,
  EffectsConfig,
  MusicConfig,
  PlatformSettings,
  ProfileLayoutId,
  ProfileMetadataConfig,
  PublicProfile,
  SecondTabConfig,
  SocialPlatform,
} from '../types/void';

export const PRESET_IMAGES = {
  heroAtmosphere: '/src/assets/images/hero_void_atmosphere_1795716049927.jpg',
  nightWaterline: '/src/assets/images/preset_night_waterline_1795716051498.jpg',
  midnightCanopy: '/src/assets/images/preset_midnight_canopy_1795716051663.jpg',
  avatarCreator: '/src/assets/images/avatar_void_creator_1795716051655.jpg',
  avatarMonolith: '/src/assets/images/avatar_obsidian_monolith_1795716051679.jpg',
};

export const RESERVED_USERNAMES = new Set([
  'admin', 'administrator', 'staff', 'mod', 'moderator', 'support',
  'void', 'voidlol', 'system', 'root', 'api', 'dashboard', 'login',
  'register', 'forgot-password', 'reset-password', 'pricing', 'features',
  'leaderboard', 'help', 'terms', 'privacy', 'community-guidelines',
  'copyright', 'report', 'uploads', 'assets', 'verify', 'official',
]);

export const PROFILE_LAYOUTS: Array<{
  id: ProfileLayoutId;
  name: string;
  description: string;
  premiumOnly: boolean;
}> = [
  { id: 'classic-glass', name: 'Classic Glass', description: 'Centered obsidian glass card with subtle border and atmospheric backdrop.', premiumOnly: false },
  { id: 'minimal', name: 'Minimal', description: 'Distraction-free clean typography and slim action bar.', premiumOnly: false },
  { id: 'transparent', name: 'Transparent', description: 'Borderless floating identity resting directly over your backdrop.', premiumOnly: false },
  { id: 'compact', name: 'Compact', description: 'Tight horizontal header strip built for fast link discovery.', premiumOnly: false },
  { id: 'floating-card', name: 'Floating Card', description: 'Elevated card with soft ambient drop depth and banner header.', premiumOnly: true },
  { id: 'split-screen', name: 'Split Screen', description: 'Asymmetric two-column showcase separating bio and interactive links.', premiumOnly: true },
  { id: 'vertical-creator', name: 'Vertical Creator', description: 'Full-height stacked creator deck with media showcase priority.', premiumOnly: true },
  { id: 'expanded', name: 'Expanded Grid', description: 'Wide bento-inspired profile canvas for multi-link portfolios.', premiumOnly: true },
];

export const PROFILE_FONTS: Array<{ id: string; label: string; cssFamily: string; premiumOnly: boolean }> = [
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', cssFamily: "'Plus Jakarta Sans', sans-serif", premiumOnly: false },
  { id: 'DM Sans', label: 'DM Sans', cssFamily: "'DM Sans', sans-serif", premiumOnly: false },
  { id: 'Outfit', label: 'Outfit', cssFamily: "'Outfit', sans-serif", premiumOnly: false },
  { id: 'Poppins', label: 'Poppins', cssFamily: "'Poppins', sans-serif", premiumOnly: false },
  { id: 'Fira Code', label: 'Fira Code', cssFamily: "'Fira Code', monospace", premiumOnly: true },
  { id: 'JetBrains Mono', label: 'JetBrains Mono', cssFamily: "'JetBrains Mono', monospace", premiumOnly: true },
  { id: 'Silkscreen', label: 'Array / Pixel', cssFamily: "'Silkscreen', monospace", premiumOnly: true },
];

export const AVATAR_EFFECTS: Array<{ id: NonNullable<EffectsConfig['avatarEffect']>; label: string; description: string }> = [
  { id: 'none', label: 'Static Frame', description: 'Clean crisp avatar frame without idle motion.' },
  { id: 'spin', label: 'Vinyl Spin', description: 'Continuous 16s orbital spin around center.' },
  { id: 'pulse-ring', label: 'Pulse Halo', description: 'Expanding accent aura ring around avatar.' },
  { id: 'float', label: 'Orbital Float', description: 'Subtle zero-gravity vertical levitation.' },
];

export const CURSOR_PRESETS: Array<{ id: EffectsConfig['cursorEffect']; label: string }> = [
  { id: 'none', label: 'Default System Cursor' },
  { id: 'trail', label: 'Obsidian Trail' },
  { id: 'ring', label: 'Ripple Ring' },
  { id: 'spark', label: 'Accent Spark Trail' },
  { id: 'custom', label: 'Custom Uploaded Pointer' },
];

export const BADGE_CATALOG: Record<BadgeId, {
  id: BadgeId;
  name: string;
  description: string;
  color: string;
  serverAssigned: boolean;
}> = {
  founder: { id: 'founder', name: 'Founder', description: 'VOID.LOL founding platform architect.', color: '#F59E0B', serverAssigned: true },
  staff: { id: 'staff', name: 'Staff', description: 'Verified VOID.LOL operations & trust team.', color: '#EF4444', serverAssigned: true },
  developer: { id: 'developer', name: 'Developer', description: 'Core platform engineer & open-source contributor.', color: '#6366F1', serverAssigned: true },
  premium: { id: 'premium', name: 'Premium', description: 'Active VOID.LOL Premium member.', color: '#9B87F5', serverAssigned: true },
  verified: { id: 'verified', name: 'Verified', description: 'Authentic verified creator or public figure.', color: '#38BDF8', serverAssigned: true },
  early_supporter: { id: 'early_supporter', name: 'Early Supporter', description: 'Joined VOID.LOL during its initial launch window.', color: '#EC4899', serverAssigned: true },
  contributor: { id: 'contributor', name: 'Contributor', description: 'Contributed feedback, templates, or tooling.', color: '#10B981', serverAssigned: true },
  bug_hunter: { id: 'bug_hunter', name: 'Bug Hunter', description: 'Responsibly disclosed a verified platform bug.', color: '#22C55E', serverAssigned: true },
  community: { id: 'community', name: 'Community Member', description: 'Active member of the VOID.LOL creator community.', color: '#A78BFA', serverAssigned: false },
  artist: { id: 'artist', name: 'Visual Artist', description: 'Creates original themes, graphics, or music.', color: '#FB7185', serverAssigned: false },
};

export interface SocialPlatformMeta {
  id: SocialPlatform;
  label: string;
  brandColor: string;
  placeholder: string;
  urlPrefix?: string;
  domains: string[];
}

export const SOCIAL_PLATFORMS: SocialPlatformMeta[] = [
  { id: 'snapchat', label: 'Snapchat', brandColor: '#FFFC00', placeholder: 'username or https://snapchat.com/add/username', urlPrefix: 'https://snapchat.com/add/', domains: ['snapchat.com', 'snap.com'] },
  { id: 'youtube', label: 'YouTube', brandColor: '#FF0000', placeholder: '@channel or https://youtube.com/@channel', urlPrefix: 'https://youtube.com/@', domains: ['youtube.com', 'youtu.be'] },
  { id: 'discord', label: 'Discord', brandColor: '#5865F2', placeholder: 'invite code or https://discord.gg/invite', urlPrefix: 'https://discord.gg/', domains: ['discord.gg', 'discord.com', 'discordapp.com'] },
  { id: 'spotify', label: 'Spotify', brandColor: '#1DB954', placeholder: 'https://open.spotify.com/user/...', urlPrefix: 'https://open.spotify.com/user/', domains: ['open.spotify.com', 'spotify.com'] },
  { id: 'instagram', label: 'Instagram', brandColor: '#E4405F', placeholder: '@username or https://instagram.com/username', urlPrefix: 'https://instagram.com/', domains: ['instagram.com', 'instagr.am'] },
  { id: 'x', label: 'X', brandColor: '#FFFFFF', placeholder: '@handle or https://x.com/handle', urlPrefix: 'https://x.com/', domains: ['x.com', 'twitter.com'] },
  { id: 'tiktok', label: 'TikTok', brandColor: '#FF0050', placeholder: '@username or https://tiktok.com/@username', urlPrefix: 'https://tiktok.com/@', domains: ['tiktok.com'] },
  { id: 'telegram', label: 'Telegram', brandColor: '#26A5E4', placeholder: '@username or https://t.me/username', urlPrefix: 'https://t.me/', domains: ['t.me', 'telegram.me', 'telegram.org'] },
  { id: 'soundcloud', label: 'SoundCloud', brandColor: '#FF5500', placeholder: 'username or https://soundcloud.com/artist', urlPrefix: 'https://soundcloud.com/', domains: ['soundcloud.com', 'on.soundcloud.com'] },
  { id: 'github', label: 'GitHub', brandColor: '#F5F5F7', placeholder: 'username or https://github.com/username', urlPrefix: 'https://github.com/', domains: ['github.com'] },
  { id: 'roblox', label: 'Roblox', brandColor: '#E2E8F0', placeholder: 'https://roblox.com/users/12345/profile', urlPrefix: 'https://roblox.com/users/', domains: ['roblox.com'] },
  { id: 'playstation', label: 'PlayStation', brandColor: '#0070D1', placeholder: 'PSN ID or https://psnprofiles.com/id', urlPrefix: 'https://psnprofiles.com/', domains: ['playstation.com', 'psnprofiles.com'] },
  { id: 'xbox', label: 'Xbox', brandColor: '#107C10', placeholder: 'Gamertag or https://xbox.com/play/user/...', urlPrefix: 'https://www.xbox.com/play/user/', domains: ['xbox.com', 'account.xbox.com'] },
  { id: 'apple_music', label: 'Apple Music', brandColor: '#FA243C', placeholder: 'https://music.apple.com/profile/...', urlPrefix: 'https://music.apple.com/profile/', domains: ['music.apple.com'] },
  { id: 'gitlab', label: 'GitLab', brandColor: '#FC6D26', placeholder: 'username or https://gitlab.com/username', urlPrefix: 'https://gitlab.com/', domains: ['gitlab.com'] },
  { id: 'twitch', label: 'Twitch', brandColor: '#9146FF', placeholder: 'channel or https://twitch.tv/channel', urlPrefix: 'https://twitch.tv/', domains: ['twitch.tv'] },
  { id: 'reddit', label: 'Reddit', brandColor: '#FF4500', placeholder: 'username or https://reddit.com/u/username', urlPrefix: 'https://reddit.com/u/', domains: ['reddit.com', 'redd.it'] },
  { id: 'vk', label: 'VK', brandColor: '#0077FF', placeholder: 'username or https://vk.com/username', urlPrefix: 'https://vk.com/', domains: ['vk.com'] },
  { id: 'bluesky', label: 'Bluesky', brandColor: '#0085FF', placeholder: 'handle.bsky.social or https://bsky.app/profile/...', urlPrefix: 'https://bsky.app/profile/', domains: ['bsky.app'] },
  { id: 'linkedin', label: 'LinkedIn', brandColor: '#0A66C2', placeholder: 'username or https://linkedin.com/in/username', urlPrefix: 'https://linkedin.com/in/', domains: ['linkedin.com'] },
  { id: 'steam', label: 'Steam', brandColor: '#66C0F4', placeholder: 'id or https://steamcommunity.com/id/...', urlPrefix: 'https://steamcommunity.com/id/', domains: ['steamcommunity.com', 'steampowered.com'] },
  { id: 'kick', label: 'Kick', brandColor: '#53FC18', placeholder: 'channel or https://kick.com/channel', urlPrefix: 'https://kick.com/', domains: ['kick.com'] },
  { id: 'pinterest', label: 'Pinterest', brandColor: '#E60023', placeholder: 'username or https://pinterest.com/username', urlPrefix: 'https://pinterest.com/', domains: ['pinterest.com', 'pin.it'] },
  { id: 'lastfm', label: 'Last.fm', brandColor: '#D51007', placeholder: 'username or https://last.fm/user/username', urlPrefix: 'https://last.fm/user/', domains: ['last.fm'] },
  { id: 'facebook', label: 'Facebook', brandColor: '#1877F2', placeholder: 'username or https://facebook.com/username', urlPrefix: 'https://facebook.com/', domains: ['facebook.com', 'fb.com'] },
  { id: 'threads', label: 'Threads', brandColor: '#F5F5F7', placeholder: '@username or https://threads.net/@username', urlPrefix: 'https://threads.net/@', domains: ['threads.net', 'threads.com'] },
  { id: 'patreon', label: 'Patreon', brandColor: '#FF424D', placeholder: 'creator or https://patreon.com/creator', urlPrefix: 'https://patreon.com/', domains: ['patreon.com'] },
  { id: 'signal', label: 'Signal', brandColor: '#3A76F0', placeholder: 'https://signal.me/#eu/...', urlPrefix: 'https://signal.me/#p/', domains: ['signal.me', 'signal.org'] },
  { id: 'email', label: 'Email', brandColor: '#38BDF8', placeholder: 'you@example.com or mailto:you@example.com', urlPrefix: 'mailto:', domains: [] },
  { id: 'website', label: 'Website', brandColor: '#9B87F5', placeholder: 'https://yourdomain.com', domains: [] },
  { id: 'custom', label: 'Custom URL', brandColor: '#A1A1AA', placeholder: 'https://example.com', domains: [] },
];

export const SOCIAL_PLATFORM_MAP: Record<SocialPlatform, SocialPlatformMeta> = SOCIAL_PLATFORMS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<SocialPlatform, SocialPlatformMeta>
);

export function detectPlatformFromUrl(rawUrl: string): SocialPlatform {
  const trimmed = rawUrl.trim();
  if (trimmed.toLowerCase().startsWith('mailto:')) {
    return 'email';
  }
  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    for (const item of SOCIAL_PLATFORMS) {
      if (item.domains.some((d) => host === d || host.endsWith('.' + d))) {
        return item.id;
      }
    }
    return 'website';
  } catch {
    return 'custom';
  }
}

export function normalizeSocialInput(platform: SocialPlatform, rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';

  // Reject dangerous URI schemes immediately before normalizing
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return trimmed;
  }

  if (platform === 'email') {
    if (trimmed.toLowerCase().startsWith('mailto:')) {
      return `mailto:${trimmed.slice(7).trim()}`;
    }
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return `mailto:${trimmed}`;
    }
    return trimmed;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  // Domain-like URLs missing protocol (e.g. x.com/alice or mydomain.com)
  const meta = SOCIAL_PLATFORM_MAP[platform];
  if (trimmed.includes('.') && !trimmed.startsWith('@') && platform !== 'bluesky') {
    return `https://${trimmed}`;
  }
  if (platform === 'bluesky' && trimmed.includes('/') && trimmed.includes('.')) {
    return `https://${trimmed}`;
  }

  if (!meta?.urlPrefix) {
    return trimmed.includes('.') ? `https://${trimmed}` : trimmed;
  }

  const handle = trimmed.replace(/^@+/, '');
  if (!handle) return '';

  if (platform === 'discord' && /^\d{15,22}$/.test(handle)) {
    return `https://discord.com/users/${handle}`;
  }

  return `${meta.urlPrefix}${encodeURIComponent(handle).replace(/%2F/g, '/')}`;
}

export function isSafeSocialUrl(rawUrl: string, platform?: SocialPlatform): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.toLowerCase().startsWith('mailto:')) {
    if (platform && platform !== 'email') return false;
    const addr = trimmed.slice(7).trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(addr) && !/[<>"'`]/.test(addr);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeExternalUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
}

export function validateUsernameFormat(username: string): { valid: boolean; reason?: string } {
  if (!username || username.length < 1 || username.length > 32) {
    return { valid: false, reason: 'Username must be between 1 and 32 characters.' };
  }
  if (!/^[a-z0-9_-]+$/.test(username)) {
    return { valid: false, reason: 'Use only lowercase letters, numbers, underscores, or hyphens.' };
  }
  if (RESERVED_USERNAMES.has(username)) {
    return { valid: false, reason: 'This username is reserved by VOID.LOL.' };
  }
  return { valid: true };
}

export const DEFAULT_APPEARANCE: AppearanceConfig = {
  backgroundColor: '#08080B',
  backgroundImageUrl: PRESET_IMAGES.nightWaterline,
  backgroundVideoUrl: '',
  backgroundGradient: 'linear-gradient(135deg, #08080B 0%, #141124 50%, #08080B 100%)',
  backgroundPosition: 'center',
  backgroundScale: 105,
  backgroundOpacity: 100,
  textColor: '#F5F5F7',
  iconColor: '#F5F5F7',
  accentColor: '#9B87F5',
  cardColor: '#141419',
  cardOpacity: 72,
  backgroundBlur: 4,
  cardBlur: 18,
  borderRadius: 20,
  cardWidth: 540,
  borderThickness: 1,
  borderColor: '#26262E',
  textAlign: 'center',
  profilePosition: 'center',
  fontFamily: 'Plus Jakarta Sans',
  fontSize: 15,
  customFontUrl: '',
  customFontName: '',
  enterScreenEnabled: false,
  enterScreenText: 'Click to enter',
  showViewCounter: true,
  showBranding: true,
  socialIconSize: 24,
  socialIconSpacing: 14,
  socialIconColorMode: 'brand',
  socialIconCustomColor: '#9B87F5',
  socialIconGlow: true,
  socialIconHoverAnimation: true,
  showCustomButtons: true,
};

export const DEFAULT_EFFECTS: EffectsConfig = {
  particleEffect: 'stars',
  ambientGlow: true,
  animatedGradient: false,
  textShimmer: false,
  entranceAnimation: 'fade',
  avatarRotation: false,
  avatarEffect: 'none',
  cursorEffect: 'none',
  customCursorUrl: '',
  typewriterEnabled: false,
  typewriterTexts: ['Digital Identity', 'Your identity. Your rules.'],
  typewriterSpeed: 65,
  typewriterDeleteSpeed: 35,
  typewriterCursorStyle: 'bar',
  typewriterPauseMs: 1200,
  typewriterPrefix: '',
  reduceMotion: false,
};

export const DEFAULT_MUSIC: MusicConfig = {
  enabled: false,
  trackTitle: '',
  artistName: '',
  artworkUrl: '',
  audioUrl: '',
  volume: 65,
  loop: true,
  shuffle: false,
  autoplay: true,
  playlist: [],
};

export const DEFAULT_SECOND_TAB: SecondTabConfig = {
  enabled: false,
  platform: 'discord',
  url: 'https://discord.gg/void',
  label: 'Community Server',
};

export const DEFAULT_DISCORD: DiscordConnection = {
  connected: false,
  discordId: '',
  username: '',
  avatarUrl: '',
  serverInviteUrl: '',
  activityLabel: '',
  presenceConsent: false,
  showActivity: true,
  showStatus: true,
  hideWhenOffline: false,
  cardOpacity: 65,
  cardBlur: 18,
};

export const DEFAULT_METADATA: ProfileMetadataConfig = {
  customTitle: '',
  metaDescription: '',
  ogImageUrl: '',
  keywords: '',
};

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  premiumPriceEur: 4.99,
  announcement: '',
  registrationOpen: true,
  leaderboardEnabled: true,
  fileHostingEnabled: true,
  freeStorageLimitMb: 100,
  premiumStorageLimitMb: 2048,
};

function isLegacyDemoTrack(item: { id?: string; title?: string; artist?: string; url?: string }): boolean {
  if (item.url && item.url.trim()) return false;
  return (
    item.id === 't1' ||
    item.id === 't2' ||
    item.artist === 'VOID Audio' ||
    item.title === 'Midnight Telemetry' ||
    item.title === 'Obsidian Echoes'
  );
}

/**
 * Strips legacy hardcoded demo audio tracks while keeping 100% of genuine
 * user-uploaded or user-configured tracks intact.
 */
export function sanitizeLegacyMusicConfig(rawMusic?: Partial<MusicConfig> | null): MusicConfig {
  const base = { ...DEFAULT_MUSIC, ...(rawMusic || {}) };
  const rawPlaylist = Array.isArray(base.playlist) ? base.playlist : [];
  const cleanedPlaylist = rawPlaylist.filter((item) => item && !isLegacyDemoTrack(item) && Boolean(item.url && isSafeExternalUrl(item.url)));

  const hasCustomMainAudio = Boolean(base.audioUrl && isSafeExternalUrl(base.audioUrl));
  const isLegacyMainMeta =
    !hasCustomMainAudio &&
    (base.trackTitle === 'Midnight Telemetry' || base.artistName === 'VOID Audio');

  const trackTitle = isLegacyMainMeta ? '' : base.trackTitle || '';
  const artistName = isLegacyMainMeta ? '' : base.artistName || '';
  const artworkUrl = isLegacyMainMeta ? '' : base.artworkUrl || '';
  const audioUrl = hasCustomMainAudio ? base.audioUrl : '';

  const hasAnyPlayable = hasCustomMainAudio || cleanedPlaylist.length > 0;

  return {
    enabled: hasAnyPlayable ? Boolean(base.enabled) : false,
    trackTitle,
    artistName,
    artworkUrl,
    audioUrl,
    volume: typeof base.volume === 'number' && Number.isFinite(base.volume) ? Math.max(0, Math.min(100, base.volume)) : 65,
    loop: base.loop !== false,
    shuffle: Boolean(base.shuffle),
    autoplay: base.autoplay !== false,
    playlist: cleanedPlaylist,
  };
}

export function normalizePublicProfile(raw: PublicProfile): PublicProfile {
  return {
    ...raw,
    appearance: { ...DEFAULT_APPEARANCE, ...(raw.appearance || {}) },
    effects: { ...DEFAULT_EFFECTS, ...(raw.effects || {}) },
    music: sanitizeLegacyMusicConfig(raw.music),
    secondTab: { ...DEFAULT_SECOND_TAB, ...(raw.secondTab || {}) },
    discordConnection: { ...DEFAULT_DISCORD, ...(raw.discordConnection || {}) },
    metadata: { ...DEFAULT_METADATA, ...(raw.metadata || {}) },
    socialLinks: Array.isArray(raw.socialLinks) ? raw.socialLinks : [],
    customButtons: Array.isArray(raw.customButtons) ? raw.customButtons : [],
    earnedBadges: Array.isArray(raw.earnedBadges) ? raw.earnedBadges : [],
    hiddenBadges: Array.isArray(raw.hiddenBadges) ? raw.hiddenBadges : [],
  };
}

export interface BuiltinThemePreset {
  id: string;
  title: string;
  description: string;
  authorUsername: string;
  layout: ProfileLayoutId;
  tags: string[];
  appearance: AppearanceConfig;
  effects: EffectsConfig;
}

export const BUILTIN_THEMES: BuiltinThemePreset[] = [
  {
    id: 'obsidian-waterline',
    title: 'Obsidian Waterline',
    description: 'Frosted obsidian glass over midnight water with soft purple stardust.',
    authorUsername: 'void',
    layout: 'classic-glass',
    tags: ['glass', 'dark', 'minimal'],
    appearance: {
      ...DEFAULT_APPEARANCE,
      backgroundImageUrl: PRESET_IMAGES.nightWaterline,
      accentColor: '#9B87F5',
      cardOpacity: 72,
      cardBlur: 20,
    },
    effects: {
      ...DEFAULT_EFFECTS,
      particleEffect: 'stars',
      avatarEffect: 'pulse-ring',
      cursorEffect: 'trail',
    },
  },
  {
    id: 'monochrome-terminal',
    title: 'Monochrome Terminal',
    description: 'High-contrast JetBrains Mono grid built for developers and researchers.',
    authorUsername: 'sora',
    layout: 'minimal',
    tags: ['mono', 'developer', 'clean'],
    appearance: {
      ...DEFAULT_APPEARANCE,
      backgroundImageUrl: PRESET_IMAGES.midnightCanopy,
      fontFamily: 'JetBrains Mono',
      accentColor: '#6366F1',
      cardOpacity: 64,
      borderRadius: 12,
      socialIconColorMode: 'monochrome',
    },
    effects: {
      ...DEFAULT_EFFECTS,
      particleEffect: 'snow',
      textShimmer: true,
      typewriterEnabled: true,
      typewriterCursorStyle: 'block',
      cursorEffect: 'ring',
    },
  },
  {
    id: 'floating-horizon',
    title: 'Floating Horizon',
    description: 'Elevated banner card with kinetic float avatar and warm indigo aura.',
    authorUsername: 'kael',
    layout: 'floating-card',
    tags: ['banner', 'creator', 'floating'],
    appearance: {
      ...DEFAULT_APPEARANCE,
      backgroundImageUrl: PRESET_IMAGES.heroAtmosphere,
      accentColor: '#A78BFA',
      cardOpacity: 78,
      cardBlur: 22,
      borderRadius: 24,
    },
    effects: {
      ...DEFAULT_EFFECTS,
      particleEffect: 'sparkles',
      avatarEffect: 'float',
      entranceAnimation: 'scale',
      cursorEffect: 'spark',
    },
  },
  {
    id: 'split-showcase',
    title: 'Split Showcase',
    description: 'Two-column studio canvas separating identity badges and action decks.',
    authorUsername: 'void',
    layout: 'split-screen',
    tags: ['split', 'portfolio', 'wide'],
    appearance: {
      ...DEFAULT_APPEARANCE,
      backgroundImageUrl: PRESET_IMAGES.midnightCanopy,
      accentColor: '#818CF8',
      cardOpacity: 74,
      cardWidth: 740,
      textAlign: 'left',
    },
    effects: {
      ...DEFAULT_EFFECTS,
      particleEffect: 'rain',
      ambientGlow: true,
      entranceAnimation: 'slide',
    },
  },
];

const VALID_LAYOUTS = new Set<ProfileLayoutId>(PROFILE_LAYOUTS.map((l) => l.id));

function sanitizeAppearancePatch(raw: Record<string, unknown>): Partial<AppearanceConfig> {
  const out: Partial<AppearanceConfig> = {};
  const strKeys: Array<keyof AppearanceConfig> = [
    'backgroundColor', 'backgroundImageUrl', 'backgroundVideoUrl', 'backgroundGradient',
    'textColor', 'iconColor', 'accentColor', 'cardColor', 'borderColor',
    'fontFamily', 'customFontUrl', 'customFontName', 'enterScreenText',
    'socialIconCustomColor',
  ];
  for (const k of strKeys) {
    const val = raw[k];
    if (typeof val === 'string') {
      if ((k.endsWith('Url') || k === 'backgroundImageUrl') && val.trim() && !isSafeExternalUrl(val)) {
        continue;
      }
      (out as Record<string, unknown>)[k] = val.slice(0, 300);
    }
  }
  const clamp = (n: unknown, min: number, max: number) =>
    typeof n === 'number' && Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : undefined;
  const numBounds: Array<[keyof AppearanceConfig, number, number]> = [
    ['cardOpacity', 0, 100],
    ['backgroundBlur', 0, 30],
    ['backgroundScale', 100, 160],
    ['backgroundOpacity', 10, 100],
    ['cardBlur', 0, 32],
    ['borderRadius', 0, 36],
    ['cardWidth', 360, 820],
    ['borderThickness', 0, 4],
    ['fontSize', 12, 22],
    ['socialIconSize', 16, 36],
    ['socialIconSpacing', 6, 28],
  ];
  for (const [k, min, max] of numBounds) {
    const v = clamp(raw[k], min, max);
    if (v !== undefined) (out as Record<string, unknown>)[k] = v;
  }
  if (
    raw.backgroundPosition === 'center' ||
    raw.backgroundPosition === 'top' ||
    raw.backgroundPosition === 'bottom' ||
    raw.backgroundPosition === 'left' ||
    raw.backgroundPosition === 'right'
  ) {
    out.backgroundPosition = raw.backgroundPosition;
  }
  if (
    raw.socialIconColorMode === 'brand' ||
    raw.socialIconColorMode === 'custom' ||
    raw.socialIconColorMode === 'monochrome'
  ) {
    out.socialIconColorMode = raw.socialIconColorMode;
  }
  if (raw.textAlign === 'left' || raw.textAlign === 'center' || raw.textAlign === 'right') {
    out.textAlign = raw.textAlign;
  }
  if (raw.profilePosition === 'center' || raw.profilePosition === 'top' || raw.profilePosition === 'bottom') {
    out.profilePosition = raw.profilePosition;
  }
  if (typeof raw.enterScreenEnabled === 'boolean') out.enterScreenEnabled = raw.enterScreenEnabled;
  if (typeof raw.showViewCounter === 'boolean') out.showViewCounter = raw.showViewCounter;
  if (typeof raw.showBranding === 'boolean') out.showBranding = raw.showBranding;
  if (typeof raw.socialIconGlow === 'boolean') out.socialIconGlow = raw.socialIconGlow;
  if (typeof raw.socialIconHoverAnimation === 'boolean') out.socialIconHoverAnimation = raw.socialIconHoverAnimation;
  if (typeof raw.showCustomButtons === 'boolean') out.showCustomButtons = raw.showCustomButtons;
  return out;
}

function sanitizeEffectsPatch(raw: Record<string, unknown>): Partial<EffectsConfig> {
  const out: Partial<EffectsConfig> = {};
  if (
    raw.particleEffect === 'none' || raw.particleEffect === 'snow' ||
    raw.particleEffect === 'stars' || raw.particleEffect === 'particles' ||
    raw.particleEffect === 'rain' || raw.particleEffect === 'sparkles'
  ) {
    out.particleEffect = raw.particleEffect;
  }
  if (
    raw.entranceAnimation === 'fade' || raw.entranceAnimation === 'scale' ||
    raw.entranceAnimation === 'slide' || raw.entranceAnimation === 'none'
  ) {
    out.entranceAnimation = raw.entranceAnimation;
  }
  if (
    raw.avatarEffect === 'none' || raw.avatarEffect === 'spin' ||
    raw.avatarEffect === 'pulse-ring' || raw.avatarEffect === 'float'
  ) {
    out.avatarEffect = raw.avatarEffect;
  }
  if (
    raw.cursorEffect === 'none' || raw.cursorEffect === 'trail' ||
    raw.cursorEffect === 'ring' || raw.cursorEffect === 'spark' || raw.cursorEffect === 'custom'
  ) {
    out.cursorEffect = raw.cursorEffect;
  }
  if (typeof raw.customCursorUrl === 'string' && (!raw.customCursorUrl.trim() || isSafeExternalUrl(raw.customCursorUrl))) {
    out.customCursorUrl = raw.customCursorUrl.slice(0, 300);
  }
  if (raw.typewriterCursorStyle === 'bar' || raw.typewriterCursorStyle === 'underscore' || raw.typewriterCursorStyle === 'block') {
    out.typewriterCursorStyle = raw.typewriterCursorStyle;
  }
  if (typeof raw.typewriterPrefix === 'string') out.typewriterPrefix = raw.typewriterPrefix.slice(0, 24);
  if (typeof raw.typewriterPauseMs === 'number' && Number.isFinite(raw.typewriterPauseMs)) {
    out.typewriterPauseMs = Math.max(300, Math.min(4000, Math.round(raw.typewriterPauseMs)));
  }
  if (typeof raw.typewriterSpeed === 'number' && Number.isFinite(raw.typewriterSpeed)) {
    out.typewriterSpeed = Math.max(20, Math.min(200, Math.round(raw.typewriterSpeed)));
  }
  if (typeof raw.typewriterDeleteSpeed === 'number' && Number.isFinite(raw.typewriterDeleteSpeed)) {
    out.typewriterDeleteSpeed = Math.max(15, Math.min(150, Math.round(raw.typewriterDeleteSpeed)));
  }
  if (Array.isArray(raw.typewriterTexts)) {
    out.typewriterTexts = raw.typewriterTexts
      .filter((item): item is string => typeof item === 'string')
      .map((s) => s.slice(0, 140))
      .slice(0, 10);
  }
  for (const bk of ['ambientGlow', 'animatedGradient', 'textShimmer', 'avatarRotation', 'typewriterEnabled', 'reduceMotion'] as const) {
    if (typeof raw[bk] === 'boolean') out[bk] = raw[bk];
  }
  return out;
}

export function serializeThemeShareCode(theme: {
  layout: ProfileLayoutId;
  appearance: AppearanceConfig;
  effects: EffectsConfig;
}): string {
  const payload = JSON.stringify({
    v: 1,
    layout: theme.layout,
    appearance: theme.appearance,
    effects: theme.effects,
  });
  const bytes = new TextEncoder().encode(payload);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `VOID-THEME:${b64}`;
}

export function parseThemeShareCode(rawInput: string): {
  layout?: ProfileLayoutId;
  appearance: Partial<AppearanceConfig>;
  effects: Partial<EffectsConfig>;
} {
  const trimmed = rawInput.trim();
  let jsonText = trimmed;
  if (trimmed.startsWith('VOID-THEME:')) {
    const b64 = trimmed.slice('VOID-THEME:'.length).replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    jsonText = new TextDecoder().decode(bytes);
  }
  const parsed = JSON.parse(jsonText) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid theme payload');
  }
  const layout =
    typeof parsed.layout === 'string' && VALID_LAYOUTS.has(parsed.layout as ProfileLayoutId)
      ? (parsed.layout as ProfileLayoutId)
      : undefined;
  const appearance =
    parsed.appearance && typeof parsed.appearance === 'object'
      ? sanitizeAppearancePatch(parsed.appearance as Record<string, unknown>)
      : {};
  const effects =
    parsed.effects && typeof parsed.effects === 'object'
      ? sanitizeEffectsPatch(parsed.effects as Record<string, unknown>)
      : {};

  return { layout, appearance, effects };
}

// Built-in showcase preview profiles for the Landing Page interactive switcher
export const SHOWCASE_PROFILES: PublicProfile[] = [
  {
    uid: 'showcase-kael',
    uidNumber: 1,
    username: 'kael',
    displayName: 'kael',
    bio: 'Visual director & sound designer. Building minimalist digital spaces.',
    pronouns: 'he/him',
    location: 'Tokyo',
    statusMessage: '',
    avatarUrl: PRESET_IMAGES.avatarCreator,
    bannerUrl: PRESET_IMAGES.heroAtmosphere,
    layout: 'classic-glass',
    appearance: {
      ...DEFAULT_APPEARANCE,
      backgroundImageUrl: PRESET_IMAGES.nightWaterline,
      cardOpacity: 74,
      cardBlur: 20,
      accentColor: '#9B87F5',
      socialIconColorMode: 'monochrome',
      socialIconGlow: true,
    },
    effects: {
      ...DEFAULT_EFFECTS,
      typewriterEnabled: true,
      typewriterTexts: ['Visual director & sound designer', 'void.lol/kael'],
      particleEffect: 'stars',
      avatarEffect: 'pulse-ring',
    },
    music: DEFAULT_MUSIC,
    socialLinks: [
      { id: 's1', platform: 'discord', title: 'Discord', url: 'https://discord.com', displayMode: 'icon', color: '#5865F2', enabled: true },
      { id: 's2', platform: 'github', title: 'GitHub', url: 'https://github.com', displayMode: 'icon', color: '#F5F5F7', enabled: true },
      { id: 's3', platform: 'spotify', title: 'Spotify', url: 'https://open.spotify.com', displayMode: 'icon', color: '#1DB954', enabled: true },
      { id: 's4', platform: 'x', title: 'X', url: 'https://x.com', displayMode: 'icon', color: '#FFFFFF', enabled: true },
      { id: 's5', platform: 'youtube', title: 'YouTube', url: 'https://youtube.com', displayMode: 'icon', color: '#FF0000', enabled: true },
    ],
    customButtons: [],
    secondTab: DEFAULT_SECOND_TAB,
    discordConnection: DEFAULT_DISCORD,
    earnedBadges: ['founder', 'premium', 'verified'],
    hiddenBadges: [],
    isPublic: true,
    allowIndexing: true,
    isSuspended: false,
    viewsCount: 4814,
    clicksCount: 1290,
  },
  {
    uid: 'showcase-sora',
    uidNumber: 4,
    username: 'sora',
    displayName: 'sora',
    bio: 'Typewriter poet & frontend systems engineer.',
    pronouns: 'they/them',
    location: 'Berlin',
    avatarUrl: PRESET_IMAGES.avatarMonolith,
    bannerUrl: PRESET_IMAGES.midnightCanopy,
    layout: 'minimal',
    appearance: {
      ...DEFAULT_APPEARANCE,
      backgroundImageUrl: PRESET_IMAGES.midnightCanopy,
      cardOpacity: 64,
      fontFamily: 'JetBrains Mono',
      accentColor: '#6366F1',
      borderRadius: 14,
      socialIconColorMode: 'brand',
    },
    effects: {
      ...DEFAULT_EFFECTS,
      particleEffect: 'snow',
      textShimmer: true,
    },
    music: DEFAULT_MUSIC,
    socialLinks: [
      { id: 's1', platform: 'github', title: 'GitHub', url: 'https://github.com', displayMode: 'icon', color: '#F5F5F7', enabled: true },
      { id: 's2', platform: 'youtube', title: 'YouTube', url: 'https://youtube.com', displayMode: 'icon', color: '#FF0000', enabled: true },
      { id: 's3', platform: 'telegram', title: 'Telegram', url: 'https://t.me', displayMode: 'icon', color: '#26A5E4', enabled: true },
      { id: 's4', platform: 'bluesky', title: 'Bluesky', url: 'https://bsky.app', displayMode: 'icon', color: '#0085FF', enabled: true },
    ],
    customButtons: [],
    secondTab: DEFAULT_SECOND_TAB,
    discordConnection: DEFAULT_DISCORD,
    earnedBadges: ['developer', 'early_supporter'],
    hiddenBadges: [],
    isPublic: true,
    allowIndexing: true,
    isSuspended: false,
    viewsCount: 3194,
    clicksCount: 842,
  },
];
