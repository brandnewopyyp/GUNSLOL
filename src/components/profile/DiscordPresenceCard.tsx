import { useEffect, useState } from 'react';
import { Disc3, Gamepad2 } from 'lucide-react';
import { isSafeExternalUrl } from '../../lib/constants';
import { DiscordConnection, DiscordPresenceSnapshot } from '../../types/void';
import { PlatformIcon } from '../SocialIcons';

interface DiscordPresenceApiResponse {
  configured: boolean;
  available: boolean;
  reason?: string;
  presence: DiscordPresenceSnapshot | null;
}

function formatElapsed(startMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)} elapsed`;
  return `${pad(mins)}:${pad(secs)} elapsed`;
}

function getStatusColor(status?: DiscordPresenceSnapshot['status']): string {
  switch (status) {
    case 'online':
      return '#22C55E';
    case 'idle':
      return '#F59E0B';
    case 'dnd':
      return '#EF4444';
    default:
      return '#71717A';
  }
}

function getStatusLabel(status?: DiscordPresenceSnapshot['status']): string {
  switch (status) {
    case 'online':
      return 'Online';
    case 'idle':
      return 'Idle';
    case 'dnd':
      return 'Do Not Disturb';
    default:
      return 'Offline';
  }
}

function getActivityPrefix(type: number): string {
  switch (type) {
    case 1:
      return 'Streaming';
    case 2:
      return 'Listening to';
    case 3:
      return 'Watching';
    case 5:
      return 'Competing in';
    default:
      return 'Playing';
  }
}

export function DiscordPresenceCard({
  discord,
  onInviteClick,
}: {
  discord: DiscordConnection;
  onInviteClick?: () => void;
}) {
  const [resState, setResState] = useState<DiscordPresenceApiResponse | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const discordId = (discord.discordId || '').trim();
  const canPollLive = Boolean(
    discord.connected &&
      discord.presenceConsent &&
      /^\d{15,22}$/.test(discordId)
  );

  useEffect(() => {
    if (!canPollLive) {
      setResState(null);
      return;
    }

    let cancelled = false;
    const fetchPresence = async () => {
      try {
        const res = await fetch(`/api/discord/presence/${encodeURIComponent(discordId)}`);
        if (!res.ok) return;
        const data = (await res.json()) as DiscordPresenceApiResponse;
        if (!cancelled) setResState(data);
      } catch {
        // Keep last state silently on transient network error
      }
    };

    void fetchPresence();
    const poll = window.setInterval(fetchPresence, 25_000);
    return () => {
      cancelled = true;
      window.clearInterval(poll);
    };
  }, [canPollLive, discordId]);

  const presence = resState?.available ? resState.presence : null;
  const primaryActivity = presence?.activities?.[0] || null;
  const spotify = presence?.spotify || null;
  const startTimestamp = spotify?.timestamps?.start || primaryActivity?.timestamps?.start;

  useEffect(() => {
    if (!startTimestamp) return;
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, [startTimestamp]);

  if (!discord.connected || !discord.username) {
    return null;
  }

  // If user disabled live presence consent and didn't configure a community invite, keep profile clean
  if (!discord.presenceConsent && !discord.serverInviteUrl) {
    return null;
  }

  // Respect hideWhenOffline when consented live presence is offline or unavailable
  if (
    discord.presenceConsent &&
    discord.hideWhenOffline &&
    (!resState?.available || !presence || presence.status === 'offline')
  ) {
    return null;
  }

  const cardOpacity = Math.max(10, Math.min(100, discord.cardOpacity ?? 65)) / 100;
  const cardBlur = Math.max(0, Math.min(32, discord.cardBlur ?? 18));
  const showStatus = discord.showStatus !== false;
  const showActivity = discord.showActivity !== false;

  const avatarSrc =
    (presence?.avatarUrl && isSafeExternalUrl(presence.avatarUrl) ? presence.avatarUrl : '') ||
    (discord.avatarUrl && isSafeExternalUrl(discord.avatarUrl) ? discord.avatarUrl : '');

  const displayName = presence?.displayName || discord.username;
  const statusColor = getStatusColor(presence?.status);

  let activityTitle = '';
  let activitySub = '';
  let activityArt = '';

  if (canPollLive && showActivity && presence) {
    if (spotify) {
      activityTitle = `Listening to ${spotify.song}`;
      activitySub = spotify.artist ? `by ${spotify.artist}` : spotify.album || 'Spotify';
      activityArt = spotify.albumArtUrl || '';
    } else if (primaryActivity) {
      activityTitle = `${getActivityPrefix(primaryActivity.type)} ${primaryActivity.name}`;
      activitySub = [primaryActivity.details, primaryActivity.state].filter(Boolean).join(' · ');
      activityArt = primaryActivity.largeImageUrl || primaryActivity.smallImageUrl || '';
    } else {
      activityTitle = showStatus ? getStatusLabel(presence.status) : 'Connected on Discord';
      activitySub = discord.activityLabel || 'No active game or session';
    }
  } else if (canPollLive) {
    activityTitle = resState?.configured === false
      ? 'Live presence bot unavailable'
      : 'Offline on Discord';
    activitySub = resState?.reason || discord.activityLabel || 'Not sharing active presence';
  } else {
    activityTitle = discord.activityLabel || 'Connected via Discord';
  }

  return (
    <div
      className="w-full max-w-[400px] mx-auto rounded-2xl border border-white/12 px-3.5 py-2.5 flex items-center justify-between gap-3 text-left shadow-lg shadow-black/25"
      style={{
        backgroundColor: `rgba(12, 12, 16, ${cardOpacity.toFixed(2)})`,
        backdropFilter: `blur(${cardBlur}px)`,
      }}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {/* Discord Avatar + Status Indicator */}
        <div className="relative shrink-0">
          <div className="w-10 h-10 rounded-full bg-[#5865F2]/20 border border-white/15 flex items-center justify-center overflow-hidden">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <PlatformIcon platform="discord" className="w-5 h-5 text-[#5865F2]" />
            )}
          </div>
          {canPollLive && showStatus && (
            <span
              title={getStatusLabel(presence?.status)}
              aria-label={`Discord status: ${getStatusLabel(presence?.status)}`}
              className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#0E0E12]"
              style={{ backgroundColor: statusColor }}
            />
          )}
        </div>

        {/* Name, Status & Live Activity */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs sm:text-[13px] font-semibold truncate text-[#F5F5F7]">
              {displayName}
            </span>
            {canPollLive && showStatus && presence?.status && (
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0 opacity-85"
                style={{ backgroundColor: statusColor }}
              />
            )}
          </div>

          <p className="text-[11px] text-[#F5F5F7]/85 truncate leading-tight mt-0.5">
            {activityTitle}
          </p>

          {(activitySub || (startTimestamp && showActivity && presence)) && (
            <p className="text-[10px] text-[#F5F5F7]/60 truncate leading-tight mt-0.5">
              {activitySub}
              {activitySub && startTimestamp && showActivity && presence ? ' · ' : ''}
              {startTimestamp && showActivity && presence ? formatElapsed(startTimestamp, nowMs) : ''}
            </p>
          )}
        </div>
      </div>

      {/* Right side: Activity Artwork or Server Invite */}
      <div className="flex items-center gap-2 shrink-0">
        {showActivity && activityArt && isSafeExternalUrl(activityArt) ? (
          <div className="w-10 h-10 rounded-lg overflow-hidden border border-white/10 bg-black/40 shrink-0">
            <img
              src={activityArt}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        ) : showActivity && spotify ? (
          <div className="w-9 h-9 rounded-lg bg-[#1DB954]/15 border border-[#1DB954]/30 flex items-center justify-center shrink-0">
            <Disc3 className="w-4 h-4 text-[#1DB954] animate-spin" style={{ animationDuration: '6s' }} />
          </div>
        ) : showActivity && primaryActivity ? (
          <div className="w-9 h-9 rounded-lg bg-white/8 border border-white/10 flex items-center justify-center shrink-0">
            <Gamepad2 className="w-4 h-4 text-[#9B87F5]" />
          </div>
        ) : null}

        {discord.serverInviteUrl && isSafeExternalUrl(discord.serverInviteUrl) && (
          <a
            href={discord.serverInviteUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onInviteClick}
            className="px-2.5 py-1.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
          >
            Join
          </a>
        )}
      </div>
    </div>
  );
}
