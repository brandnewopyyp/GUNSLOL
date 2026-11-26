import { useEffect, useMemo, useState } from 'react';
import { Award, Check, Eye, EyeOff, Lock, MousePointerClick, Percent, TrendingUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getAnalyticsEvents, updatePublicProfile } from '../../lib/voidService';
import { AnalyticsEventRecord, BadgeId } from '../../types/void';
import { ProfileViewsChart, VisitorDevicesChart } from '../../components/charts/AnalyticsCharts';
import { BADGE_CATALOG } from '../../lib/constants';
import { BadgeIcon, PlatformIcon } from '../../components/SocialIcons';

export function AnalyticsDashboardPage() {
  const { profile } = useAuth();
  const [events, setEvents] = useState<AnalyticsEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(14);

  useEffect(() => {
    if (!profile) return;
    setLoading(true);
    getAnalyticsEvents(profile.uid)
      .then((data) => {
        setEvents(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [profile]);

  const metrics = useMemo(() => {
    const days: string[] = [];
    for (let i = rangeDays - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push(d.toISOString().slice(0, 10));
    }
    const allowedSet = new Set(days);
    const dayMap = new Map(days.map((d) => [d, { views: 0, clicks: 0 }]));

    let views = 0;
    let clicks = 0;
    let desktop = 0;
    let mobile = 0;
    let tablet = 0;
    const linkCounts = new Map<string, number>();
    const refCounts = new Map<string, number>();

    for (const ev of events) {
      if (!allowedSet.has(ev.dayKey)) continue;
      const bucket = dayMap.get(ev.dayKey);
      if (bucket) {
        if (ev.eventType === 'view') bucket.views += 1;
        else bucket.clicks += 1;
      }

      if (ev.eventType === 'view') {
        views += 1;
      } else {
        clicks += 1;
        if (ev.linkId) {
          linkCounts.set(ev.linkId, (linkCounts.get(ev.linkId) || 0) + 1);
        }
      }

      if (ev.deviceCategory === 'mobile') mobile += 1;
      else if (ev.deviceCategory === 'tablet') tablet += 1;
      else desktop += 1;

      refCounts.set(ev.referrerCategory, (refCounts.get(ev.referrerCategory) || 0) + 1);
    }

    const ctr = views > 0 ? Math.min(100, Math.round((clicks / views) * 1000) / 10) : 0;

    const topLinks = Array.from(linkCounts.entries())
      .map(([id, count]) => {
        const social = profile?.socialLinks?.find((s) => s.id === id);
        const btn = profile?.customButtons?.find((b) => b.id === id);
        return {
          id,
          label: social?.title || btn?.title || id,
          url: social?.url || btn?.url || '',
          platform: social?.platform || 'custom',
          count,
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const topReferrers = Array.from(refCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    return {
      views,
      clicks,
      ctr,
      desktop,
      mobile,
      tablet,
      series: days.map((d) => ({
        label: d.slice(5),
        views: dayMap.get(d)?.views || 0,
        clicks: dayMap.get(d)?.clicks || 0,
      })),
      topLinks,
      topReferrers,
    };
  }, [events, rangeDays, profile]);

  if (!profile) return null;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Profile Analytics</h1>
          <p className="text-sm text-[#91919E] mt-1">
            Aggregated views, clicks, and referrers. Visitor IP addresses and personal identities are never collected.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#141419] border border-[#26262E]">
          {([7, 14, 30] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setRangeDays(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                rangeDays === d ? 'bg-[#9B87F5] text-[#08080B]' : 'text-[#91919E] hover:text-[#F5F5F7]'
              }`}
            >
              {d} Days
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5">
          <div className="flex items-center justify-between text-xs text-[#91919E]">
            <span>Views ({rangeDays}d)</span>
            <Eye className="w-4 h-4 text-[#9B87F5]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums font-mono-data">{metrics.views.toLocaleString()}</p>
          <p className="mt-1 text-xs text-[#91919E] tabular-nums">
            Lifetime: {(profile.viewsCount || 0).toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5">
          <div className="flex items-center justify-between text-xs text-[#91919E]">
            <span>Link Clicks ({rangeDays}d)</span>
            <MousePointerClick className="w-4 h-4 text-[#9B87F5]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums font-mono-data">{metrics.clicks.toLocaleString()}</p>
          <p className="mt-1 text-xs text-[#91919E] tabular-nums">
            Lifetime: {(profile.clicksCount || 0).toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5">
          <div className="flex items-center justify-between text-xs text-[#91919E]">
            <span>Click-Through Rate</span>
            <Percent className="w-4 h-4 text-[#9B87F5]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums font-mono-data">{metrics.ctr}%</p>
          <p className="mt-1 text-xs text-[#91919E]">Clicks per recorded view</p>
        </div>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-[#141419] border border-[#26262E] animate-pulse" />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl bg-[#141419] border border-[#26262E] p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#9B87F5]" />
                  Profile Views
                </h2>
                <span className="text-xs text-[#91919E]">Last {rangeDays} days</span>
              </div>
              <ProfileViewsChart data={metrics.series} />
            </div>

            <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-6">
              <h2 className="text-sm font-semibold mb-4">Visitor Devices</h2>
              <VisitorDevicesChart
                desktop={metrics.desktop}
                mobile={metrics.mobile}
                tablet={metrics.tablet}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-6">
              <h2 className="text-sm font-semibold mb-4">Most Clicked Links</h2>
              {metrics.topLinks.length === 0 ? (
                <p className="text-xs text-[#91919E]">No link clicks recorded in this period.</p>
              ) : (
                <div className="space-y-2.5">
                  {metrics.topLinks.map((lnk) => (
                    <div key={lnk.id} className="rounded-xl bg-[#101014] border border-[#26262E] px-4 py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <PlatformIcon platform={lnk.platform} className="w-4 h-4 text-[#9B87F5] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{lnk.label}</p>
                          {lnk.url && <p className="text-xs text-[#91919E] truncate">{lnk.url}</p>}
                        </div>
                      </div>
                      <span className="text-xs font-mono-data text-[#91919E] tabular-nums shrink-0">
                        {lnk.count} {lnk.count === 1 ? 'click' : 'clicks'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-6">
              <h2 className="text-sm font-semibold mb-4">Top Referrers</h2>
              {metrics.topReferrers.length === 0 ? (
                <p className="text-xs text-[#91919E]">No referrer data recorded in this period.</p>
              ) : (
                <div className="space-y-2.5">
                  {metrics.topReferrers.map((ref) => (
                    <div key={ref.name} className="rounded-xl bg-[#101014] border border-[#26262E] px-4 py-3 flex items-center justify-between text-sm">
                      <span className="capitalize">{ref.name}</span>
                      <span className="text-xs font-mono-data text-[#91919E] tabular-nums">
                        {ref.count} {ref.count === 1 ? 'event' : 'events'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function BadgesDashboardPage() {
  const { profile } = useAuth();
  const [hiddenBadges, setHiddenBadges] = useState<BadgeId[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (profile) {
      setHiddenBadges(profile.hiddenBadges || []);
    }
  }, [profile]);

  if (!profile) return null;

  const earned = new Set<BadgeId>(profile.earnedBadges || []);

  const toggleVisibility = (id: BadgeId) => {
    setHiddenBadges((prev) =>
      prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    await updatePublicProfile(profile.uid, { hiddenBadges });
    setSaving(false);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2.5">
            <Award className="w-6 h-6 text-[#9B87F5]" />
            Profile Badges
          </h1>
          <p className="text-sm text-[#91919E] mt-1">
            Control visibility for badges granted to your account. Staff, Verified, and Premium badges are strictly validated server-side.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {saved ? <Check className="w-4 h-4" /> : null}
          {saving ? 'Saving...' : saved ? 'Saved' : 'Save Visibility'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Object.values(BADGE_CATALOG).map((badge) => {
          const isEarned = earned.has(badge.id);
          const isHidden = hiddenBadges.includes(badge.id);
          return (
            <div
              key={badge.id}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                isEarned ? 'bg-[#141419] border-[#26262E]' : 'bg-[#101014] border-[#26262E]/60 opacity-65'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-8 h-8 rounded-lg bg-[#1B1B22] flex items-center justify-center"
                      style={{ color: badge.color }}
                    >
                      <BadgeIcon badgeId={badge.id} className="w-4 h-4" />
                    </span>
                    <span className="font-semibold text-sm">{badge.name}</span>
                  </div>
                  {!isEarned && <Lock className="w-4 h-4 text-[#91919E]" />}
                </div>
                <p className="text-xs text-[#91919E] leading-relaxed">{badge.description}</p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#26262E] text-xs">
                <span className="text-[#91919E]">
                  {isEarned ? (isHidden ? 'Hidden on profile' : 'Visible on profile') : 'Locked'}
                </span>
                {isEarned && (
                  <button
                    type="button"
                    onClick={() => toggleVisibility(badge.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1B1B22] hover:bg-[#23232D] cursor-pointer"
                  >
                    {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5 text-[#9B87F5]" />}
                    {isHidden ? 'Show' : 'Hide'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
