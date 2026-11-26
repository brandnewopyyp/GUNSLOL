import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AtSign,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Eye,
  Hash,
  MessageCircle,
  QrCode,
  Settings,
  Sparkles,
  User,
} from 'lucide-react';
import { QrCodeModal } from '../../components/QrCodeModal';
import { ProfileViewsChart, VisitorDevicesChart } from '../../components/charts/AnalyticsCharts';
import { useAuth } from '../../context/AuthContext';
import { getAnalyticsEvents } from '../../lib/voidService';
import { AnalyticsEventRecord } from '../../types/void';

export function DashboardOverview() {
  const { profile, privateAccount, isPremium, getProtectedHeaders } = useAuth();
  const [events, setEvents] = useState<AnalyticsEventRecord[]>([]);
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [discordNotice, setDiscordNotice] = useState('');

  useEffect(() => {
    if (!profile) return;
    getAnalyticsEvents(profile.uid).then(setEvents).catch(() => undefined);
  }, [profile]);

  const checklist = useMemo(() => {
    if (!profile) return [];
    return [
      { label: 'Upload An Avatar', done: Boolean(profile.avatarUrl), to: '/dashboard/assets' },
      { label: 'Add A Description', done: Boolean(profile.bio && profile.bio.trim().length > 5), to: '/dashboard/customize' },
      { label: 'Link Discord Account', done: Boolean(profile.discordConnection?.connected), to: '/dashboard/settings' },
      { label: 'Add Socials', done: (profile.socialLinks?.length || 0) > 0, to: '/dashboard/links' },
      { label: 'Enable 2FA Protection', done: Boolean(privateAccount?.twoFactorEnabled), to: '/dashboard/security' },
    ];
  }, [profile, privateAccount]);

  const completionPct = useMemo(() => {
    if (checklist.length === 0) return 0;
    const done = checklist.filter((c) => c.done).length;
    return Math.round((done / checklist.length) * 100);
  }, [checklist]);

  const { series, deviceCounts } = useMemo(() => {
    const days: string[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push(d.toISOString().slice(0, 10));
    }
    const dayMap = new Map(days.map((d) => [d, { views: 0, clicks: 0 }]));
    let desktop = 0;
    let mobile = 0;
    let tablet = 0;

    for (const ev of events) {
      const bucket = dayMap.get(ev.dayKey);
      if (bucket) {
        if (ev.eventType === 'view') bucket.views += 1;
        else bucket.clicks += 1;
      }
      if (ev.deviceCategory === 'mobile') mobile += 1;
      else if (ev.deviceCategory === 'tablet') tablet += 1;
      else desktop += 1;
    }

    return {
      series: days.map((d) => ({
        label: d.slice(5),
        views: dayMap.get(d)?.views || 0,
        clicks: dayMap.get(d)?.clicks || 0,
      })),
      deviceCounts: { desktop, mobile, tablet },
    };
  }, [events]);

  if (!profile) return null;

  const publicUrl = `${window.location.origin}/${profile.username}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleConnectDiscord = async () => {
    setDiscordNotice('');
    try {
      const headers = await getProtectedHeaders();
      if (!headers.Authorization) return;
      const res = await fetch('/api/oauth/discord/url', {
        headers,
      });
      const data = await res.json();
      if (res.ok && data.url) {
        window.location.href = data.url;
      } else {
        setDiscordNotice(data.error || 'Discord OAuth is not configured on this server.');
      }
    } catch {
      setDiscordNotice('Unable to reach Discord OAuth service.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">Account Overview</h1>
          <p className="text-sm text-[#91919E] mt-1 truncate">
            Status: <span className="text-[#F5F5F7] font-medium">{isPremium ? 'Premium' : 'Free'}</span>
            <span className="mx-2">·</span>
            <span className="font-mono-data text-xs">{publicUrl}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#141419] border border-[#26262E] hover:border-[#9B87F5]/60 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            <QrCode className="w-4 h-4 text-[#9B87F5]" />
            <span>QR Code</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#141419] border border-[#26262E] hover:border-[#9B87F5]/60 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-[#9B87F5]" />}
            <span>{copied ? 'Link Copied' : 'Copy Profile Link'}</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 hover:border-[#3A3A46] transition-colors">
          <div className="flex items-center justify-between text-xs text-[#91919E]">
            <span>Username</span>
            <AtSign className="w-4 h-4 text-[#9B87F5]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F5F5F7] truncate">{profile.username}</p>
          <Link to="/dashboard/settings" className="mt-1 inline-block text-xs text-[#91919E] hover:text-[#F5F5F7]">
            Manage handle
          </Link>
        </div>

        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 hover:border-[#3A3A46] transition-colors">
          <div className="flex items-center justify-between text-xs text-[#91919E]">
            <span>Alias</span>
            <User className="w-4 h-4 text-[#9B87F5]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F5F5F7] truncate">{profile.alias || 'Not set'}</p>
          <Link to="/dashboard/settings" className="mt-1 inline-block text-xs text-[#91919E] hover:text-[#F5F5F7]">
            {isPremium ? 'Configure alias' : 'Premium feature'}
          </Link>
        </div>

        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 hover:border-[#3A3A46] transition-colors">
          <div className="flex items-center justify-between text-xs text-[#91919E]">
            <span>UID</span>
            <Hash className="w-4 h-4 text-[#9B87F5]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F5F5F7] tabular-nums font-mono-data">
            {profile.uidNumber}
          </p>
          <p className="mt-1 text-xs text-[#91919E]">Registered member ID</p>
        </div>

        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 hover:border-[#3A3A46] transition-colors">
          <div className="flex items-center justify-between text-xs text-[#91919E]">
            <span>Profile Views</span>
            <Eye className="w-4 h-4 text-[#9B87F5]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F5F5F7] tabular-nums font-mono-data">
            {(profile.viewsCount || 0).toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-[#91919E] tabular-nums">
            {(profile.clicksCount || 0).toLocaleString()} total link clicks
          </p>
        </div>
      </div>

      {/* Account Statistics & Quick Management */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Profile Completion</h2>
            <span className="text-xs font-mono-data text-[#91919E] tabular-nums">{completionPct}% completed</span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-[#1B1B22] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#6366F1] to-[#9B87F5] transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {checklist.map((step) => (
              <Link
                key={step.label}
                to={step.to}
                className="rounded-xl bg-[#101014] border border-[#26262E] hover:border-[#3A3A46] px-3.5 py-3 flex items-center gap-2.5 text-xs font-medium transition-colors"
              >
                {step.done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-[#91919E] shrink-0" />
                )}
                <span className="truncate">{step.label}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-base font-semibold">Manage your account</h2>
            <p className="text-xs text-[#91919E] mt-1">Jump directly to customization and templates</p>
            <div className="mt-4 space-y-2">
              <Link
                to="/dashboard/customize"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1B1B22] hover:bg-[#23232D] text-xs font-medium flex items-center justify-between transition-colors"
              >
                <span>Open Live Profile Studio</span>
                <Settings className="w-3.5 h-3.5 text-[#91919E]" />
              </Link>
              <Link
                to="/dashboard/templates"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1B1B22] hover:bg-[#23232D] text-xs font-medium flex items-center justify-between transition-colors"
              >
                <span>Browse Theme Marketplace</span>
                <Sparkles className="w-3.5 h-3.5 text-[#9B87F5]" />
              </Link>
              <Link
                to="/dashboard/links"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1B1B22] hover:bg-[#23232D] text-xs font-medium flex items-center justify-between transition-colors"
              >
                <span>Manage Social Links</span>
                <AtSign className="w-3.5 h-3.5 text-[#91919E]" />
              </Link>
            </div>
          </div>

          <div className="pt-4 border-t border-[#26262E]">
            <h3 className="text-sm font-semibold mb-2">Connections</h3>
            <button
              type="button"
              onClick={handleConnectDiscord}
              className="w-full py-2.5 px-4 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{profile.discordConnection?.connected ? `Connected: ${profile.discordConnection.username}` : 'Connect Discord'}</span>
            </button>
            {discordNotice && (
              <p className="mt-2 text-[11px] text-amber-300 leading-relaxed">{discordNotice}</p>
            )}
          </div>
        </div>
      </div>

      {/* Mini Analytics Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Visitor Devices (14d)</h2>
            <Link to="/dashboard/analytics" className="text-xs text-[#9B87F5] hover:underline">
              View More
            </Link>
          </div>
          <VisitorDevicesChart
            desktop={deviceCounts.desktop}
            mobile={deviceCounts.mobile}
            tablet={deviceCounts.tablet}
          />
        </div>

        <div className="lg:col-span-2 rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Profile Views in the last 14 days</h2>
            <span className="text-xs text-[#91919E] tabular-nums">{events.length} recorded events</span>
          </div>
          <ProfileViewsChart data={series} />
        </div>
      </div>

      <QrCodeModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        url={publicUrl}
        username={profile.username}
      />
    </div>
  );
}
