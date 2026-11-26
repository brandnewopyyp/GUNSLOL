import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Check,
  Eye,
  Flag,
  HelpCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import {
  BADGE_CATALOG,
  DEFAULT_PLATFORM_SETTINGS,
  isSafeExternalUrl,
  PROFILE_LAYOUTS,
} from '../lib/constants';
import {
  getLeaderboardProfiles,
  getPlatformSettings,
  submitSafetyReport,
} from '../lib/voidService';
import { useAuth } from '../context/AuthContext';
import { BadgeIcon } from '../components/SocialIcons';
import { PlatformSettings, PublicProfile, SafetyReportRecord } from '../types/void';

export function FeaturesPage() {
  return (
    <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 py-16 w-full">
        <div className="max-w-2xl mb-12">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Platform Capabilities</h1>
          <p className="mt-3 text-[#91919E]">
            Every visual control, audio integration, analytics metric, and moderation safeguard built into VOID.LOL.
          </p>
        </div>

        <h2 className="text-xl font-semibold mb-5">Eight Profile Layouts</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-16">
          {PROFILE_LAYOUTS.map((layout, idx) => (
            <div key={layout.id} className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between text-xs text-[#91919E] mb-2">
                  <span className="font-mono-data">0{idx + 1}.</span>
                  <span>{layout.premiumOnly ? 'Premium' : 'Free'}</span>
                </div>
                <h3 className="font-semibold text-[#F5F5F7]">{layout.name}</h3>
                <p className="mt-1.5 text-xs text-[#91919E] leading-relaxed">{layout.description}</p>
              </div>
            </div>
          ))}
        </div>

        <h2 className="text-xl font-semibold mb-5">Profile Badge System</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Object.values(BADGE_CATALOG).map((badge) => (
            <div key={badge.id} className="rounded-2xl bg-[#141419] border border-[#26262E] p-4">
              <div className="flex items-center gap-2.5 mb-2">
                <span style={{ color: badge.color }}>
                  <BadgeIcon badgeId={badge.id} className="w-4 h-4" />
                </span>
                <span className="text-sm font-semibold">{badge.name}</span>
              </div>
              <p className="text-xs text-[#91919E]">{badge.description}</p>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function PricingPage() {
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  useEffect(() => {
    getPlatformSettings().then(setSettings).catch(() => undefined);
  }, []);

  return (
    <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 py-16 w-full">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Simple, permanent pricing</h1>
          <p className="mt-3 text-[#91919E]">
            Build your public identity free forever, or unlock Premium once with Stripe Checkout or an official redeem code.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-8 flex flex-col justify-between gap-6">
            <div>
              <h2 className="text-xl font-semibold">Free</h2>
              <p className="mt-1 text-sm text-[#91919E]">Everything required to launch your page</p>
              <p className="mt-6 text-4xl font-bold tabular-nums">€0</p>
              <ul className="mt-6 space-y-3 text-sm text-[#91919E]">
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> Public bio page & live editor</li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> 4 core layouts & particle effects</li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> Social links & custom buttons</li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> {settings.freeStorageLimitMb} MB verified file hosting</li>
              </ul>
            </div>
            <Link
              to="/register"
              className="py-3 px-4 rounded-xl bg-[#1B1B22] border border-[#26262E] text-sm font-semibold text-center hover:bg-[#23232D] transition-colors"
            >
              Get Started Free
            </Link>
          </div>

          <div className="rounded-2xl bg-[#141419] border border-[#9B87F5]/60 p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">Premium</h2>
                <Sparkles className="w-5 h-5 text-[#9B87F5]" />
              </div>
              <p className="mt-1 text-sm text-[#91919E]">One-time lifetime unlock</p>
              <p className="mt-6 text-4xl font-bold tabular-nums">
                €{settings.premiumPriceEur.toFixed(2)} <span className="text-sm font-normal text-[#91919E]">/ Lifetime</span>
              </p>
              <ul className="mt-6 space-y-3 text-sm text-[#F5F5F7]">
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> Exclusive Premium badge</li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> All 8 layouts + Split-Screen & Expanded</li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> Typewriter bio & cursor trail effects</li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> Custom monospace & pixel typography</li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> {(settings.premiumStorageLimitMb / 1024).toFixed(1)} GB media hosting</li>
              </ul>
            </div>
            <Link
              to="/dashboard/premium"
              className="py-3 px-4 rounded-xl bg-[#9B87F5] text-[#08080B] text-sm font-semibold text-center hover:bg-[#AA99F8] transition-colors"
            >
              Upgrade in Dashboard
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function LeaderboardPage() {
  const [profiles, setProfiles] = useState<PublicProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'views' | 'clicks' | 'newest'>('views');
  const [page, setPage] = useState(1);
  const perPage = 12;

  useEffect(() => {
    setLoading(true);
    getLeaderboardProfiles(100)
      .then((data) => {
        setProfiles(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = profiles.filter(
      (p) =>
        !q ||
        p.username.toLowerCase().includes(q) ||
        p.displayName.toLowerCase().includes(q) ||
        (p.bio || '').toLowerCase().includes(q)
    );
    if (sortBy === 'clicks') {
      return [...list].sort((a, b) => (b.clicksCount || 0) - (a.clicksCount || 0));
    }
    if (sortBy === 'newest') {
      return [...list].sort((a, b) => (b.uidNumber || 0) - (a.uidNumber || 0));
    }
    return [...list].sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0));
  }, [profiles, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const slice = filtered.slice((page - 1) * perPage, page * perPage);

  return (
    <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 py-14 w-full">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
              <Trophy className="w-6 h-6 text-[#9B87F5]" />
              Community Leaderboard
            </h1>
            <p className="mt-2 text-sm text-[#91919E]">
              Public opt-in profiles ranked by verified views and engagement. Private or opted-out accounts are excluded.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <div className="flex items-center gap-2 rounded-xl bg-[#141419] border border-[#26262E] px-3 py-2 w-full sm:w-auto">
              <Search className="w-4 h-4 text-[#91919E] shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search username..."
                className="bg-transparent text-sm text-[#F5F5F7] focus:outline-none w-full sm:w-44"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#141419] border border-[#26262E]">
              {(['views', 'clicks', 'newest'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSortBy(mode)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                    sortBy === mode ? 'bg-[#9B87F5] text-[#08080B]' : 'text-[#91919E] hover:text-[#F5F5F7]'
                  }`}
                >
                  {mode === 'views' ? 'Most Viewed' : mode === 'clicks' ? 'Top Clicks' : 'Newest'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-32 rounded-2xl bg-[#141419] border border-[#26262E] animate-pulse" />
            ))}
          </div>
        ) : slice.length === 0 ? (
          <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-12 text-center">
            <p className="text-base font-medium">No matching public profiles yet</p>
            <p className="mt-1 text-sm text-[#91919E]">
              Be the first to claim a handle and opt into the community directory.
            </p>
            <Link
              to="/register"
              className="mt-5 inline-flex px-5 py-2.5 rounded-xl bg-[#9B87F5] text-[#08080B] text-sm font-semibold"
            >
              Claim Your Profile
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {slice.map((p, idx) => (
                <Link
                  key={p.uid}
                  to={`/${p.username}`}
                  className="rounded-2xl bg-[#141419] border border-[#26262E] hover:border-[#9B87F5]/60 p-5 flex items-center gap-4 transition-colors"
                >
                  <span className="text-xs font-mono-data text-[#91919E] w-6 shrink-0">
                    #{(page - 1) * perPage + idx + 1}
                  </span>
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-[#1B1B22] border border-[#26262E] shrink-0">
                    {p.avatarUrl && isSafeExternalUrl(p.avatarUrl) ? (
                      <img src={p.avatarUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold">
                        {p.displayName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#F5F5F7] truncate">{p.displayName}</p>
                    <p className="text-xs text-[#91919E] truncate">void.lol/{p.username}</p>
                    <p className="mt-1 text-xs text-[#91919E] inline-flex items-center gap-1 tabular-nums">
                      <Eye className="w-3 h-3 text-[#9B87F5]" />
                      {(p.viewsCount || 0).toLocaleString()} views
                    </p>
                  </div>
                </Link>
              ))}
            </div>

            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((x) => Math.max(1, x - 1))}
                  className="px-3 py-1.5 rounded-lg bg-[#141419] border border-[#26262E] text-xs disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="text-xs text-[#91919E] tabular-nums">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((x) => Math.min(totalPages, x + 1))}
                  className="px-3 py-1.5 rounded-lg bg-[#141419] border border-[#26262E] text-xs disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}

export function HelpPage() {
  return (
    <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 py-16 w-full space-y-8">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2.5">
            <HelpCircle className="w-6 h-6 text-[#9B87F5]" />
            Help Center
          </h1>
          <p className="mt-2 text-sm text-[#91919E]">Guides for configuring your VOID.LOL profile, custom media, and safety controls.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[
            {
              title: 'Live Profile Editor',
              body: 'Open Dashboard -> Customize to adjust background media, blur, card opacity, fonts, and effects in real time. Use Undo/Redo or Export Theme JSON to back up presets.',
            },
            {
              title: 'Secure File Hosting',
              body: 'Upload PNG, JPG, WEBP, GIF, MP4, WEBM, MP3, or WAV files in Dashboard -> File Hosting. Files are verified by signature before receiving a randomized URL.',
            },
            {
              title: 'Redeeming Premium Codes',
              body: 'Navigate to Dashboard -> Premium and enter an administrator-issued redeem code, or use Stripe Checkout when payment keys are configured.',
            },
            {
              title: 'Trust, Safety & Appeals',
              body: 'Report abusive profiles, copyright violations, or submit an account appeal anytime via the Safety Reporting portal.',
            },
          ].map((card) => (
            <div key={card.title} className="rounded-2xl bg-[#141419] border border-[#26262E] p-6">
              <h2 className="font-semibold text-[#F5F5F7] mb-2">{card.title}</h2>
              <p className="text-sm text-[#91919E] leading-relaxed">{card.body}</p>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function LegalPage({
  title,
  sections,
}: {
  title: string;
  sections: Array<{ heading: string; body: string }>;
}) {
  return (
    <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-3xl mx-auto px-4 sm:px-6 py-16 w-full">
        <h1 className="text-3xl font-bold tracking-tight mb-8">{title}</h1>
        <div className="space-y-6">
          {sections.map((s) => (
            <section key={s.heading} className="rounded-2xl bg-[#141419] border border-[#26262E] p-6">
              <h2 className="text-base font-semibold mb-2">{s.heading}</h2>
              <p className="text-sm text-[#91919E] leading-relaxed">{s.body}</p>
            </section>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function ReportPage() {
  const [searchParams] = useSearchParams();
  const { firebaseUser } = useAuth();
  const [targetType, setTargetType] = useState<SafetyReportRecord['targetType']>(
    (searchParams.get('type') as SafetyReportRecord['targetType']) || 'profile'
  );
  const [targetId, setTargetId] = useState(searchParams.get('target') || '');
  const [reason, setReason] = useState('Abuse or impersonation');
  const [details, setDetails] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!targetId.trim() || details.trim().length < 5) {
      setError('Please provide a target identifier and at least 5 characters of details.');
      return;
    }
    setBusy(true);
    try {
      await submitSafetyReport({
        reporterUid: firebaseUser?.uid || 'anonymous',
        targetType,
        targetId,
        reason,
        details,
      });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-xl mx-auto px-4 sm:px-6 py-16 w-full">
        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-8">
          <div className="flex items-center gap-2.5 mb-2">
            <Flag className="w-5 h-5 text-[#9B87F5]" />
            <h1 className="text-2xl font-bold">Trust, Safety & Appeals</h1>
          </div>
          <p className="text-sm text-[#91919E] mb-6">
            Report abusive profiles, hosted media violations, copyright takedowns, or appeal an account restriction.
          </p>

          {submitted ? (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-5 text-sm text-emerald-300 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Report recorded in moderation queue</p>
                <p className="mt-1 text-xs opacity-90">Our trust and safety moderators review all submissions chronologically.</p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-xs text-rose-300">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#91919E] mb-1.5">Submission Type</label>
                <select
                  value={targetType}
                  onChange={(e) => setTargetType(e.target.value as SafetyReportRecord['targetType'])}
                  className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2.5 text-sm text-[#F5F5F7]"
                >
                  <option value="profile">Report Profile</option>
                  <option value="file">Report Hosted File</option>
                  <option value="copyright">Copyright / DMCA Takedown</option>
                  <option value="appeal">Account Restriction Appeal</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#91919E] mb-1.5">Target Username or File ID</label>
                <input
                  type="text"
                  required
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  placeholder="username or file identifier"
                  className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2.5 text-sm text-[#F5F5F7]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#91919E] mb-1.5">Reason</label>
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2.5 text-sm text-[#F5F5F7]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#91919E] mb-1.5">Details</label>
                <textarea
                  rows={4}
                  required
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Describe the issue clearly..."
                  className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2.5 text-sm text-[#F5F5F7]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 px-4 rounded-xl bg-[#9B87F5] text-[#08080B] text-sm font-semibold hover:bg-[#AA99F8] transition-colors cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Submitting...' : 'Submit Report'}
              </button>
            </form>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-20 text-center">
        <div className="max-w-md">
          <p className="text-sm font-mono-data text-[#9B87F5]">404</p>
          <h1 className="mt-2 text-3xl font-bold">Page not found</h1>
          <p className="mt-2 text-sm text-[#91919E]">
            The page you requested does not exist on VOID.LOL.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex px-5 py-2.5 rounded-xl bg-[#9B87F5] text-[#08080B] text-sm font-semibold"
          >
            Back to Home
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
