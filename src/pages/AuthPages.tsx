import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, Lock, ShieldCheck, X } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { VoidLogo } from '../components/VoidLogo';
import { useAuth } from '../context/AuthContext';
import { checkUsernameAvailability, claimUsernameAndCreateProfile } from '../lib/voidService';
import { normalizeUsername } from '../lib/constants';

export function LoginPage() {
  const { firebaseUser, profile, authReady, profileLoading, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!authReady || profileLoading) return;
    if (firebaseUser) {
      navigate(profile ? '/dashboard' : '/register', { replace: true });
    }
  }, [firebaseUser, profile, authReady, profileLoading, navigate]);

  const handleGoogleLogin = async () => {
    setError('');
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please allow popups and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12 sm:py-16">
        <div className="w-full max-w-md rounded-2xl bg-[#141419] border border-[#26262E] p-6 sm:p-8">
          <div className="mb-6">
            <VoidLogo size={26} />
            <h1 className="mt-5 text-2xl font-bold tracking-tight">Welcome back</h1>
            <p className="mt-1.5 text-sm text-[#91919E]">
              Sign in with your verified Google account to manage your VOID.LOL profile.
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleLogin}
            className="w-full py-3 px-4 rounded-xl bg-[#9B87F5] text-[#08080B] text-sm font-semibold hover:bg-[#AA99F8] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <span>{busy ? 'Connecting...' : 'Continue with Google'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="mt-6 pt-6 border-t border-[#26262E] flex flex-wrap items-center justify-between gap-2 text-xs text-[#91919E]">
            <Link to="/register" className="hover:text-[#F5F5F7] transition-colors">
              Claim a new username
            </Link>
            <Link to="/forgot-password" className="hover:text-[#F5F5F7] transition-colors">
              Account recovery
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { firebaseUser, profile, authReady, profileLoading, signInWithGoogle } = useAuth();

  const [username, setUsername] = useState(() => normalizeUsername(searchParams.get('username') || ''));
  const [displayName, setDisplayName] = useState('');
  const [avail, setAvail] = useState<{ checking: boolean; available?: boolean; reason?: string }>({
    checking: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authReady && !profileLoading && firebaseUser && profile) {
      navigate('/dashboard', { replace: true });
    }
  }, [authReady, profileLoading, firebaseUser, profile, navigate]);

  useEffect(() => {
    if (firebaseUser?.displayName && !displayName) {
      setDisplayName(firebaseUser.displayName.slice(0, 60));
    }
  }, [firebaseUser, displayName]);

  useEffect(() => {
    const clean = normalizeUsername(username);
    if (!clean) {
      setAvail({ checking: false });
      return;
    }
    setAvail({ checking: true });
    const t = window.setTimeout(async () => {
      try {
        const res = await checkUsernameAvailability(clean);
        setAvail({ checking: false, available: res.available, reason: res.reason });
      } catch {
        setAvail({ checking: false });
      }
    }, 300);
    return () => window.clearTimeout(t);
  }, [username]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const clean = normalizeUsername(username);
    if (!clean) {
      setError('Please enter a valid username.');
      return;
    }

    setBusy(true);
    try {
      const user = firebaseUser || (await signInWithGoogle());
      await claimUsernameAndCreateProfile({
        uid: user.uid,
        email: user.email || '',
        username: clean,
        displayName: displayName || user.displayName || clean,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to claim username.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12 sm:py-16">
        <div className="w-full max-w-md rounded-2xl bg-[#141419] border border-[#26262E] p-6 sm:p-8">
          <VoidLogo size={26} />
          <h1 className="mt-5 text-2xl font-bold tracking-tight">Claim your VOID.LOL handle</h1>
          <p className="mt-1.5 text-sm text-[#91919E]">
            Reserve your unique link and configure your profile in seconds.
          </p>

          {error && (
            <div className="mt-5 rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#91919E] mb-1.5">Username</label>
              <div className="flex items-center rounded-xl bg-[#101014] border border-[#26262E] focus-within:border-[#9B87F5] px-3.5 py-2.5 min-w-0">
                <span className="text-sm text-[#91919E] mr-1 shrink-0">void.lol/</span>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                  placeholder="yourname"
                  className="w-full min-w-0 bg-transparent text-sm text-[#F5F5F7] focus:outline-none"
                />
                {username && !avail.checking && (
                  avail.available ? (
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <X className="w-4 h-4 text-rose-400 shrink-0" />
                  )
                )}
              </div>
              {username && !avail.checking && avail.available === false && (
                <p className="mt-1.5 text-xs text-rose-400">{avail.reason}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#91919E] mb-1.5">Display Name</label>
              <input
                type="text"
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="How your name appears on your page"
                className="w-full rounded-xl bg-[#101014] border border-[#26262E] focus:border-[#9B87F5] px-3.5 py-2.5 text-sm text-[#F5F5F7] focus:outline-none"
              />
            </div>

            {firebaseUser ? (
              <div className="rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2.5 text-xs text-[#91919E] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">Authenticated as {firebaseUser.email}</span>
              </div>
            ) : (
              <p className="text-xs text-[#91919E]">
                Clicking below connects your verified Google account and locks your handle atomically.
              </p>
            )}

            <button
              type="submit"
              disabled={busy || avail.checking || avail.available === false}
              className="w-full py-3 px-4 rounded-xl bg-[#9B87F5] text-[#08080B] text-sm font-semibold hover:bg-[#AA99F8] transition-colors cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Creating profile...' : firebaseUser ? 'Claim Handle & Enter Dashboard' : 'Continue with Google & Claim'}
            </button>
          </form>

          <p className="mt-6 text-xs text-[#91919E] text-center">
            Already registered?{' '}
            <Link to="/login" className="text-[#9B87F5] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function ForgotPasswordPage() {
  return (
    <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-2xl bg-[#141419] border border-[#26262E] p-8">
          <div className="w-10 h-10 rounded-xl bg-[#1B1B22] border border-[#26262E] flex items-center justify-center text-[#9B87F5] mb-5">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold">Account Access & Recovery</h1>
          <p className="mt-2 text-sm text-[#91919E] leading-relaxed">
            VOID.LOL uses verified Google Authentication so you never have to manage separate passwords. If you lost access to your Google account, recover it through Google Account Recovery, or submit a support appeal if you need ownership assistance.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              to="/login"
              className="w-full py-2.5 px-4 rounded-xl bg-[#9B87F5] text-[#08080B] text-sm font-semibold text-center"
            >
              Back to Sign In
            </Link>
            <Link
              to="/report?type=appeal"
              className="w-full py-2.5 px-4 rounded-xl border border-[#26262E] bg-[#1B1B22] text-sm font-medium text-center hover:bg-[#23232D]"
            >
              Submit Account Appeal
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
