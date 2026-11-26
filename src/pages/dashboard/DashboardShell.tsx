import { useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Check,
  ExternalLink,
  FolderOpen,
  Gem,
  HelpCircle,
  Image,
  KeyRound,
  LayoutGrid,
  LayoutTemplate,
  Link2,
  LogOut,
  Menu,
  Palette,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { NotificationBell } from '../../components/NotificationBell';
import { VoidLogo } from '../../components/VoidLogo';
import { useAuth } from '../../context/AuthContext';
import { isSafeExternalUrl } from '../../lib/constants';
import { updateAccountSecurityPrefs } from '../../lib/voidService';

const DASHBOARD_NAV = [
  { to: '/dashboard', label: 'Overview', icon: LayoutGrid, exact: true },
  { to: '/dashboard/customize', label: 'Customize', icon: Palette },
  { to: '/dashboard/templates', label: 'Templates', icon: Sparkles },
  { to: '/dashboard/links', label: 'Social Links', icon: Link2 },
  { to: '/dashboard/layout', label: 'Profile Layout', icon: LayoutTemplate },
  { to: '/dashboard/assets', label: 'Assets', icon: Image },
  { to: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/dashboard/badges', label: 'Badges', icon: Award },
  { to: '/dashboard/files', label: 'File Hosting', icon: FolderOpen },
  { to: '/dashboard/premium', label: 'Premium', icon: Gem },
  { to: '/dashboard/settings', label: 'Account Settings', icon: Settings },
  { to: '/dashboard/security', label: 'Security', icon: Shield },
];

export function DashboardShell() {
  const {
    firebaseUser,
    profile,
    privateAccount,
    isAdmin,
    authReady,
    profileLoading,
    requiresTwoFactorChallenge,
    completeTwoFactorChallenge,
    getIdToken,
    logout,
  } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // 2FA challenge gate state
  const [twoFaCode, setTwoFaCode] = useState('');
  const [twoFaBusy, setTwoFaBusy] = useState(false);
  const [twoFaError, setTwoFaError] = useState('');

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-[#08080B] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-2 border-[#9B87F5] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  if (!profile) {
    return <Navigate to="/register" replace />;
  }

  const handleTwoFactorVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!privateAccount?.totpSecret) return;
    setTwoFaError('');
    setTwoFaBusy(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Authentication required');
      const res = await fetch('/api/2fa/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          secret: privateAccount.totpSecret,
          code: twoFaCode,
          recoveryCodeHashes: privateAccount.recoveryCodeHashes || [],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setTwoFaError(data.error || 'Invalid authenticator or recovery code.');
        return;
      }
      if (data.method === 'recovery' && data.usedRecoveryHash) {
        const remaining = (privateAccount.recoveryCodeHashes || []).filter((h) => h !== data.usedRecoveryHash);
        await updateAccountSecurityPrefs(firebaseUser.uid, { recoveryCodeHashes: remaining });
      }
      completeTwoFactorChallenge(data.twoFactorProof);
    } catch (err) {
      setTwoFaError(err instanceof Error ? err.message : 'Unable to verify two-factor code.');
    } finally {
      setTwoFaBusy(false);
    }
  };

  if (requiresTwoFactorChallenge) {
    return (
      <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-[#141419] border border-[#26262E] p-7 space-y-5 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#9B87F5]/15 border border-[#9B87F5]/30 flex items-center justify-center text-[#9B87F5]">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold">Two-Factor Verification</h1>
              <p className="text-xs text-[#91919E]">Enter your 6-digit authenticator code or a single-use recovery code.</p>
            </div>
          </div>

          {twoFaError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-xs text-rose-300">
              {twoFaError}
            </div>
          )}

          <form onSubmit={handleTwoFactorVerify} className="space-y-4">
            <input
              type="text"
              required
              autoFocus
              value={twoFaCode}
              onChange={(e) => setTwoFaCode(e.target.value)}
              placeholder="123456 or ABCD-1234"
              className="w-full rounded-xl bg-[#101014] border border-[#26262E] focus:border-[#9B87F5] px-4 py-3 text-sm font-mono-data tracking-wider focus:outline-none"
            />
            <button
              type="submit"
              disabled={twoFaBusy}
              className="w-full py-3 rounded-xl bg-[#9B87F5] hover:bg-[#AA99F8] text-[#08080B] text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {twoFaBusy ? 'Verifying...' : 'Unlock Dashboard'}
            </button>
          </form>

          <button
            type="button"
            onClick={logout}
            className="w-full py-2 text-xs text-[#91919E] hover:text-[#F5F5F7] cursor-pointer"
          >
            Sign out instead
          </button>
        </div>
      </div>
    );
  }

  const copyProfileLink = async () => {
    const url = `${window.location.origin}/${profile.username}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore
    }
  };

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between p-4 bg-[#101014] border-r border-[#26262E]">
      <div className="space-y-5 overflow-y-auto pr-1">
        <div className="flex items-center justify-between px-2 pt-1">
          <Link to="/" onClick={() => setMobileOpen(false)}>
            <VoidLogo size={24} />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[#91919E] hover:text-[#F5F5F7] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Dashboard navigation">
          {DASHBOARD_NAV.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-[#9B87F5]/15 text-[#F5F5F7] border border-[#9B87F5]/35 shadow-sm'
                    : 'text-[#91919E] hover:text-[#F5F5F7] hover:bg-[#1B1B22]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#9B87F5]' : ''}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}

          {isAdmin && (
            <Link
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-amber-300 hover:bg-amber-500/10 transition-colors mt-2"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Admin Console</span>
            </Link>
          )}
        </nav>
      </div>

      <div className="space-y-3 pt-4 border-t border-[#26262E]">
        <div className="rounded-xl bg-[#141419] border border-[#26262E] p-3 space-y-2">
          <Link
            to="/help"
            className="w-full py-2 px-3 rounded-lg bg-[#1B1B22] hover:bg-[#23232D] text-xs font-medium text-[#F5F5F7] flex items-center justify-center gap-2 transition-colors"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#9B87F5]" />
            Help Center
          </Link>
          <div className="grid grid-cols-2 gap-2">
            <Link
              to={`/${profile.username}`}
              target="_blank"
              className="py-2 px-2.5 rounded-lg bg-[#1B1B22] hover:bg-[#23232D] text-xs font-medium text-[#F5F5F7] flex items-center justify-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              My Page
            </Link>
            <button
              type="button"
              onClick={copyProfileLink}
              className="py-2 px-2.5 rounded-lg bg-[#9B87F5]/15 hover:bg-[#9B87F5]/25 border border-[#9B87F5]/30 text-xs font-medium text-[#F5F5F7] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5 text-[#9B87F5]" />}
              {copiedUrl ? 'Copied' : 'Share'}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-2 py-1.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full overflow-hidden bg-[#1B1B22] border border-[#26262E] shrink-0">
              {profile.avatarUrl && isSafeExternalUrl(profile.avatarUrl) ? (
                <img src={profile.avatarUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-bold">
                  {profile.username.slice(0, 1).toUpperCase()}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F5F5F7] truncate">{profile.username}</p>
              <p className="text-[11px] text-[#91919E] font-mono-data">UID {profile.uidNumber}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            title="Sign out"
            className="p-2 rounded-lg text-[#91919E] hover:text-[#F5F5F7] hover:bg-[#1B1B22] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 lg:hidden bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-68 max-w-[85vw] h-full"
              onClick={(e) => e.stopPropagation()}
            >
              {sidebarContent}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-30 h-14 px-3 sm:px-6 border-b border-[#26262E] bg-[#08080B]/85 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg bg-[#141419] border border-[#26262E] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="lg:hidden">
              <VoidLogo size={20} />
            </div>
            <span className="hidden lg:inline-flex items-center gap-2 text-xs text-[#91919E] truncate">
              <span className="text-[#F5F5F7] font-medium">void.lol/{profile.username}</span>
              <span>·</span>
              <span>UID #{profile.uidNumber}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell />
            <Link
              to={`/${profile.username}`}
              target="_blank"
              className="px-3 py-1.5 rounded-xl bg-[#141419] border border-[#26262E] hover:border-[#9B87F5]/60 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#9B87F5]" />
              <span className="hidden sm:inline">View Live</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
