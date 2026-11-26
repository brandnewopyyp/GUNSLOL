import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Gem,
  Globe,
  History,
  KeyRound,
  Laptop,
  LogOut,
  Mail,
  MessageCircle,
  RefreshCw,
  Shield,
  ShieldCheck,
  Ticket,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  changeUsername,
  deleteUserAccountData,
  getPlatformSettings,
  listUserCustomDomains,
  listUserSessions,
  markCustomDomainVerified,
  redeemPremiumCode,
  registerCustomDomain,
  removeCustomDomain,
  revokeAllOtherSessions,
  revokeUserSession,
  updateAccountSecurityPrefs,
  updatePublicProfile,
} from '../../lib/voidService';
import { DEFAULT_DISCORD, DEFAULT_PLATFORM_SETTINGS, normalizeUsername } from '../../lib/constants';
import { CustomDomainRecord, PlatformSettings, UserSessionRecord } from '../../types/void';

export function PremiumDashboardPage() {
  const { profile, isPremium, getProtectedHeaders } = useAuth();
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [stripeConfigured, setStripeConfigured] = useState(false);
  const [redeemInput, setRedeemInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    getPlatformSettings().then(setSettings).catch(() => undefined);
    fetch('/api/config/integrations')
      .then((r) => r.json())
      .then((d) => setStripeConfigured(Boolean(d.stripeConfigured)))
      .catch(() => undefined);
  }, []);

  if (!profile) return null;

  const handleCheckout = async () => {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const headers = await getProtectedHeaders();
      if (!headers.Authorization) throw new Error('Sign in required');
      const res = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers,
      });
      const data = await res.json();
      if (res.ok && data.url) {
        window.location.href = data.url;
      } else {
        setError(data.error || 'Checkout unavailable.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout request failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      await redeemPremiumCode(profile.uid, redeemInput);
      setMessage('Premium membership activated via redeem code.');
      setRedeemInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid redeem code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2.5">
          <Gem className="w-6 h-6 text-[#9B87F5]" />
          Premium Membership
        </h1>
        <p className="text-sm text-[#91919E] mt-1">
          Current Tier: <span className="text-[#F5F5F7] font-semibold">{isPremium ? 'Premium (Active)' : 'Free'}</span>
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-xs text-emerald-300">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-[#141419] border border-[#9B87F5]/50 p-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold">VOID.LOL Premium</h2>
            <p className="mt-1 text-3xl font-bold tabular-nums">
              €{settings.premiumPriceEur.toFixed(2)} <span className="text-xs font-normal text-[#91919E]">/ Lifetime</span>
            </p>
          </div>
          <ul className="space-y-2.5 text-sm text-[#91919E]">
            <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#9B87F5] shrink-0" /> All 8 profile layouts & custom fonts</li>
            <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#9B87F5] shrink-0" /> Exclusive Premium badge & page alias</li>
            <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#9B87F5] shrink-0" /> {(settings.premiumStorageLimitMb / 1024).toFixed(1)} GB media & font hosting quota</li>
            <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#9B87F5] shrink-0" /> Hide VOID.LOL footer branding</li>
          </ul>
          {isPremium ? (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-xs text-emerald-300 font-medium">
              Your account already holds Lifetime Premium access.
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleCheckout}
              className="w-full py-3 px-4 rounded-xl bg-[#9B87F5] text-[#08080B] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#AA99F8] transition-colors cursor-pointer disabled:opacity-50"
            >
              <CreditCard className="w-4 h-4" />
              {stripeConfigured ? 'Proceed to Stripe Checkout' : 'Stripe Checkout (Requires Server Key)'}
            </button>
          )}
        </div>

        <form onSubmit={handleRedeem} className="rounded-2xl bg-[#141419] border border-[#26262E] p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Ticket className="w-5 h-5 text-[#9B87F5]" />
              <h2 className="text-lg font-semibold">Redeem Gift or Promo Code</h2>
            </div>
            <p className="text-xs text-[#91919E] leading-relaxed">
              Administrators can generate single or multi-use codes in the Admin Console. Valid codes upgrade your account atomically.
            </p>
            <input
              type="text"
              required
              value={redeemInput}
              onChange={(e) => setRedeemInput(e.target.value.toUpperCase())}
              placeholder="VOID-PREMIUM-XXXX"
              className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2.5 text-sm font-mono-data"
            />
          </div>
          <button
            type="submit"
            disabled={busy || isPremium}
            className="w-full py-3 px-4 rounded-xl bg-[#1B1B22] border border-[#26262E] hover:border-[#9B87F5]/60 text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            Redeem Code
          </button>
        </form>
      </div>
    </div>
  );
}

export function AccountSettingsPage() {
  const { profile, privateAccount, isPremium, getProtectedHeaders, logout } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [newUsername, setNewUsername] = useState('');
  const [alias, setAlias] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [allowIndexing, setAllowIndexing] = useState(true);
  const [discordInvite, setDiscordInvite] = useState('');

  // Custom Domains
  const [domains, setDomains] = useState<CustomDomainRecord[]>([]);
  const [domainInput, setDomainInput] = useState('');
  const [verifyingDomain, setVerifyingDomain] = useState<string | null>(null);
  const [domainStatusMap, setDomainStatusMap] = useState<Record<string, string>>({});

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setNewUsername(profile.username);
      setAlias(profile.alias || '');
      setIsPublic(profile.isPublic);
      setAllowIndexing(profile.allowIndexing);
      setDiscordInvite(profile.discordConnection?.serverInviteUrl || '');
      listUserCustomDomains(profile.uid).then(setDomains).catch(() => undefined);
    }
  }, [profile]);

  // Verify signed Discord OAuth callback payload server-side before saving
  useEffect(() => {
    if (!profile) return;
    if (searchParams.get('discord_connected') !== '1') return;

    const payload = searchParams.get('discord_payload') || '';
    const sig = searchParams.get('discord_sig') || '';

    let cancelled = false;
    (async () => {
      try {
        if (!payload || !sig) {
          throw new Error('Missing Discord verification signature.');
        }
        const headers = await getProtectedHeaders();
        if (!headers.Authorization) throw new Error('Sign in required to complete Discord verification.');
        const res = await fetch('/api/oauth/discord/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...headers,
          },
          body: JSON.stringify({ payload, sig }),
        });
        const data = (await res.json()) as {
          valid?: boolean;
          discordId?: string;
          discordUsername?: string;
          discordAvatar?: string;
          error?: string;
        };
        if (!res.ok || !data.valid || !data.discordUsername) {
          throw new Error(data.error || 'Discord signature verification failed.');
        }

        await updatePublicProfile(profile.uid, {
          discordConnection: {
            ...DEFAULT_DISCORD,
            ...profile.discordConnection,
            connected: true,
            discordId: data.discordId || profile.discordConnection?.discordId || '',
            username: data.discordUsername,
            avatarUrl: data.discordAvatar || '',
          },
        });
        if (data.discordId) {
          await updateAccountSecurityPrefs(profile.uid, { discordId: data.discordId });
        }
        if (!cancelled) {
          setMsg(`Verified and linked Discord account @${data.discordUsername}.`);
          navigate('/dashboard/settings', { replace: true });
        }
      } catch (e) {
        if (!cancelled) {
          setErr(e instanceof Error ? e.message : 'Unable to verify Discord OAuth callback.');
          navigate('/dashboard/settings', { replace: true });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [searchParams, profile, getProtectedHeaders, navigate]);

  if (!profile || !privateAccount) return null;

  const handleUsernameSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const authHeaders = await getProtectedHeaders();
      const next = await changeUsername({
        uid: profile.uid,
        oldUsername: profile.username,
        newUsername,
        currentHistory: privateAccount.usernameHistory || [],
        authHeaders,
      });
      setMsg(`Username updated to void.lol/${next}`);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Unable to change username.');
    } finally {
      setBusy(false);
    }
  };

  const handlePrefsSave = async () => {
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      await updatePublicProfile(profile.uid, {
        alias: isPremium ? normalizeUsername(alias) : profile.alias || '',
        isPublic,
        allowIndexing,
        discordConnection: {
          ...profile.discordConnection,
          serverInviteUrl: discordInvite.trim(),
        },
      });
      setMsg('Account preferences saved.');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Unable to save preferences.');
    } finally {
      setBusy(false);
    }
  };

  const handleDiscordOAuth = async () => {
    setErr('');
    const headers = await getProtectedHeaders();
    if (!headers.Authorization) return;
    const res = await fetch('/api/oauth/discord/url', {
      headers,
    });
    const data = await res.json();
    if (res.ok && data.url) {
      window.location.href = data.url;
    } else {
      setErr(data.error || 'Discord OAuth credentials are not configured on the server.');
    }
  };

  const handleDisconnectDiscord = async () => {
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      await updatePublicProfile(profile.uid, {
        discordConnection: DEFAULT_DISCORD,
      });
      await updateAccountSecurityPrefs(profile.uid, { discordId: '' });
      setMsg('Disconnected Discord account and cleared live presence.');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Unable to disconnect Discord.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const clean = domainInput.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0].replace(/\.$/, '');
    if (!clean || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(clean) || clean.endsWith('void.lol')) {
      setErr('Enter a valid external custom domain (e.g. links.yourdomain.com).');
      return;
    }
    setBusy(true);
    try {
      const created = await registerCustomDomain({
        domain: clean,
        ownerUid: profile.uid,
        username: profile.username,
      });
      setDomains((prev) => [created, ...prev.filter((d) => d.domain !== created.domain)]);
      setDomainInput('');
      setMsg(`Registered ${clean}. Add the DNS TXT record below and click Verify DNS.`);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Unable to register domain.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyDomain = async (dom: CustomDomainRecord) => {
    setVerifyingDomain(dom.domain);
    setDomainStatusMap((prev) => ({ ...prev, [dom.domain]: '' }));
    try {
      const headers = await getProtectedHeaders();
      if (!headers.Authorization) throw new Error('Sign in required');
      const res = await fetch('/api/domains/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({
          domain: dom.domain,
          txtToken: dom.txtToken,
          username: profile.username,
        }),
      });
      const data = (await res.json()) as {
        verified?: boolean;
        verificationProof?: string;
        verifiedAt?: number;
        error?: string;
      };
      if (data.verified && data.verificationProof && data.verifiedAt) {
        await markCustomDomainVerified(dom.domain, data.verificationProof, data.verifiedAt);
        setDomains((prev) =>
          prev.map((d) =>
            d.domain === dom.domain
              ? { ...d, verified: true, verificationProof: data.verificationProof, verifiedAt: data.verifiedAt }
              : d
          )
        );
        setDomainStatusMap((prev) => ({ ...prev, [dom.domain]: 'DNS TXT verified and host routing activated.' }));
      } else {
        setDomainStatusMap((prev) => ({ ...prev, [dom.domain]: data.error || 'TXT record not found yet.' }));
      }
    } catch (e2) {
      setDomainStatusMap((prev) => ({
        ...prev,
        [dom.domain]: e2 instanceof Error ? e2.message : 'DNS verification error.',
      }));
    } finally {
      setVerifyingDomain(null);
    }
  };

  const handleRemoveDomain = async (domainName: string) => {
    try {
      const headers = await getProtectedHeaders();
      await removeCustomDomain(domainName, headers);
      setDomains((prev) => prev.filter((d) => d.domain !== domainName));
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not remove custom domain.');
    }
  };

  const handleExportData = () => {
    const safeAccount = { ...privateAccount };
    delete safeAccount.totpSecret;
    delete safeAccount.recoveryCodeHashes;
    const data = JSON.stringify({ profile, privateAccount: safeAccount }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `void-lol-export-${profile.username}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    setBusy(true);
    try {
      await deleteUserAccountData(profile.uid, profile.username);
      await logout();
      navigate('/');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not delete account.');
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Account Settings</h1>
        <p className="text-sm text-[#91919E] mt-1">Manage your handle, custom domain routing, Discord OAuth link, and personal data export.</p>
      </div>

      {err && <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">{err}</div>}
      {msg && <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-xs text-emerald-300">{msg}</div>}

      {/* Change Username & Username Change History */}
      <form onSubmit={handleUsernameSave} className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold">Change Username</h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 flex items-center rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2.5">
            <span className="text-sm text-[#91919E] mr-1 shrink-0">void.lol/</span>
            <input
              type="text"
              value={newUsername}
              onChange={(e) => setNewUsername(normalizeUsername(e.target.value))}
              className="w-full min-w-0 bg-transparent text-sm focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold cursor-pointer shrink-0"
          >
            Update Handle
          </button>
        </div>

        {(privateAccount.usernameHistory?.length || 0) > 0 && (
          <div className="pt-3 border-t border-[#26262E] space-y-2">
            <p className="text-xs font-medium text-[#91919E] flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-[#9B87F5]" />
              Username Change History ({privateAccount.usernameHistory?.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {privateAccount.usernameHistory?.map((oldName, idx) => (
                <span
                  key={`${oldName}-${idx}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#101014] border border-[#26262E] text-xs font-mono-data text-[#91919E]"
                >
                  <span className="text-[10px] text-[#9B87F5]">#{idx + 1}</span>
                  <span>@{oldName}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </form>

      {/* Custom Domain Support (DNS Verification & Host Routing) */}
      <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#9B87F5]" />
              Custom Domain Routing
            </h2>
            <p className="text-xs text-[#91919E] mt-0.5">
              Point your own domain or subdomain to serve your VOID.LOL profile directly on <code className="text-[#9B87F5]">/</code>.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddDomain} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="links.yourdomain.com"
            className="flex-1 rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2.5 text-sm text-[#F5F5F7]"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-xl bg-[#1B1B22] border border-[#26262E] hover:border-[#9B87F5]/60 text-xs font-semibold cursor-pointer shrink-0"
          >
            Add Domain
          </button>
        </form>

        {domains.length > 0 && (
          <div className="space-y-3 pt-2">
            {domains.map((dom) => (
              <div key={dom.domain} className="rounded-xl bg-[#101014] border border-[#26262E] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm font-semibold truncate">{dom.domain}</span>
                    {dom.verified ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[11px] text-emerald-300">
                        <CheckCircle2 className="w-3 h-3" />
                        Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-[11px] text-amber-300">
                        <AlertCircle className="w-3 h-3" />
                        Pending DNS
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={verifyingDomain === dom.domain}
                      onClick={() => handleVerifyDomain(dom)}
                      className="px-3 py-1.5 rounded-lg bg-[#9B87F5] text-[#08080B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${verifyingDomain === dom.domain ? 'animate-spin' : ''}`} />
                      {verifyingDomain === dom.domain ? 'Checking DNS...' : 'Verify DNS'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveDomain(dom.domain)}
                      className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                      aria-label="Remove domain"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] bg-[#141419] border border-[#26262E] rounded-lg p-3">
                  <div>
                    <p className="text-[#91919E]">1. TXT Record Host</p>
                    <p className="font-mono-data text-[#F5F5F7] break-all mt-0.5">_void-verify.{dom.domain}</p>
                  </div>
                  <div>
                    <p className="text-[#91919E]">2. TXT Record Value</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <p className="font-mono-data text-[#9B87F5] break-all flex-1">void-verify={dom.txtToken}</p>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(`void-verify=${dom.txtToken}`).catch(() => undefined);
                          setCopiedToken(dom.domain);
                          window.setTimeout(() => setCopiedToken(null), 1500);
                        }}
                        className="p-1 rounded bg-[#1B1B22] text-[#91919E] hover:text-[#F5F5F7] cursor-pointer shrink-0"
                        title="Copy TXT value"
                      >
                        {copiedToken === dom.domain ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                  <div className="sm:col-span-2 pt-1 border-t border-[#26262E]/70">
                    <p className="text-[#91919E]">
                      3. Optional CNAME Target: <code className="text-[#F5F5F7]">cname.void.lol</code>
                    </p>
                  </div>
                </div>

                {domainStatusMap[dom.domain] && (
                  <p className={`text-xs ${dom.verified ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {domainStatusMap[dom.domain]}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Privacy & Alias */}
      <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold">Discovery, Alias & Discord</h2>
        <div>
          <label className="block text-xs text-[#91919E] mb-1">Secondary Page Alias {isPremium ? '' : '(Premium)'}</label>
          <input
            type="text"
            disabled={!isPremium}
            value={alias}
            onChange={(e) => setAlias(normalizeUsername(e.target.value))}
            placeholder="short-alias"
            className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2.5 text-sm disabled:opacity-45"
          />
        </div>
        <div>
          <label className="block text-xs text-[#91919E] mb-1">Discord Server Invite URL</label>
          <input
            type="url"
            value={discordInvite}
            onChange={(e) => setDiscordInvite(e.target.value)}
            placeholder="https://discord.gg/..."
            className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2.5 text-sm"
          />
        </div>
        <label className="flex items-center justify-between text-sm cursor-pointer gap-3">
          <span>Show my profile on the public Leaderboard</span>
          <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="accent-[#9B87F5]" />
        </label>
        <label className="flex items-center justify-between text-sm cursor-pointer gap-3">
          <span>Allow search engine indexing</span>
          <input type="checkbox" checked={allowIndexing} onChange={(e) => setAllowIndexing(e.target.checked)} className="accent-[#9B87F5]" />
        </label>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={handlePrefsSave}
            className="px-4 py-2.5 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold cursor-pointer"
          >
            Save Preferences
          </button>
          <button
            type="button"
            onClick={handleDiscordOAuth}
            className="px-4 py-2.5 rounded-xl bg-[#5865F2] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            {profile.discordConnection?.connected
              ? `Connected (@${profile.discordConnection.username})`
              : 'Connect via Discord OAuth'}
          </button>
          {profile.discordConnection?.connected && (
            <>
              <Link
                to="/dashboard/customize"
                className="px-3.5 py-2.5 rounded-xl bg-[#1B1B22] border border-[#26262E] hover:border-[#9B87F5]/60 text-xs font-medium text-[#F5F5F7]"
              >
                Presence Card Settings
              </Link>
              <button
                type="button"
                disabled={busy}
                onClick={handleDisconnectDiscord}
                className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium cursor-pointer"
              >
                Disconnect
              </button>
            </>
          )}
        </div>
        <p className="text-[11px] text-[#91919E]">
          Once connected via official Discord OAuth, toggle live game and Spotify presence visibility in Customize Studio.
        </p>
      </div>

      {/* Data Export & Deletion */}
      <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold">Data Portability & Account Deletion</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportData}
            className="px-4 py-2.5 rounded-xl bg-[#1B1B22] border border-[#26262E] text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#9B87F5]" />
            Export My Data (JSON)
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleDeleteAccount}
            className="px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Delete Profile & Data
          </button>
        </div>
      </div>
    </div>
  );
}

export function SecurityDashboardPage() {
  const {
    firebaseUser,
    privateAccount,
    currentSessionId,
    completeTwoFactorChallenge,
    setSessionProofToken,
    markSessionTimestampCurrent,
    getProtectedHeaders,
    logout,
  } = useAuth();

  const [sessions, setSessions] = useState<UserSessionRecord[]>([]);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // TOTP enrollment state
  const [setupData, setSetupData] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [plaintextCodes, setPlaintextCodes] = useState<string[] | null>(null);

  useEffect(() => {
    if (!firebaseUser || !privateAccount) return;
    setRecoveryEmail(privateAccount.recoveryEmail || '');
    listUserSessions(firebaseUser.uid).then(setSessions).catch(() => undefined);
  }, [firebaseUser, privateAccount]);

  if (!firebaseUser || !privateAccount) return null;

  const handleStart2faSetup = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const headers = await getProtectedHeaders();
      if (!headers.Authorization) throw new Error('Authentication required');
      const res = await fetch('/api/2fa/setup', {
        method: 'POST',
        headers,
      });
      const data = (await res.json()) as { secret?: string; qrDataUrl?: string; error?: string };
      if (!res.ok || !data.secret || !data.qrDataUrl) {
        throw new Error(data.error || 'Unable to start authenticator enrollment.');
      }
      setSetupData({ secret: data.secret, qrDataUrl: data.qrDataUrl });
      setVerifyCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start 2FA setup.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm2faSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setupData) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const headers = await getProtectedHeaders();
      if (!headers.Authorization) throw new Error('Authentication required');
      const verifyRes = await fetch('/api/2fa/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({
          secret: setupData.secret,
          code: verifyCode.trim(),
        }),
      });
      const verifyBody = (await verifyRes.json()) as { valid?: boolean; twoFactorProof?: string; error?: string };
      if (!verifyRes.ok || !verifyBody.valid) {
        throw new Error(verifyBody.error || 'Invalid 6-digit authenticator code.');
      }

      const protectedHeaders: Record<string, string> = {
        ...headers,
        ...(verifyBody.twoFactorProof ? { 'X-Void-2FA': verifyBody.twoFactorProof } : {}),
      };

      const codesRes = await fetch('/api/2fa/recovery-codes', {
        method: 'POST',
        headers: protectedHeaders,
      });
      const codesBody = (await codesRes.json()) as { codes?: string[]; hashes?: string[]; error?: string };
      if (!codesRes.ok || !codesBody.codes || !codesBody.hashes) {
        throw new Error(codesBody.error || 'Could not generate backup recovery codes.');
      }

      const stateRes = await fetch('/api/2fa/state', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...protectedHeaders,
        },
        body: JSON.stringify({ enabled: true }),
      });
      if (!stateRes.ok) {
        const stateBody = (await stateRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(stateBody.error || 'Failed to activate server-side 2FA enforcement.');
      }

      await updateAccountSecurityPrefs(firebaseUser.uid, {
        twoFactorEnabled: true,
        totpSecret: setupData.secret,
        recoveryCodeHashes: codesBody.hashes,
      });
      completeTwoFactorChallenge(verifyBody.twoFactorProof);
      setPlaintextCodes(codesBody.codes);
      setSetupData(null);
      setVerifyCode('');
      setNotice('TOTP Two-Factor Authentication enabled. Save your single-use recovery codes below.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to verify authenticator code.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerateCodes = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const headers = await getProtectedHeaders();
      if (!headers.Authorization) throw new Error('Authentication required');
      const codesRes = await fetch('/api/2fa/recovery-codes', {
        method: 'POST',
        headers,
      });
      const codesBody = (await codesRes.json()) as { codes?: string[]; hashes?: string[]; error?: string };
      if (!codesRes.ok || !codesBody.codes || !codesBody.hashes) {
        throw new Error(codesBody.error || 'Failed to generate new recovery codes.');
      }
      await updateAccountSecurityPrefs(firebaseUser.uid, { recoveryCodeHashes: codesBody.hashes });
      setPlaintextCodes(codesBody.codes);
      setNotice('New single-use recovery codes issued. Previous codes are invalidated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not regenerate recovery codes.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const headers = await getProtectedHeaders();
      if (!headers.Authorization) throw new Error('Authentication required');
      const res = await fetch('/api/2fa/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({
          secret: privateAccount.totpSecret || '',
          code: disableCode.trim(),
          recoveryCodeHashes: privateAccount.recoveryCodeHashes || [],
        }),
      });
      const data = (await res.json()) as { valid?: boolean; twoFactorProof?: string; error?: string };
      if (!res.ok || !data.valid) {
        throw new Error(data.error || 'Enter a valid authenticator or recovery code to disable 2FA.');
      }

      const stateRes = await fetch('/api/2fa/state', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
          ...(data.twoFactorProof ? { 'X-Void-2FA': data.twoFactorProof } : {}),
        },
        body: JSON.stringify({ enabled: false }),
      });
      if (!stateRes.ok) {
        const stateBody = (await stateRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(stateBody.error || 'Unable to update server-side 2FA state.');
      }

      await updateAccountSecurityPrefs(firebaseUser.uid, {
        twoFactorEnabled: false,
        totpSecret: '',
        recoveryCodeHashes: [],
      });
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(`void_2fa_ok_${firebaseUser.uid}`);
        sessionStorage.removeItem(`void_2fa_proof_${firebaseUser.uid}`);
      }
      setPlaintextCodes(null);
      setDisableCode('');
      setNotice('Two-Factor Authentication disabled.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to disable 2FA.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRecoveryEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const trimmed = recoveryEmail.trim().toLowerCase();
    if (trimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Enter a valid recovery email address.');
      return;
    }
    setBusy(true);
    try {
      await updateAccountSecurityPrefs(firebaseUser.uid, { recoveryEmail: trimmed });
      setNotice('Account recovery email saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update recovery email.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    await revokeUserSession(firebaseUser.uid, sessionId);
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
  };

  const handleRevokeAllOthers = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      markSessionTimestampCurrent();
      const headers = await getProtectedHeaders();
      const proofs = await revokeAllOtherSessions(firebaseUser.uid, currentSessionId, headers);
      if (proofs?.sessionProof) {
        setSessionProofToken(firebaseUser.uid, proofs.sessionProof, proofs.twoFactorProof);
      }
      setSessions((prev) => prev.filter((s) => s.id === currentSessionId));
      setNotice('All other active sessions have been signed out across Firestore and API routes.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revoke other sessions.');
    } finally {
      setBusy(false);
    }
  };

  const downloadRecoveryCodes = () => {
    if (!plaintextCodes) return;
    const content = `VOID.LOL Recovery Codes (${firebaseUser.email})\nEach code can be used once.\n\n${plaintextCodes.join('\n')}\n`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'void-lol-recovery-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2.5">
          <Shield className="w-6 h-6 text-[#9B87F5]" />
          Security, 2FA & Active Sessions
        </h1>
        <p className="text-sm text-[#91919E] mt-1">
          Configure authenticator TOTP 2FA, recovery backups, and manage signed-in devices.
        </p>
      </div>

      {error && <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">{error}</div>}
      {notice && <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-xs text-emerald-300">{notice}</div>}

      {/* Verified Identity + Real TOTP 2FA */}
      <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">Primary Google Identity</p>
            <p className="text-xs text-[#91919E] break-all">{firebaseUser.email}</p>
          </div>
          <span className="text-xs text-emerald-400 font-medium inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            {firebaseUser.emailVerified ? 'Email Verified' : 'Unverified'}
          </span>
        </div>

        <div className="pt-4 border-t border-[#26262E] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#9B87F5]" />
                Two-Factor Authenticator (TOTP)
              </p>
              <p className="text-xs text-[#91919E] mt-0.5">
                {privateAccount.twoFactorEnabled
                  ? `Active · ${privateAccount.recoveryCodeHashes?.length || 0} recovery codes remaining`
                  : 'Protect dashboard & account actions with a 6-digit authenticator code.'}
              </p>
            </div>

            {!privateAccount.twoFactorEnabled && !setupData && (
              <button
                type="button"
                disabled={busy}
                onClick={handleStart2faSetup}
                className="px-4 py-2 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Set Up Authenticator
              </button>
            )}
          </div>

          {/* QR Enrollment Flow */}
          {setupData && (
            <form onSubmit={handleConfirm2faSetup} className="rounded-xl bg-[#101014] border border-[#26262E] p-4 space-y-4">
              <div className="flex flex-col sm:flex-row items-center gap-5">
                <img
                  src={setupData.qrDataUrl}
                  alt="Scan TOTP QR code"
                  className="w-40 h-40 rounded-xl bg-white p-2 shrink-0"
                />
                <div className="space-y-2 text-xs min-w-0">
                  <p className="font-semibold text-[#F5F5F7]">1. Scan QR in Google Authenticator, Authy, or 1Password</p>
                  <p className="text-[#91919E]">Or enter manual Base32 setup key:</p>
                  <code className="block px-2.5 py-1.5 rounded-lg bg-[#141419] border border-[#26262E] font-mono-data text-[#9B87F5] break-all">
                    {setupData.secret}
                  </code>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit code"
                  className="flex-1 rounded-xl bg-[#141419] border border-[#26262E] px-3.5 py-2 text-sm font-mono-data tracking-widest"
                />
                <button
                  type="submit"
                  disabled={busy || verifyCode.length !== 6}
                  className="px-4 py-2 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Verify & Activate
                </button>
                <button
                  type="button"
                  onClick={() => setSetupData(null)}
                  className="px-3 py-2 rounded-xl bg-[#1B1B22] border border-[#26262E] text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Newly Issued Recovery Codes Display */}
          {plaintextCodes && (
            <div className="rounded-xl bg-[#101014] border border-emerald-500/35 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-emerald-300">Save Your Single-Use Recovery Codes</p>
                <button
                  type="button"
                  onClick={downloadRecoveryCodes}
                  className="px-3 py-1 rounded-lg bg-[#1B1B22] border border-[#26262E] text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3 h-3 text-[#9B87F5]" />
                  Download .TXT
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {plaintextCodes.map((c) => (
                  <div key={c} className="px-2.5 py-1.5 rounded-lg bg-[#141419] border border-[#26262E] text-center font-mono-data text-xs">
                    {c}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Manage Enabled 2FA */}
          {privateAccount.twoFactorEnabled && (
            <div className="rounded-xl bg-[#101014] border border-[#26262E] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-emerald-300 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  TOTP 2FA Enabled
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRegenerateCodes}
                  className="px-3 py-1.5 rounded-lg bg-[#1B1B22] border border-[#26262E] text-xs font-medium cursor-pointer"
                >
                  Regenerate Recovery Codes
                </button>
              </div>
              <form onSubmit={handleDisable2fa} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#26262E]">
                <input
                  type="text"
                  required
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value)}
                  placeholder="Enter 6-digit code or XXXX-XXXX to disable"
                  className="flex-1 rounded-xl bg-[#141419] border border-[#26262E] px-3 py-2 text-xs font-mono-data"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer shrink-0"
                >
                  Disable 2FA
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Account Recovery Contact */}
      <form onSubmit={handleSaveRecoveryEmail} className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-3">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Mail className="w-4 h-4 text-[#9B87F5]" />
          Account Recovery Email
        </h2>
        <p className="text-xs text-[#91919E]">
          Used for ownership recovery verification if you lose access to your authenticator device.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="email"
            value={recoveryEmail}
            onChange={(e) => setRecoveryEmail(e.target.value)}
            placeholder="backup@domain.com"
            className="flex-1 rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2.5 text-sm text-[#F5F5F7]"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-xl bg-[#1B1B22] border border-[#26262E] hover:border-[#9B87F5]/60 text-xs font-semibold cursor-pointer shrink-0"
          >
            Save Recovery Email
          </button>
        </div>
      </form>

      {/* Active Sessions Management */}
      <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Laptop className="w-4 h-4 text-[#9B87F5]" />
              Active Browser Sessions ({sessions.length})
            </h2>
            <p className="text-xs text-[#91919E] mt-0.5">
              Revoke individual browser sessions or invalidate all other signed-in devices.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleRevokeAllOthers}
              className="px-3.5 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer"
            >
              Sign Out All Other Devices
            </button>
            <button
              type="button"
              onClick={logout}
              className="px-3.5 py-2 rounded-xl bg-[#1B1B22] border border-[#26262E] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out Here
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {sessions.length === 0 ? (
            <p className="text-xs text-[#91919E]">Only this current session is recorded.</p>
          ) : (
            sessions.map((s) => {
              const isCurrent = s.id === currentSessionId;
              return (
                <div
                  key={s.id}
                  className="rounded-xl bg-[#101014] border border-[#26262E] p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-[#F5F5F7] truncate">{s.deviceLabel}</p>
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-semibold text-emerald-300">
                          This Device
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#91919E] mt-0.5">
                      Last active: {new Date(s.lastActiveAt || Date.now()).toLocaleString()}
                    </p>
                  </div>

                  {!isCurrent && (
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(s.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#1B1B22] border border-[#26262E] hover:border-rose-500/40 text-xs text-rose-300 cursor-pointer"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
