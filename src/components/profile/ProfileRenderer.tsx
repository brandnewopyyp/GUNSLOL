import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Eye,
  Flag,
  MapPin,
  QrCode,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  BADGE_CATALOG,
  isSafeExternalUrl,
  isSafeSocialUrl,
  PROFILE_FONTS,
} from '../../lib/constants';
import { PublicProfile } from '../../types/void';
import { QrCodeModal } from '../QrCodeModal';
import { BadgeIcon, getPlatformBrandColor, PlatformIcon } from '../SocialIcons';
import { DiscordPresenceCard } from './DiscordPresenceCard';
import { ProfileEffectsOverlay } from './ProfileEffectsOverlay';

interface ProfileRendererProps {
  profile: PublicProfile;
  previewMode?: boolean;
  onLinkClick?: (linkId: string) => void;
}

const VISITOR_MUTE_STORAGE_KEY = 'void_audio_muted';

function hexToRgba(hex: string, opacityPercent: number): string {
  const clean = hex.replace('#', '');
  const alpha = Math.max(0, Math.min(1, opacityPercent / 100));
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `rgba(20, 20, 25, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function ProfileRenderer({ profile, previewMode = false, onLinkClick }: ProfileRendererProps) {
  const { appearance, effects, music } = profile;
  const [entered, setEntered] = useState(!appearance.enterScreenEnabled || previewMode);
  const [copiedShare, setCopiedShare] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  // Typewriter state
  const [typedText, setTypedText] = useState('');
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [deleting, setDeleting] = useState(false);

  // Background automatic audio state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [trackIndex, setTrackIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(VISITOR_MUTE_STORAGE_KEY) === '1';
  });
  const [volume, setVolume] = useState(music.volume ?? 65);
  const [sliderOpen, setSliderOpen] = useState(false);

  const customFontFamilyName = useMemo(() => {
    if (!appearance.customFontUrl || !isSafeExternalUrl(appearance.customFontUrl)) return '';
    return `VoidCustomFont_${profile.uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 'user'}`;
  }, [appearance.customFontUrl, profile.uid]);

  // Inject @font-face rule dynamically for custom font uploads
  useEffect(() => {
    if (!customFontFamilyName || !appearance.customFontUrl || !isSafeExternalUrl(appearance.customFontUrl)) {
      return;
    }
    const styleId = `void-font-${customFontFamilyName}`;
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    const safeUrl = appearance.customFontUrl.replace(/["'\\()]/g, '');
    styleEl.textContent = `@font-face { font-family: '${customFontFamilyName}'; src: url('${safeUrl}'); font-display: swap; }`;
    return () => {
      if (!previewMode && styleEl && styleEl.parentNode) {
        styleEl.parentNode.removeChild(styleEl);
      }
    };
  }, [customFontFamilyName, appearance.customFontUrl, previewMode]);

  // Only include genuine playable audio tracks with safe URLs
  const playableTracks = useMemo(() => {
    const rawList = Array.isArray(music.playlist) ? music.playlist : [];
    const list = rawList.filter((item) => item && item.url && isSafeExternalUrl(item.url));
    if (music.audioUrl && isSafeExternalUrl(music.audioUrl)) {
      return [
        {
          id: 'main',
          title: music.trackTitle || 'Track 1',
          artist: music.artistName || profile.displayName,
          url: music.audioUrl,
          artworkUrl: music.artworkUrl || profile.avatarUrl || '',
        },
        ...list,
      ];
    }
    return list;
  }, [music, profile.avatarUrl, profile.displayName]);

  const hasPlayableAudio = Boolean(music.enabled && playableTracks.length > 0);
  const activeTrack = playableTracks[trackIndex] || playableTracks[0];

  useEffect(() => {
    if (trackIndex >= playableTracks.length && playableTracks.length > 0) {
      setTrackIndex(0);
    }
  }, [playableTracks.length, trackIndex]);

  useEffect(() => {
    setEntered(!appearance.enterScreenEnabled || previewMode);
  }, [appearance.enterScreenEnabled, previewMode]);

  // Typewriter loop with configurable pause and speeds
  useEffect(() => {
    const phrases = effects.typewriterTexts?.filter(Boolean) || [];
    if (!effects.typewriterEnabled || phrases.length === 0 || effects.reduceMotion) {
      return;
    }
    const current = phrases[phraseIdx % phrases.length] || '';
    const speed = deleting
      ? Math.max(15, effects.typewriterDeleteSpeed || 35)
      : Math.max(20, effects.typewriterSpeed || 65);
    const pauseMs = Math.max(300, Math.min(4000, effects.typewriterPauseMs || 1200));

    let pauseTimer = 0;
    const timer = window.setTimeout(() => {
      if (!deleting) {
        if (typedText.length < current.length) {
          setTypedText(current.slice(0, typedText.length + 1));
        } else {
          pauseTimer = window.setTimeout(() => setDeleting(true), pauseMs);
        }
      } else {
        if (typedText.length > 0) {
          setTypedText(current.slice(0, typedText.length - 1));
        } else {
          setDeleting(false);
          setPhraseIdx((i) => (i + 1) % phrases.length);
        }
      }
    }, speed);

    return () => {
      window.clearTimeout(timer);
      if (pauseTimer) window.clearTimeout(pauseTimer);
    };
  }, [
    effects.typewriterEnabled,
    effects.typewriterTexts,
    effects.typewriterSpeed,
    effects.typewriterDeleteSpeed,
    effects.typewriterPauseMs,
    effects.reduceMotion,
    phraseIdx,
    typedText,
    deleting,
  ]);

  useEffect(() => {
    setVolume(music.volume ?? 65);
  }, [music.volume]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.muted = muted;
    el.volume = muted ? 0 : Math.max(0, Math.min(1, volume / 100));
  }, [volume, muted, activeTrack?.url]);

  const attemptAudioPlay = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !hasPlayableAudio || !activeTrack?.url) return false;
    el.muted = muted;
    el.volume = muted ? 0 : Math.max(0, Math.min(1, volume / 100));
    try {
      await el.play();
      setPlaying(true);
      return true;
    } catch {
      setPlaying(false);
      return false;
    }
  }, [hasPlayableAudio, activeTrack?.url, muted, volume]);

  // Automatic playback on public profile visit + browser autoplay-policy interaction fallback
  useEffect(() => {
    if (previewMode || !entered || !hasPlayableAudio || music.autoplay === false) {
      return;
    }

    let cancelled = false;
    let interactionBound = false;

    const onFirstInteraction = async () => {
      if (cancelled) return;
      const started = await attemptAudioPlay();
      if (started && interactionBound) {
        window.removeEventListener('pointerdown', onFirstInteraction);
        window.removeEventListener('keydown', onFirstInteraction);
        interactionBound = false;
      }
    };

    void attemptAudioPlay().then((started) => {
      if (!started && !cancelled) {
        interactionBound = true;
        window.addEventListener('pointerdown', onFirstInteraction, { passive: true });
        window.addEventListener('keydown', onFirstInteraction, { passive: true });
      }
    });

    return () => {
      cancelled = true;
      if (interactionBound) {
        window.removeEventListener('pointerdown', onFirstInteraction);
        window.removeEventListener('keydown', onFirstInteraction);
      }
    };
  }, [previewMode, entered, hasPlayableAudio, music.autoplay, activeTrack?.url, attemptAudioPlay]);

  const getNextTrackIndex = (currentIdx: number) => {
    if (playableTracks.length <= 1) return 0;
    if (music.shuffle) {
      const candidates = playableTracks.map((_, i) => i).filter((i) => i !== currentIdx);
      return candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
    }
    return (currentIdx + 1) % playableTracks.length;
  };

  const handleTrackEnded = () => {
    if (playableTracks.length > 1) {
      const nextIdx = getNextTrackIndex(trackIndex);
      if (nextIdx === 0 && !music.loop && !music.shuffle && trackIndex === playableTracks.length - 1) {
        setPlaying(false);
        return;
      }
      setTrackIndex(nextIdx);
      window.setTimeout(() => {
        void attemptAudioPlay();
      }, 60);
    } else if (music.loop) {
      void attemptAudioPlay();
    } else {
      setPlaying(false);
    }
  };

  const handleToggleMute = async () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(VISITOR_MUTE_STORAGE_KEY, nextMuted ? '1' : '0');
    }
    const el = audioRef.current;
    if (el) {
      el.muted = nextMuted;
      el.volume = nextMuted ? 0 : Math.max(0, Math.min(1, volume / 100));
      if (!nextMuted && !playing) {
        try {
          await el.play();
          setPlaying(true);
        } catch {
          // ignore
        }
      }
    }
  };

  const handleEnter = async () => {
    setEntered(true);
    if (hasPlayableAudio && music.autoplay !== false) {
      await attemptAudioPlay();
    }
  };

  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/${profile.username}` : `https://void.lol/${profile.username}`;

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const fontMeta = PROFILE_FONTS.find((f) => f.id === appearance.fontFamily) || PROFILE_FONTS[0];
  const resolvedFontFamily = customFontFamilyName
    ? `'${customFontFamilyName}', ${fontMeta.cssFamily}`
    : fontMeta.cssFamily;

  const visibleBadges = (profile.earnedBadges || []).filter(
    (b) => !(profile.hiddenBadges || []).includes(b)
  );
  const enabledSocials = (profile.socialLinks || []).filter(
    (l) => l.enabled && isSafeSocialUrl(l.url, l.platform)
  );
  const iconSocials = enabledSocials.filter((l) => l.displayMode !== 'button');
  const buttonSocials = enabledSocials.filter((l) => l.displayMode === 'button');
  const enabledButtons =
    appearance.showCustomButtons !== false
      ? (profile.customButtons || []).filter((b) => b.enabled && isSafeExternalUrl(b.url))
      : [];

  const isTransparentLayout = profile.layout === 'transparent';
  const isMinimalLayout = profile.layout === 'minimal';
  const isSplitLayout = profile.layout === 'split-screen';
  const isExpandedLayout = profile.layout === 'expanded';
  const isCompactLayout = profile.layout === 'compact';
  const isFloatingLayout = profile.layout === 'floating-card' || profile.layout === 'vertical-creator';

  const resolvedAvatarEffect =
    effects.avatarEffect && effects.avatarEffect !== 'none'
      ? effects.avatarEffect
      : effects.avatarRotation
      ? 'spin'
      : 'none';

  const avatarMotionClass = effects.reduceMotion
    ? ''
    : resolvedAvatarEffect === 'spin'
    ? 'animate-avatar-spin'
    : resolvedAvatarEffect === 'float'
    ? 'animate-avatar-float'
    : '';

  const cardBg = isTransparentLayout
    ? 'transparent'
    : hexToRgba(appearance.cardColor || '#141419', appearance.cardOpacity ?? 74);

  const alignClass =
    appearance.textAlign === 'left'
      ? 'text-left items-start'
      : appearance.textAlign === 'right'
      ? 'text-right items-end'
      : 'text-center items-center';

  const justifyAlignClass =
    appearance.textAlign === 'left'
      ? 'justify-start'
      : appearance.textAlign === 'right'
      ? 'justify-end'
      : 'justify-center';

  const positionClass =
    appearance.profilePosition === 'top'
      ? 'justify-start pt-8 sm:pt-12'
      : appearance.profilePosition === 'bottom'
      ? 'justify-end pb-8 sm:pb-12'
      : 'justify-center';

  const cardMaxWidth = isExpandedLayout ? 760 : isSplitLayout ? 780 : appearance.cardWidth || 540;

  const entranceVariants =
    effects.reduceMotion || effects.entranceAnimation === 'none'
      ? { initial: { opacity: 1 }, animate: { opacity: 1 } }
      : effects.entranceAnimation === 'scale'
      ? { initial: { opacity: 0, scale: 0.95 }, animate: { opacity: 1, scale: 1 } }
      : effects.entranceAnimation === 'slide'
      ? { initial: { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0 } }
      : { initial: { opacity: 0 }, animate: { opacity: 1 } };

  const typewriterCursorGlyph =
    effects.typewriterCursorStyle === 'underscore'
      ? '_'
      : effects.typewriterCursorStyle === 'block'
      ? '▋'
      : '|';

  const hideNativeCursor =
    !effects.reduceMotion &&
    effects.cursorEffect === 'custom' &&
    Boolean(effects.customCursorUrl && isSafeExternalUrl(effects.customCursorUrl));

  const iconSizePx = Math.max(16, Math.min(36, appearance.socialIconSize ?? 24));
  const iconSpacingPx = Math.max(6, Math.min(28, appearance.socialIconSpacing ?? 14));
  const iconColorMode = appearance.socialIconColorMode || 'brand';
  const iconGlow = appearance.socialIconGlow !== false;
  const iconHoverAnim = appearance.socialIconHoverAnimation !== false && !effects.reduceMotion;

  const resolveSocialColor = (platform: string, linkColor?: string) => {
    if (iconColorMode === 'custom') {
      return appearance.socialIconCustomColor || appearance.iconColor || '#9B87F5';
    }
    if (iconColorMode === 'monochrome') {
      return appearance.iconColor || appearance.textColor || '#F5F5F7';
    }
    return getPlatformBrandColor(platform) || linkColor || '#F5F5F7';
  };

  return (
    <div
      className={`${previewMode ? 'relative min-h-[620px] h-full rounded-xl overflow-hidden' : 'relative min-h-screen'} w-full flex flex-col ${positionClass} items-center px-3 sm:px-4 py-8 sm:py-10 overflow-x-hidden ${
        effects.animatedGradient && !appearance.backgroundImageUrl && !appearance.backgroundVideoUrl ? 'animate-gradient-bg' : ''
      }`}
      style={{
        backgroundColor: appearance.backgroundColor || '#08080B',
        backgroundImage: !appearance.backgroundImageUrl && appearance.backgroundGradient ? appearance.backgroundGradient : undefined,
        color: appearance.textColor || '#F5F5F7',
        fontFamily: resolvedFontFamily,
        fontSize: `${appearance.fontSize || 15}px`,
        cursor: hideNativeCursor ? 'none' : undefined,
      }}
    >
      {/* Background Image or Video */}
      {appearance.backgroundVideoUrl && isSafeExternalUrl(appearance.backgroundVideoUrl) ? (
        <video
          src={appearance.backgroundVideoUrl}
          autoPlay
          loop
          muted
          playsInline
          className={`${previewMode ? 'absolute' : 'fixed'} inset-0 w-full h-full object-cover z-0`}
          style={{
            filter: `blur(${appearance.backgroundBlur || 0}px)`,
            objectPosition: appearance.backgroundPosition || 'center',
            transform: `scale(${((appearance.backgroundScale ?? 100) / 100).toFixed(2)})`,
            opacity: Math.max(0.1, Math.min(1, (appearance.backgroundOpacity ?? 100) / 100)),
          }}
        />
      ) : appearance.backgroundImageUrl && isSafeExternalUrl(appearance.backgroundImageUrl) ? (
        <img
          src={appearance.backgroundImageUrl}
          alt=""
          referrerPolicy="no-referrer"
          className={`${previewMode ? 'absolute' : 'fixed'} inset-0 w-full h-full object-cover z-0`}
          style={{
            filter: `blur(${appearance.backgroundBlur || 0}px)`,
            objectPosition: appearance.backgroundPosition || 'center',
            transform: `scale(${((appearance.backgroundScale ?? 105) / 100).toFixed(2)})`,
            opacity: Math.max(0.1, Math.min(1, (appearance.backgroundOpacity ?? 100) / 100)),
          }}
        />
      ) : null}

      {/* Scrim for guaranteed legibility */}
      <div
        aria-hidden="true"
        className={`${previewMode ? 'absolute' : 'fixed'} inset-0 z-0 bg-gradient-to-b from-black/45 via-black/35 to-black/65`}
      />

      {effects.ambientGlow && (
        <div
          aria-hidden="true"
          className={`${previewMode ? 'absolute' : 'fixed'} inset-0 z-0 pointer-events-none opacity-35`}
          style={{
            background: `radial-gradient(circle at 50% 35%, ${appearance.accentColor || '#9B87F5'}44, transparent 62%)`,
          }}
        />
      )}

      {/* Effects Overlay */}
      <ProfileEffectsOverlay
        effects={effects}
        accentColor={appearance.accentColor || '#9B87F5'}
        contained={previewMode}
      />

      {/* Click-to-Enter Overlay */}
      {!entered && (
        <button
          type="button"
          onClick={handleEnter}
          className="fixed inset-0 z-50 bg-[#08080B]/92 backdrop-blur-xl flex flex-col items-center justify-center gap-3 cursor-pointer transition-opacity"
        >
          <span className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F5F5F7]">
            {appearance.enterScreenText || 'Click to enter'}
          </span>
          <span className="text-xs text-[#91919E]">void.lol/{profile.username}</span>
        </button>
      )}

      {/* Hidden Background Audio Element */}
      {hasPlayableAudio && activeTrack?.url && (
        <audio
          ref={audioRef}
          src={activeTrack.url}
          preload="auto"
          loop={Boolean(music.loop && playableTracks.length <= 1)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={handleTrackEnded}
        />
      )}

      {/* Main Profile Card */}
      <motion.main
        {...entranceVariants}
        transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-20 w-full mx-auto transition-all"
        style={{
          maxWidth: `${cardMaxWidth}px`,
          backgroundColor: cardBg,
          backdropFilter: isTransparentLayout ? undefined : `blur(${appearance.cardBlur ?? 18}px)`,
          borderRadius: `${appearance.borderRadius ?? 20}px`,
          border:
            isTransparentLayout || isMinimalLayout
              ? 'none'
              : `${appearance.borderThickness ?? 1}px solid ${appearance.borderColor || '#26262E'}`,
          boxShadow: isFloatingLayout ? '0 24px 70px rgba(0, 0, 0, 0.55)' : undefined,
        }}
      >
        {/* Top Banner for Floating / Vertical Creator */}
        {(isFloatingLayout || profile.layout === 'vertical-creator') &&
          profile.bannerUrl &&
          isSafeExternalUrl(profile.bannerUrl) && (
            <div className="h-28 sm:h-32 w-full overflow-hidden rounded-t-[inherit] border-b border-white/10">
              <img
                src={profile.bannerUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}

        <div className={`p-5 sm:p-8 ${isSplitLayout ? 'grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 items-center' : 'flex flex-col gap-5'}`}>
          {/* Identity Hierarchy: 1. Avatar -> 2. Name + Badges -> 3. Username -> 4. Bio -> 5. Discord Presence */}
          <div className={`flex flex-col ${isCompactLayout ? 'sm:flex-row sm:items-center sm:text-left gap-4' : `gap-3.5 ${alignClass}`}`}>
            {/* 1. Profile Picture */}
            <div className="relative shrink-0">
              {resolvedAvatarEffect === 'pulse-ring' && !effects.reduceMotion && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border-2 animate-avatar-pulse pointer-events-none"
                  style={{ borderColor: appearance.accentColor || '#9B87F5' }}
                />
              )}
              <div
                className={`w-22 h-22 sm:w-24 sm:h-24 rounded-full overflow-hidden border-2 ${avatarMotionClass}`}
                style={{ borderColor: appearance.accentColor || '#9B87F5' }}
              >
                {profile.avatarUrl && isSafeExternalUrl(profile.avatarUrl) ? (
                  <img
                    src={profile.avatarUrl}
                    alt={`${profile.displayName} avatar`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[#1B1B22] flex items-center justify-center text-2xl font-bold">
                    {(profile.displayName || profile.username).slice(0, 1).toUpperCase()}
                  </div>
                )}
              </div>
            </div>

            <div className={`flex flex-col ${isCompactLayout ? 'items-start' : alignClass} gap-1.5 min-w-0 max-w-full`}>
              {/* 2. Display Name + Badges */}
              <div className={`flex flex-wrap items-center ${justifyAlignClass} gap-2 max-w-full`}>
                <h1
                  className={`text-xl sm:text-2xl font-bold tracking-tight break-words ${
                    effects.textShimmer && !effects.reduceMotion
                      ? 'bg-gradient-to-r from-[#F5F5F7] via-[#9B87F5] to-[#F5F5F7] bg-clip-text text-transparent animate-text-shimmer'
                      : ''
                  }`}
                >
                  {profile.displayName || profile.username}
                </h1>

                {visibleBadges.length > 0 && (
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white/5 border border-white/10">
                    {visibleBadges.map((bId) => {
                      const badge = BADGE_CATALOG[bId];
                      if (!badge) return null;
                      return (
                        <span
                          key={bId}
                          title={`${badge.name}: ${badge.description}`}
                          style={{ color: badge.color }}
                          className="inline-flex items-center cursor-help"
                        >
                          <BadgeIcon badgeId={bId} className="w-3.5 h-3.5" />
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Username & clean metadata */}
              <div className={`flex flex-wrap items-center ${justifyAlignClass} gap-2 text-xs opacity-75`}>
                <span>@{profile.username}</span>
                {profile.pronouns && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{profile.pronouns}</span>
                  </>
                )}
                {profile.location && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {profile.location}
                    </span>
                  </>
                )}
              </div>

              {/* 4. Biography / Typewriter */}
              {(effects.typewriterEnabled && effects.typewriterTexts?.length > 0) || profile.bio ? (
                <p className="text-sm opacity-90 max-w-md leading-relaxed mt-1 break-words">
                  {effects.typewriterEnabled && !effects.reduceMotion && effects.typewriterTexts?.length > 0 ? (
                    <span>
                      {effects.typewriterPrefix ? (
                        <span className="opacity-65 mr-1 font-mono-data">{effects.typewriterPrefix}</span>
                      ) : null}
                      {typedText}
                      <span className="ml-0.5 animate-pulse font-mono-data" style={{ color: appearance.accentColor || '#9B87F5' }}>
                        {typewriterCursorGlyph}
                      </span>
                    </span>
                  ) : (
                    profile.bio
                  )}
                </p>
              ) : null}

              {profile.statusMessage && (
                <p className="text-xs opacity-70 italic break-words">{profile.statusMessage}</p>
              )}
            </div>
          </div>

          {/* 5. Discord Live Presence Card (Authorized Bot Gateway data only) */}
          {profile.discordConnection?.connected && (
            <DiscordPresenceCard
              discord={profile.discordConnection}
              onInviteClick={() => onLinkClick?.('discord-invite')}
            />
          )}

          {/* 6. Standalone Social Media Icon Row & Optional Custom Buttons */}
          <div className="flex flex-col gap-4 w-full min-w-0">
            {iconSocials.length > 0 && (
              <div
                className={`flex flex-wrap items-center ${justifyAlignClass}`}
                style={{ gap: `${iconSpacingPx}px` }}
              >
                {iconSocials.map((link) => {
                  const iconColor = resolveSocialColor(link.platform, link.color);
                  const isMail = link.url.trim().toLowerCase().startsWith('mailto:');
                  return (
                    <motion.a
                      key={link.id}
                      href={link.url}
                      target={isMail ? undefined : '_blank'}
                      rel={isMail ? undefined : 'noopener noreferrer'}
                      title={link.title}
                      aria-label={link.title}
                      onClick={() => onLinkClick?.(link.id)}
                      whileHover={iconHoverAnim ? { y: -2, scale: 1.12 } : undefined}
                      whileTap={iconHoverAnim ? { scale: 0.94 } : undefined}
                      transition={{ duration: 0.16 }}
                      className="inline-flex items-center justify-center rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9B87F5]/70"
                      style={{
                        color: iconColor,
                        filter: iconGlow ? `drop-shadow(0 0 8px ${iconColor}66)` : undefined,
                      }}
                    >
                      <PlatformIcon
                        platform={link.platform}
                        style={{ width: `${iconSizePx}px`, height: `${iconSizePx}px` }}
                      />
                    </motion.a>
                  );
                })}
              </div>
            )}

            {/* Optional Custom Buttons & Button-mode Links */}
            {(buttonSocials.length > 0 || enabledButtons.length > 0) && (
              <div className="flex flex-col gap-2.5 w-full">
                {buttonSocials.map((link) => {
                  const isMail = link.url.trim().toLowerCase().startsWith('mailto:');
                  const iconColor = resolveSocialColor(link.platform, link.color);
                  return (
                    <motion.a
                      key={link.id}
                      href={link.url}
                      target={isMail ? undefined : '_blank'}
                      rel={isMail ? undefined : 'noopener noreferrer'}
                      onClick={() => onLinkClick?.(link.id)}
                      whileHover={effects.reduceMotion ? undefined : { y: -1 }}
                      whileTap={effects.reduceMotion ? undefined : { scale: 0.99 }}
                      className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors flex items-center justify-between gap-3"
                    >
                      <span className="flex items-center gap-3 text-sm font-medium min-w-0">
                        <PlatformIcon
                          platform={link.platform}
                          className="w-4 h-4 shrink-0"
                          style={{ color: iconColor }}
                        />
                        <span className="truncate">{link.title}</span>
                      </span>
                      <span className="text-xs opacity-60 truncate max-w-[110px] sm:max-w-[140px]">
                        {link.url.replace(/^(https?:\/\/|mailto:)/i, '')}
                      </span>
                    </motion.a>
                  );
                })}

                {enabledButtons.map((btn) => (
                  <motion.a
                    key={btn.id}
                    href={btn.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onLinkClick?.(btn.id)}
                    whileHover={effects.reduceMotion ? undefined : { y: -1 }}
                    whileTap={effects.reduceMotion ? undefined : { scale: 0.99 }}
                    style={{
                      borderRadius: `${btn.radius}px`,
                      textAlign: btn.align,
                    }}
                    className={`w-full px-4 py-3 bg-white/6 border border-white/12 hover:bg-white/12 transition-colors flex flex-col ${
                      btn.align === 'left'
                        ? 'items-start'
                        : btn.align === 'right'
                        ? 'items-end'
                        : 'items-center'
                    } ${btn.shadow ? 'shadow-lg shadow-black/30' : ''}`}
                  >
                    <span className="text-sm font-medium">{btn.title}</span>
                    {btn.showUrl && (
                      <span className="text-xs opacity-60 truncate max-w-full">
                        {btn.url.replace(/^https?:\/\//, '')}
                      </span>
                    )}
                  </motion.a>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Clean Compact Card Footer */}
        <div className="px-5 sm:px-8 pb-4 pt-2 border-t border-white/8 flex items-center justify-between gap-3 text-xs opacity-75">
          <div className="flex items-center gap-3 tabular-nums">
            {appearance.showViewCounter && (
              <span className="inline-flex items-center gap-1.5" title="Profile views">
                <Eye className="w-3.5 h-3.5" />
                {(profile.viewsCount || 0).toLocaleString()}
              </span>
            )}
            {appearance.showBranding !== false && (
              <Link to="/" className="hover:opacity-100 transition-opacity">
                void.lol
              </Link>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              title="Profile QR code"
              aria-label="Open profile QR code"
              className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleShare}
              title={copiedShare ? 'Link copied' : 'Copy profile link'}
              aria-label={copiedShare ? 'Profile link copied' : 'Copy profile link'}
              className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            >
              {copiedShare ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
            </button>
            {!previewMode && (
              <Link
                to={`/report?target=${encodeURIComponent(profile.username)}&type=profile`}
                title="Report profile"
                aria-label="Report profile"
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
              >
                <Flag className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </motion.main>

      {/* Minimal Bottom-Left Floating Mute / Unmute Audio Control */}
      {hasPlayableAudio && (
        <div
          onMouseEnter={() => setSliderOpen(true)}
          onMouseLeave={() => setSliderOpen(false)}
          onFocus={() => setSliderOpen(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setSliderOpen(false);
            }
          }}
          className={`${previewMode ? 'absolute' : 'fixed'} z-40 flex items-center gap-2 rounded-xl bg-black/40 hover:bg-black/60 border border-white/15 backdrop-blur-md p-2 shadow-lg shadow-black/40 transition-colors`}
          style={{
            left: 'calc(20px + env(safe-area-inset-left, 0px))',
            bottom: 'calc(20px + env(safe-area-inset-bottom, 0px))',
          }}
        >
          <motion.button
            type="button"
            onClick={handleToggleMute}
            whileHover={effects.reduceMotion ? undefined : { scale: 1.08 }}
            whileTap={effects.reduceMotion ? undefined : { scale: 0.92 }}
            aria-label={muted ? 'Unmute profile audio' : 'Mute profile audio'}
            title={muted ? 'Unmute audio' : 'Mute audio'}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#F5F5F7] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9B87F5]"
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#91919E]" /> : <Volume2 className="w-4 h-4 text-[#F5F5F7]" />}
          </motion.button>

          {sliderOpen && (
            <input
              type="range"
              aria-label="Profile audio volume"
              min={0}
              max={100}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const nextVol = Number(e.target.value);
                setVolume(nextVol);
                const nextMuted = nextVol === 0;
                setMuted(nextMuted);
                if (typeof localStorage !== 'undefined') {
                  localStorage.setItem(VISITOR_MUTE_STORAGE_KEY, nextMuted ? '1' : '0');
                }
                if (!nextMuted && audioRef.current && !playing) {
                  audioRef.current.play().then(() => setPlaying(true)).catch(() => undefined);
                }
              }}
              className="w-20 h-1 accent-[#9B87F5] cursor-pointer pr-1"
            />
          )}
        </div>
      )}

      <QrCodeModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        url={shareUrl}
        username={profile.username}
        accentColor={appearance.accentColor || '#9B87F5'}
      />
    </div>
  );
}
