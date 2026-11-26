import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  HardDrive,
  Layers,
  Lock,
  Music,
  Palette,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { ProfileRenderer } from '../components/profile/ProfileRenderer';
import {
  DEFAULT_PLATFORM_SETTINGS,
  normalizeUsername,
  PRESET_IMAGES,
  SHOWCASE_PROFILES,
} from '../lib/constants';
import { checkUsernameAvailability, getPlatformSettings, getPlatformStats } from '../lib/voidService';
import { useAuth } from '../context/AuthContext';
import { PlatformSettings, ProfileLayoutId } from '../types/void';

const CAPABILITIES = [
  {
    num: '01',
    title: 'Real-time Profile Studio',
    desc: 'Edit appearance, blur depth, card opacity, uploaded fonts, custom cursors, and SEO metadata with instant desktop and mobile preview.',
    icon: Palette,
    span: 'lg:col-span-2',
  },
  {
    num: '02',
    title: 'Eight Adaptive Layouts & Templates',
    desc: 'Switch effortlessly between 8 adaptive layouts or import studio presets and VOID-THEME share codes from the Community Marketplace.',
    icon: Layers,
    span: 'lg:col-span-1',
  },
  {
    num: '03',
    title: 'Privacy-Preserving Analytics & QR',
    desc: 'Measure daily views, link click-through rate, top referrers, and device categories alongside downloadable profile QR codes.',
    icon: BarChart3,
    span: 'lg:col-span-1',
  },
  {
    num: '04',
    title: 'Verified Media & Font Hosting',
    desc: 'Upload images, videos, audio, and WOFF2/TTF/OTF fonts with server-side signature validation, randomized storage IDs, and ownership checks.',
    icon: HardDrive,
    span: 'lg:col-span-2',
  },
  {
    num: '05',
    title: 'Auto-Play Audio & Live Discord Card',
    desc: 'Upload your own soundtrack with automatic playback and a minimal floating mute control alongside authorized Discord presence cards and typewriter bios.',
    icon: Music,
    span: 'lg:col-span-1',
  },
  {
    num: '06',
    title: 'Custom Domains & TOTP 2FA Security',
    desc: 'Connect verified custom domains via DNS TXT routing and protect your account with TOTP authenticator QR codes and active session controls.',
    icon: ShieldCheck,
    span: 'lg:col-span-2',
  },
];

const FAQS = [
  {
    q: 'What is VOID.LOL?',
    a: 'VOID.LOL is a customizable digital identity and link-in-bio platform built for creators, developers, and communities. Every account gets a clean void.lol/username page with customizable layouts, audio playlists, effects, analytics, QR codes, and secure media hosting.',
  },
  {
    q: 'Is VOID.LOL free to use?',
    a: 'Yes. The Free plan includes your public bio page, standard layouts, unlimited social links, basic visual effects, community templates, privacy-preserving analytics, and 100 MB of secure media hosting.',
  },
  {
    q: 'What does Premium unlock?',
    a: 'Premium unlocks all eight profile layouts, developer & pixel fonts, advanced cursor and particle effects, the exclusive Premium badge, branding visibility controls, page aliases, and 2 GB of media hosting.',
  },
  {
    q: 'How does VOID.LOL protect visitor privacy and account security?',
    a: 'Profile analytics only record aggregated daily views, link clicks, referrer categories, and coarse device types without visitor IPs. Accounts support real TOTP authenticator 2FA, single-use recovery codes, and per-device session revocation.',
  },
  {
    q: 'Can I connect my own custom domain or change my username?',
    a: 'Yes. You can update your username (with full change history), set a secondary alias, or verify a custom domain via DNS TXT record inside Account Settings.',
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const { firebaseUser, profile } = useAuth();
  const [usernameInput, setUsernameInput] = useState('');
  const [availState, setAvailState] = useState<{
    checking: boolean;
    available?: boolean;
    reason?: string;
    checkedName?: string;
  }>({ checking: false });

  const [showcaseIndex, setShowcaseIndex] = useState(0);
  const [showcaseLayout, setShowcaseLayout] = useState<ProfileLayoutId>('classic-glass');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [stats, setStats] = useState<{ publicProfilesCount: number; totalViews: number }>({
    publicProfilesCount: 0,
    totalViews: 0,
  });
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);

  useEffect(() => {
    getPlatformStats().then(setStats).catch(() => undefined);
    getPlatformSettings().then(setPlatformSettings).catch(() => undefined);
  }, []);

  useEffect(() => {
    const clean = normalizeUsername(usernameInput);
    if (!clean) {
      setAvailState({ checking: false });
      return;
    }
    setAvailState((prev) => ({ ...prev, checking: true }));
    const timer = window.setTimeout(async () => {
      try {
        const res = await checkUsernameAvailability(clean);
        setAvailState({
          checking: false,
          available: res.available,
          reason: res.reason,
          checkedName: res.normalized,
        });
      } catch {
        setAvailState({ checking: false });
      }
    }, 320);

    return () => window.clearTimeout(timer);
  }, [usernameInput]);

  const handleClaim = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeUsername(usernameInput);
    if (firebaseUser && profile) {
      navigate('/dashboard');
      return;
    }
    navigate(clean ? `/register?username=${encodeURIComponent(clean)}` : '/register');
  };

  const activeShowcase = {
    ...SHOWCASE_PROFILES[showcaseIndex],
    layout: showcaseLayout,
  };

  return (
    <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex flex-col">
      {platformSettings.announcement && (
        <div className="bg-[#141419] border-b border-[#26262E] px-4 py-2 text-center text-xs text-[#91919E]">
          {platformSettings.announcement}
        </div>
      )}

      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[#26262E]/70">
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-25 pointer-events-none"
          >
            <img
              src={PRESET_IMAGES.heroAtmosphere}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#08080B]/70 via-[#08080B]/85 to-[#08080B]" />
          </div>

          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-16 sm:pt-24 sm:pb-24">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-3xl mx-auto text-center"
            >
              <h1
                className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#F5F5F7] leading-[1.08]"
                style={{ textWrap: 'balance' }}
              >
                Your entire online identity.
                <br />
                <span className="text-[#9B87F5]">One unforgettable link.</span>
              </h1>
              <p className="mt-5 text-sm sm:text-lg text-[#91919E] max-w-xl mx-auto leading-relaxed">
                Design a customizable bio page with adaptive glass layouts, multi-track audio, real-time analytics, custom domains, and protected media hosting.
              </p>

              {/* Username Availability Claim Bar */}
              <form
                onSubmit={handleClaim}
                className="mt-8 sm:mt-9 max-w-lg mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
              >
                <div className="flex-1 flex items-center rounded-xl bg-[#101014] border border-[#26262E] focus-within:border-[#9B87F5] px-4 py-3 transition-colors min-w-0">
                  <span className="text-sm text-[#91919E] select-none mr-1 shrink-0">void.lol/</span>
                  <input
                    type="text"
                    aria-label="Choose your username"
                    placeholder="username"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-sm text-[#F5F5F7] placeholder:text-[#91919E]/60 focus:outline-none"
                  />
                  {usernameInput.trim() && (
                    <span className="ml-2 shrink-0">
                      {availState.checking ? (
                        <span className="text-xs text-[#91919E]">Checking...</span>
                      ) : availState.available === true ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : availState.available === false ? (
                        <X className="w-4 h-4 text-rose-400" />
                      ) : null}
                    </span>
                  )}
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#9B87F5] text-[#08080B] text-sm font-semibold hover:bg-[#AA99F8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Claim your profile</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {usernameInput.trim() && !availState.checking && availState.checkedName && (
                <p
                  className={`mt-2.5 text-xs ${
                    availState.available ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {availState.available
                    ? `void.lol/${availState.checkedName} is available`
                    : availState.reason || 'Unavailable'}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-sm">
                <Link
                  to="/features"
                  className="text-[#91919E] hover:text-[#F5F5F7] transition-colors inline-flex items-center gap-1.5"
                >
                  Explore features
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <span className="text-[#26262E]">·</span>
                <Link
                  to="/leaderboard"
                  className="text-[#91919E] hover:text-[#F5F5F7] transition-colors"
                >
                  Browse community profiles
                </Link>
              </div>
            </motion.div>

            {/* Interactive Live Profile Showcase */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="mt-12 sm:mt-14 rounded-2xl border border-[#26262E] bg-[#101014] overflow-hidden"
            >
              <div className="px-4 sm:px-6 py-3.5 border-b border-[#26262E] flex flex-wrap items-center justify-between gap-3 bg-[#141419]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-[#91919E] mr-1">Interactive Preview</span>
                  {SHOWCASE_PROFILES.map((sp, idx) => (
                    <button
                      key={sp.uid}
                      type="button"
                      onClick={() => {
                        setShowcaseIndex(idx);
                        setShowcaseLayout(sp.layout);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        showcaseIndex === idx
                          ? 'bg-[#9B87F5] text-[#08080B]'
                          : 'bg-[#1B1B22] text-[#91919E] hover:text-[#F5F5F7]'
                      }`}
                    >
                      /{sp.username}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {(['classic-glass', 'minimal', 'split-screen', 'floating-card'] as ProfileLayoutId[]).map((lid) => (
                    <button
                      key={lid}
                      type="button"
                      onClick={() => setShowcaseLayout(lid)}
                      className={`px-2.5 py-1 rounded-md text-xs transition-colors cursor-pointer ${
                        showcaseLayout === lid
                          ? 'bg-[#1B1B22] text-[#F5F5F7] border border-[#9B87F5]/60'
                          : 'text-[#91919E] hover:text-[#F5F5F7]'
                      }`}
                    >
                      {lid.replace('-', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-[580px] sm:h-[620px]">
                <ProfileRenderer profile={activeShowcase} previewMode />
              </div>
            </motion.div>
          </div>
        </section>

        {/* Real Platform Metrics Strip (Strictly Real Firestore Data) */}
        <section className="border-b border-[#26262E] bg-[#101014]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            <div>
              <p className="text-xs text-[#91919E]">Public Profiles Listed</p>
              <p className="mt-1 text-2xl font-bold text-[#F5F5F7] tabular-nums font-mono-data">
                {stats.publicProfilesCount.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#91919E]">Recorded Profile Views</p>
              <p className="mt-1 text-2xl font-bold text-[#F5F5F7] tabular-nums font-mono-data">
                {stats.totalViews.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#91919E]">Profile Layouts</p>
              <p className="mt-1 text-2xl font-bold text-[#F5F5F7] tabular-nums font-mono-data">8</p>
            </div>
            <div>
              <p className="text-xs text-[#91919E]">Supported Platforms</p>
              <p className="mt-1 text-2xl font-bold text-[#F5F5F7] tabular-nums font-mono-data">31+</p>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="max-w-2xl mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F5F7]">
              Engineered for depth without clutter
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#91919E]">
              Every surface, transition, and permission boundary is built for creators who want complete visual control.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <motion.div
                  key={cap.num}
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.16 }}
                  className={`${cap.span} rounded-2xl bg-[#141419] border border-[#26262E] p-6 sm:p-7 flex flex-col justify-between gap-6 hover:border-[#9B87F5]/45 transition-colors`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono-data text-[#9B87F5]">{cap.num}.</span>
                    <Icon className="w-5 h-5 text-[#91919E]" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-[#F5F5F7]">{cap.title}</h3>
                    <p className="mt-2 text-sm text-[#91919E] leading-relaxed">{cap.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Free vs Premium Comparison */}
        <section className="border-y border-[#26262E] bg-[#101014]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
            <div className="max-w-2xl mb-12">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F5F7]">
                Transparent membership tiers
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#91919E]">
                Start free with everything required for a clean bio page, or upgrade once for full layout and hosting headroom.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-7 flex flex-col justify-between gap-6">
                <div>
                  <h3 className="text-lg font-semibold text-[#F5F5F7]">Free</h3>
                  <p className="mt-1 text-sm text-[#91919E]">For personal profiles and essential links</p>
                  <p className="mt-5 text-3xl font-bold text-[#F5F5F7] tabular-nums">€0</p>
                  <ul className="mt-6 space-y-3 text-sm text-[#91919E]">
                    <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> Custom void.lol/username URL</li>
                    <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> 4 core layouts (Classic Glass, Minimal, Transparent, Compact)</li>
                    <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> Up to 30 social links & custom buttons</li>
                    <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> Privacy-preserving view & click analytics</li>
                    <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> {platformSettings.freeStorageLimitMb} MB secure media hosting</li>
                  </ul>
                </div>
                <Link
                  to="/register"
                  className="w-full py-2.5 px-4 rounded-xl border border-[#26262E] bg-[#1B1B22] text-sm font-semibold text-[#F5F5F7] text-center hover:bg-[#23232D] transition-colors"
                >
                  Create Free Profile
                </Link>
              </div>

              <div className="rounded-2xl bg-[#141419] border border-[#9B87F5]/50 p-7 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-[#F5F5F7]">Premium</h3>
                    <Sparkles className="w-4 h-4 text-[#9B87F5]" />
                  </div>
                  <p className="mt-1 text-sm text-[#91919E]">For creators seeking total visual freedom</p>
                  <p className="mt-5 text-3xl font-bold text-[#F5F5F7] tabular-nums">
                    €{platformSettings.premiumPriceEur.toFixed(2)} <span className="text-sm font-normal text-[#91919E]">/ Lifetime</span>
                  </p>
                  <ul className="mt-6 space-y-3 text-sm text-[#F5F5F7]">
                    <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> All 8 layouts including Split-Screen & Expanded</li>
                    <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> Exclusive Premium badge & secondary page alias</li>
                    <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> Developer monospace & pixel font library</li>
                    <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> Typewriter bio, cursor effects, & branding toggle</li>
                    <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#9B87F5]" /> {(platformSettings.premiumStorageLimitMb / 1024).toFixed(1)} GB verified media hosting</li>
                  </ul>
                </div>
                <Link
                  to="/pricing"
                  className="w-full py-2.5 px-4 rounded-xl bg-[#9B87F5] text-[#08080B] text-sm font-semibold text-center hover:bg-[#AA99F8] transition-colors"
                >
                  Explore Premium
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Accordion */}
        <section className="max-w-3xl mx-auto px-4 sm:px-6 py-20">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F5F7] mb-8 text-center">
            Frequently asked questions
          </h2>
          <div className="divide-y divide-[#26262E] border-y border-[#26262E]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-medium text-[#F5F5F7]">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#91919E] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#9B87F5]' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 text-sm text-[#91919E] leading-relaxed">{item.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
