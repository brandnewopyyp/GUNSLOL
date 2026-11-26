export type ProfileLayoutId =
  | 'classic-glass'
  | 'minimal'
  | 'transparent'
  | 'split-screen'
  | 'vertical-creator'
  | 'compact'
  | 'expanded'
  | 'floating-card';

export type BadgeId =
  | 'founder'
  | 'staff'
  | 'developer'
  | 'premium'
  | 'early_supporter'
  | 'verified'
  | 'contributor'
  | 'bug_hunter'
  | 'community'
  | 'artist';

export type SocialPlatform =
  | 'snapchat'
  | 'youtube'
  | 'discord'
  | 'spotify'
  | 'instagram'
  | 'x'
  | 'tiktok'
  | 'telegram'
  | 'soundcloud'
  | 'github'
  | 'roblox'
  | 'playstation'
  | 'xbox'
  | 'apple_music'
  | 'gitlab'
  | 'twitch'
  | 'reddit'
  | 'vk'
  | 'bluesky'
  | 'linkedin'
  | 'steam'
  | 'kick'
  | 'pinterest'
  | 'lastfm'
  | 'facebook'
  | 'threads'
  | 'patreon'
  | 'signal'
  | 'email'
  | 'website'
  | 'custom';

export type ParticleEffectType = 'none' | 'snow' | 'stars' | 'particles' | 'rain' | 'sparkles';

export interface AppearanceConfig {
  backgroundColor: string;
  backgroundImageUrl: string;
  backgroundVideoUrl: string;
  backgroundGradient: string;
  backgroundPosition?: 'center' | 'top' | 'bottom' | 'left' | 'right';
  backgroundScale?: number; // 100 - 160 %
  backgroundOpacity?: number; // 10 - 100 %
  textColor: string;
  iconColor: string;
  accentColor: string;
  cardColor: string;
  cardOpacity: number; // 0 - 100
  backgroundBlur: number; // 0 - 30 px
  cardBlur: number; // 0 - 32 px
  borderRadius: number; // 0 - 36 px
  cardWidth: number; // 380 - 780 px
  borderThickness: number; // 0 - 4 px
  borderColor: string;
  textAlign: 'left' | 'center' | 'right';
  profilePosition: 'center' | 'top' | 'bottom';
  fontFamily: string;
  fontSize: number; // 13 - 20 px
  customFontUrl?: string;
  customFontName?: string;
  enterScreenEnabled: boolean;
  enterScreenText: string;
  showViewCounter: boolean;
  showBranding: boolean;
  // Social icon row customization
  socialIconSize?: number; // 16 - 36 px
  socialIconSpacing?: number; // 6 - 28 px
  socialIconColorMode?: 'brand' | 'custom' | 'monochrome';
  socialIconCustomColor?: string;
  socialIconGlow?: boolean;
  socialIconHoverAnimation?: boolean;
  showCustomButtons?: boolean;
}

export interface EffectsConfig {
  particleEffect: ParticleEffectType;
  ambientGlow: boolean;
  animatedGradient: boolean;
  textShimmer: boolean;
  entranceAnimation: 'fade' | 'scale' | 'slide' | 'none';
  avatarRotation: boolean;
  avatarEffect?: 'none' | 'spin' | 'pulse-ring' | 'float';
  cursorEffect: 'none' | 'trail' | 'ring' | 'spark' | 'custom';
  customCursorUrl?: string;
  typewriterEnabled: boolean;
  typewriterTexts: string[];
  typewriterSpeed: number; // ms per char
  typewriterDeleteSpeed: number; // ms per char
  typewriterCursorStyle?: 'bar' | 'underscore' | 'block';
  typewriterPauseMs?: number;
  typewriterPrefix?: string;
  reduceMotion: boolean;
}

export interface AudioPlaylistItem {
  id: string;
  title: string;
  artist: string;
  url: string;
  artworkUrl: string;
  durationSec?: number;
}

export interface MusicConfig {
  enabled: boolean;
  trackTitle: string;
  artistName: string;
  artworkUrl: string;
  audioUrl: string;
  volume: number; // 0 - 100
  loop: boolean;
  shuffle?: boolean;
  autoplay?: boolean;
  playlist: AudioPlaylistItem[];
}

export interface SocialLink {
  id: string;
  platform: SocialPlatform;
  title: string;
  url: string;
  displayMode: 'icon' | 'button';
  color: string;
  enabled: boolean;
}

export interface CustomButton {
  id: string;
  title: string;
  url: string;
  showUrl: boolean;
  shadow: boolean;
  radius: number;
  align: 'left' | 'center' | 'right';
  enabled: boolean;
}

export interface SecondTabConfig {
  enabled: boolean;
  platform: 'youtube' | 'spotify' | 'discord' | 'telegram' | 'roblox' | 'github' | 'lastfm';
  url: string;
  label: string;
}

export interface DiscordConnection {
  connected: boolean;
  discordId?: string;
  username: string;
  avatarUrl: string;
  serverInviteUrl: string;
  activityLabel: string;
  presenceConsent?: boolean;
  showActivity?: boolean;
  showStatus?: boolean;
  hideWhenOffline?: boolean;
  cardOpacity?: number; // 10 - 100
  cardBlur?: number; // 0 - 32
}

export interface DiscordActivityItem {
  type: number; // 0=Playing, 1=Streaming, 2=Listening, 3=Watching, 4=Custom, 5=Competing
  name: string;
  details?: string;
  state?: string;
  largeImageUrl?: string;
  smallImageUrl?: string;
  timestamps?: {
    start?: number;
    end?: number;
  };
}

export interface DiscordPresenceSnapshot {
  discordId: string;
  status: 'online' | 'idle' | 'dnd' | 'offline';
  username: string;
  displayName: string;
  avatarUrl: string;
  activities: DiscordActivityItem[];
  spotify?: {
    song: string;
    artist: string;
    album?: string;
    albumArtUrl?: string;
    timestamps?: {
      start?: number;
      end?: number;
    };
  } | null;
  updatedAt: number;
}

export interface ProfileMetadataConfig {
  customTitle?: string;
  metaDescription?: string;
  ogImageUrl?: string;
  keywords?: string;
}

export interface PublicProfile {
  uid: string;
  uidNumber: number;
  username: string;
  alias?: string;
  displayName: string;
  bio?: string;
  pronouns?: string;
  location?: string;
  statusMessage?: string;
  avatarUrl?: string;
  bannerUrl?: string;
  layout: ProfileLayoutId;
  appearance: AppearanceConfig;
  effects: EffectsConfig;
  music: MusicConfig;
  socialLinks: SocialLink[];
  customButtons: CustomButton[];
  secondTab: SecondTabConfig;
  discordConnection: DiscordConnection;
  metadata?: ProfileMetadataConfig;
  earnedBadges: BadgeId[];
  hiddenBadges: BadgeId[];
  isPublic: boolean;
  allowIndexing: boolean;
  isSuspended: boolean;
  suspensionReason?: string;
  viewsCount: number;
  clicksCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type UserRole = 'owner' | 'administrator' | 'moderator' | 'support' | 'analyst' | 'user';

export interface UserPrivateAccount {
  uid: string;
  email: string;
  role: UserRole;
  membershipTier: 'free' | 'premium';
  twoFactorEnabled: boolean;
  totpSecret?: string;
  recoveryCodeHashes?: string[];
  recoveryEmail?: string;
  sessionInvalidatedBefore?: number;
  discordId?: string;
  usernameHistory?: string[];
  redeemedCode?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserSessionRecord {
  id: string;
  uid: string;
  deviceLabel: string;
  userAgentSummary: string;
  active: boolean;
  lastActiveAt: number;
  createdAt?: unknown;
}

export interface MediaFileRecord {
  id: string;
  ownerUid: string;
  fileName: string;
  storedName: string;
  mimeType: string;
  category: 'image' | 'video' | 'audio' | 'font';
  sizeBytes: number;
  url: string;
  visibility: 'public' | 'private';
  moderationStatus: 'active' | 'flagged' | 'removed';
  createdAt?: unknown;
}

export interface CommunityThemeRecord {
  id: string;
  authorUid: string;
  authorUsername: string;
  title: string;
  description: string;
  layout: ProfileLayoutId;
  appearance: AppearanceConfig;
  effects: EffectsConfig;
  previewImageUrl?: string;
  tags: string[];
  isPublic: boolean;
  usesCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomDomainRecord {
  domain: string;
  ownerUid: string;
  username: string;
  txtToken: string;
  verified: boolean;
  verificationProof?: string;
  verifiedAt?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationRecord {
  id: string;
  uid: string;
  title: string;
  body: string;
  category: 'security' | 'badge' | 'premium' | 'moderation' | 'system';
  read: boolean;
  actionUrl?: string;
  createdAt?: unknown;
}

export interface AnalyticsEventRecord {
  id: string;
  profileUid: string;
  eventType: 'view' | 'click';
  linkId?: string;
  referrerCategory: 'direct' | 'discord' | 'x' | 'youtube' | 'github' | 'search' | 'other';
  deviceCategory: 'desktop' | 'mobile' | 'tablet';
  dayKey: string;
  createdAt?: unknown;
}

export interface SafetyReportRecord {
  id: string;
  reporterUid: string;
  targetType: 'profile' | 'file' | 'copyright' | 'appeal';
  targetId: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  resolutionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RedeemCodeRecord {
  code: string;
  tier: 'premium';
  maxUses: number;
  usedCount: number;
  active: boolean;
  createdBy: string;
  createdAt?: unknown;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt?: unknown;
}

export interface PlatformSettings {
  premiumPriceEur: number;
  announcement?: string;
  registrationOpen: boolean;
  leaderboardEnabled: boolean;
  fileHostingEnabled: boolean;
  freeStorageLimitMb: number;
  premiumStorageLimitMb: number;
  updatedAt?: unknown;
}
