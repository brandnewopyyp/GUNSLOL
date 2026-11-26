import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Check,
  Eye,
  EyeOff,
  FileText,
  Flag,
  FolderOpen,
  Plus,
  Sparkles,
  Ticket,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminCreateRedeemCode,
  adminDeleteCommunityTheme,
  adminListAllCommunityThemes,
  adminListAllMediaFiles,
  adminListAllProfiles,
  adminListAuditLogs,
  adminListRedeemCodes,
  adminListReports,
  adminModerateCommunityTheme,
  adminModerateFile,
  adminSetProfileBadges,
  adminSetUserMembershipAndRole,
  adminToggleRedeemCode,
  adminToggleSuspendProfile,
  adminUpdatePlatformSettings,
  adminUpdateReportStatus,
  getPlatformSettings,
} from '../../lib/voidService';
import { BADGE_CATALOG, DEFAULT_PLATFORM_SETTINGS } from '../../lib/constants';
import {
  AuditLogRecord,
  BadgeId,
  CommunityThemeRecord,
  MediaFileRecord,
  PlatformSettings,
  PublicProfile,
  RedeemCodeRecord,
  SafetyReportRecord,
  UserRole,
} from '../../types/void';
import { BadgeIcon } from '../../components/SocialIcons';

function useActor() {
  const { firebaseUser } = useAuth();
  return {
    uid: firebaseUser?.uid || '',
    email: firebaseUser?.email || 'admin@void.lol',
  };
}

export function AdminOverviewPage() {
  const [counts, setCounts] = useState({ profiles: 0, openReports: 0, files: 0, themes: 0, codes: 0 });

  useEffect(() => {
    Promise.all([
      adminListAllProfiles().catch(() => []),
      adminListReports().catch(() => []),
      adminListAllMediaFiles().catch(() => []),
      adminListAllCommunityThemes().catch(() => []),
      adminListRedeemCodes().catch(() => []),
    ]).then(([profiles, reports, files, themes, codes]) => {
      setCounts({
        profiles: profiles.length,
        openReports: reports.filter((r) => r.status === 'open').length,
        files: files.length,
        themes: themes.length,
        codes: codes.filter((c) => c.active).length,
      });
    });
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Administration Overview</h1>
        <p className="text-sm text-[#91919E] mt-1">All privileged mutations are authorized server-side and written to immutable audit logs.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Link to="/admin/users" className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 hover:border-[#9B87F5]/60">
          <div className="flex justify-between text-xs text-[#91919E]"><span>Registered Profiles</span><Users className="w-4 h-4 text-[#9B87F5]" /></div>
          <p className="mt-2 text-2xl font-bold font-mono-data tabular-nums">{counts.profiles}</p>
        </Link>
        <Link to="/admin/reports" className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 hover:border-[#9B87F5]/60">
          <div className="flex justify-between text-xs text-[#91919E]"><span>Open Reports</span><Flag className="w-4 h-4 text-[#9B87F5]" /></div>
          <p className="mt-2 text-2xl font-bold font-mono-data tabular-nums">{counts.openReports}</p>
        </Link>
        <Link to="/admin/files" className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 hover:border-[#9B87F5]/60">
          <div className="flex justify-between text-xs text-[#91919E]"><span>Hosted Files</span><FolderOpen className="w-4 h-4 text-[#9B87F5]" /></div>
          <p className="mt-2 text-2xl font-bold font-mono-data tabular-nums">{counts.files}</p>
        </Link>
        <Link to="/admin/themes" className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 hover:border-[#9B87F5]/60">
          <div className="flex justify-between text-xs text-[#91919E]"><span>Community Themes</span><Sparkles className="w-4 h-4 text-[#9B87F5]" /></div>
          <p className="mt-2 text-2xl font-bold font-mono-data tabular-nums">{counts.themes}</p>
        </Link>
        <Link to="/admin/payments" className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 hover:border-[#9B87F5]/60">
          <div className="flex justify-between text-xs text-[#91919E]"><span>Active Redeem Codes</span><Ticket className="w-4 h-4 text-[#9B87F5]" /></div>
          <p className="mt-2 text-2xl font-bold font-mono-data tabular-nums">{counts.codes}</p>
        </Link>
      </div>
    </div>
  );
}

export function AdminUsersPage() {
  const actor = useActor();
  const [profiles, setProfiles] = useState<PublicProfile[]>([]);
  const [search, setSearch] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const load = () => {
    adminListAllProfiles().then(setProfiles).catch(() => undefined);
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = profiles.filter(
    (p) =>
      !search.trim() ||
      p.username.includes(search.toLowerCase()) ||
      p.displayName.toLowerCase().includes(search.toLowerCase())
  );

  const toggleSuspend = async (p: PublicProfile) => {
    setBusyUid(p.uid);
    await adminToggleSuspendProfile(actor, p.uid, !p.isSuspended, p.isSuspended ? '' : 'Policy violation');
    load();
    setBusyUid(null);
    setNotice(`Updated suspension status for @${p.username}`);
  };

  const grantPremium = async (p: PublicProfile, tier: 'free' | 'premium') => {
    setBusyUid(p.uid);
    await adminSetUserMembershipAndRole(actor, p.uid, `${p.username}@void.lol`, { membershipTier: tier });
    setNotice(`Set ${p.username} membership tier to ${tier}`);
    setBusyUid(null);
  };

  const setRole = async (p: PublicProfile, role: UserRole) => {
    setBusyUid(p.uid);
    await adminSetUserMembershipAndRole(actor, p.uid, `${p.username}@void.lol`, { role });
    setNotice(`Assigned role ${role} to @${p.username}`);
    setBusyUid(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Users, Profiles & RBAC</h1>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by username..."
          className="rounded-xl bg-[#141419] border border-[#26262E] px-3.5 py-2 text-sm"
        />
      </div>

      {notice && <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-2.5 text-xs text-emerald-300">{notice}</div>}

      <div className="rounded-2xl bg-[#141419] border border-[#26262E] overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#26262E] text-xs text-[#91919E]">
            <tr>
              <th className="px-4 py-3">UID</th>
              <th className="px-4 py-3">Handle</th>
              <th className="px-4 py-3">Views</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#26262E]">
            {filtered.map((p) => (
              <tr key={p.uid} className="hover:bg-[#1B1B22]/50">
                <td className="px-4 py-3 font-mono-data tabular-nums">#{p.uidNumber}</td>
                <td className="px-4 py-3">
                  <Link to={`/${p.username}`} target="_blank" className="font-medium hover:text-[#9B87F5]">
                    @{p.username}
                  </Link>
                </td>
                <td className="px-4 py-3 font-mono-data tabular-nums">{p.viewsCount}</td>
                <td className="px-4 py-3 text-xs">
                  {p.isSuspended ? (
                    <span className="text-rose-400">Suspended</span>
                  ) : (
                    <span className="text-emerald-400">Active</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyUid === p.uid}
                      onClick={() => toggleSuspend(p)}
                      className="px-2.5 py-1 rounded-lg bg-[#1B1B22] border border-[#26262E] text-xs cursor-pointer"
                    >
                      {p.isSuspended ? 'Unsuspend' : 'Suspend'}
                    </button>
                    <button
                      type="button"
                      disabled={busyUid === p.uid}
                      onClick={() => grantPremium(p, 'premium')}
                      className="px-2.5 py-1 rounded-lg bg-[#9B87F5]/15 text-[#9B87F5] text-xs cursor-pointer"
                    >
                      Grant Premium
                    </button>
                    <select
                      defaultValue=""
                      onChange={(e) => e.target.value && setRole(p, e.target.value as UserRole)}
                      className="rounded-lg bg-[#101014] border border-[#26262E] px-2 py-1 text-xs"
                    >
                      <option value="" disabled>Set Role...</option>
                      <option value="user">User</option>
                      <option value="support">Support</option>
                      <option value="analyst">Analyst</option>
                      <option value="moderator">Moderator</option>
                      <option value="administrator">Administrator</option>
                    </select>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminReportsPage() {
  const actor = useActor();
  const [reports, setReports] = useState<SafetyReportRecord[]>([]);

  const load = () => adminListReports().then(setReports).catch(() => undefined);
  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id: string, status: SafetyReportRecord['status']) => {
    await adminUpdateReportStatus(actor, id, status, `Updated by moderator to ${status}`);
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Reports & Appeals Queue</h1>
      {reports.length === 0 ? (
        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-10 text-center text-sm text-[#91919E]">
          No open or historical reports.
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <div key={r.id} className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold">
                  {r.targetType.toUpperCase()} · {r.targetId}
                </p>
                <p className="text-xs text-[#9B87F5] mt-0.5">{r.reason}</p>
                <p className="text-xs text-[#91919E] mt-1">{r.details}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-mono-data text-[#91919E] mr-2">{r.status}</span>
                {(['reviewing', 'resolved', 'dismissed'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateStatus(r.id, st)}
                    className="px-3 py-1.5 rounded-lg bg-[#1B1B22] border border-[#26262E] hover:border-[#9B87F5]/60 text-xs capitalize cursor-pointer"
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminFilesPage() {
  const actor = useActor();
  const [files, setFiles] = useState<MediaFileRecord[]>([]);

  const load = () => adminListAllMediaFiles().then(setFiles).catch(() => undefined);
  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Hosted Media Moderation</h1>
      <div className="rounded-2xl bg-[#141419] border border-[#26262E] overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#26262E] text-xs text-[#91919E]">
            <tr>
              <th className="px-4 py-3">File Name</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#26262E]">
            {files.map((f) => (
              <tr key={f.id}>
                <td className="px-4 py-3">
                  <a href={f.url} target="_blank" rel="noreferrer" className="hover:text-[#9B87F5]">
                    {f.fileName}
                  </a>
                </td>
                <td className="px-4 py-3 text-xs text-[#91919E]">{f.mimeType}</td>
                <td className="px-4 py-3 text-xs">{f.moderationStatus}</td>
                <td className="px-4 py-3 flex gap-2">
                  {(['active', 'flagged', 'removed'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={async () => {
                        await adminModerateFile(actor, f.id, st);
                        load();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#1B1B22] border border-[#26262E] text-xs capitalize cursor-pointer"
                    >
                      {st}
                    </button>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminThemesPage() {
  const actor = useActor();
  const [themes, setThemes] = useState<CommunityThemeRecord[]>([]);
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const load = () => adminListAllCommunityThemes().then(setThemes).catch(() => undefined);
  useEffect(() => {
    load();
  }, []);

  const filtered = themes.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.title.toLowerCase().includes(q) ||
      t.authorUsername.toLowerCase().includes(q) ||
      (t.tags || []).some((tag) => tag.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-[#9B87F5]" />
            Community Theme Moderation
          </h1>
          <p className="text-xs text-[#91919E] mt-1">
            Review marketplace themes, hide inappropriate presets from public discovery, or permanently remove them.
          </p>
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search title, author, or tag..."
          className="rounded-xl bg-[#141419] border border-[#26262E] px-3.5 py-2 text-sm w-full sm:w-64"
        />
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-2.5 text-xs text-emerald-300">
          {notice}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-10 text-center text-sm text-[#91919E]">
          No community themes match your search.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl bg-[#141419] border border-[#26262E] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[#F5F5F7] truncate">{t.title}</span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                      t.isPublic
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {t.isPublic ? 'Published' : 'Hidden'}
                  </span>
                  <span className="text-xs font-mono-data text-[#91919E]">@{t.authorUsername}</span>
                  <span className="text-xs text-[#91919E] tabular-nums">· {t.usesCount || 0} uses</span>
                </div>
                <p className="text-xs text-[#91919E] line-clamp-2">{t.description || 'No description provided.'}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyId === t.id}
                  onClick={async () => {
                    setBusyId(t.id);
                    await adminModerateCommunityTheme(actor, t, !t.isPublic);
                    setNotice(`${t.isPublic ? 'Hidden' : 'Published'} "${t.title}".`);
                    load();
                    setBusyId(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#1B1B22] border border-[#26262E] hover:border-[#9B87F5]/60 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {t.isPublic ? <EyeOff className="w-3.5 h-3.5 text-amber-300" /> : <Eye className="w-3.5 h-3.5 text-emerald-400" />}
                  {t.isPublic ? 'Hide' : 'Publish'}
                </button>
                <button
                  type="button"
                  disabled={busyId === t.id}
                  onClick={async () => {
                    setBusyId(t.id);
                    await adminDeleteCommunityTheme(actor, t);
                    setNotice(`Removed "${t.title}" from marketplace.`);
                    load();
                    setBusyId(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminBadgesPage() {
  const actor = useActor();
  const [profiles, setProfiles] = useState<PublicProfile[]>([]);
  const [selectedUid, setSelectedUid] = useState('');

  const load = () => adminListAllProfiles().then(setProfiles).catch(() => undefined);
  useEffect(() => {
    load();
  }, []);

  const target = profiles.find((p) => p.uid === selectedUid) || profiles[0];

  const toggleBadge = async (badgeId: BadgeId) => {
    if (!target) return;
    const current = new Set<BadgeId>(target.earnedBadges || []);
    if (current.has(badgeId)) current.delete(badgeId);
    else current.add(badgeId);
    await adminSetProfileBadges(actor, target.uid, Array.from(current));
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
        <Award className="w-6 h-6 text-[#9B87F5]" />
        Badge Management
      </h1>

      <div className="max-w-sm">
        <label className="block text-xs text-[#91919E] mb-1">Select Target Profile</label>
        <select
          value={target?.uid || ''}
          onChange={(e) => setSelectedUid(e.target.value)}
          className="w-full rounded-xl bg-[#141419] border border-[#26262E] px-3 py-2.5 text-sm"
        >
          {profiles.map((p) => (
            <option key={p.uid} value={p.uid}>@{p.username} (UID #{p.uidNumber})</option>
          ))}
        </select>
      </div>

      {target && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Object.values(BADGE_CATALOG).map((b) => {
            const has = (target.earnedBadges || []).includes(b.id);
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => toggleBadge(b.id)}
                className={`rounded-xl border p-4 text-left flex items-center justify-between cursor-pointer ${
                  has ? 'bg-[#9B87F5]/15 border-[#9B87F5]' : 'bg-[#141419] border-[#26262E]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span style={{ color: b.color }}><BadgeIcon badgeId={b.id} className="w-4 h-4" /></span>
                  <div>
                    <p className="text-sm font-semibold">{b.name}</p>
                    <p className="text-xs text-[#91919E]">{has ? 'Assigned' : 'Not assigned'}</p>
                  </div>
                </div>
                {has && <Check className="w-4 h-4 text-[#9B87F5]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AdminPaymentsPage() {
  const actor = useActor();
  const [codes, setCodes] = useState<RedeemCodeRecord[]>([]);
  const [newCode, setNewCode] = useState('');
  const [maxUses, setMaxUses] = useState(5);

  const load = () => adminListRedeemCodes().then(setCodes).catch(() => undefined);
  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await adminCreateRedeemCode(actor, newCode, maxUses);
    setNewCode('');
    load();
  };

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold tracking-tight">Redeem Codes & Entitlements</h1>

      <form onSubmit={handleCreate} className="rounded-2xl bg-[#141419] border border-[#26262E] p-6 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs text-[#91919E] mb-1">Code String</label>
          <input
            type="text"
            required
            value={newCode}
            onChange={(e) => setNewCode(e.target.value.toUpperCase())}
            placeholder="VOID-LAUNCH-2026"
            className="rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2 text-sm font-mono-data"
          />
        </div>
        <div>
          <label className="block text-xs text-[#91919E] mb-1">Max Uses</label>
          <input
            type="number"
            min={1}
            max={10000}
            value={maxUses}
            onChange={(e) => setMaxUses(Number(e.target.value))}
            className="rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2 text-sm w-28"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Create Redeem Code
        </button>
      </form>

      <div className="space-y-3">
        {codes.map((c) => (
          <div key={c.code} className="rounded-xl bg-[#141419] border border-[#26262E] px-5 py-4 flex items-center justify-between">
            <div>
              <p className="font-mono-data font-semibold text-sm">{c.code}</p>
              <p className="text-xs text-[#91919E] tabular-nums">
                Used {c.usedCount} / {c.maxUses} times
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await adminToggleRedeemCode(actor, c.code, !c.active);
                load();
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                c.active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-[#1B1B22] text-[#91919E]'
              }`}
            >
              {c.active ? 'Active' : 'Disabled'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  useEffect(() => {
    adminListAuditLogs().then(setLogs).catch(() => undefined);
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
        <FileText className="w-6 h-6 text-[#9B87F5]" />
        Immutable Audit Logs
      </h1>
      <div className="space-y-2.5">
        {logs.length === 0 ? (
          <div className="rounded-2xl bg-[#141419] border border-[#26262E] p-10 text-center text-sm text-[#91919E]">
            No administrative actions logged yet.
          </div>
        ) : (
          logs.map((l) => (
            <div key={l.id} className="rounded-xl bg-[#141419] border border-[#26262E] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-xs font-mono-data text-[#9B87F5]">{l.action}</p>
                <p className="text-xs text-[#91919E] mt-0.5">{l.details}</p>
              </div>
              <div className="text-xs text-[#91919E] text-right">
                <p>{l.actorEmail}</p>
                <p className="font-mono-data">{l.targetType}:{l.targetId}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function AdminSettingsPage() {
  const actor = useActor();
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getPlatformSettings().then(setSettings).catch(() => undefined);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await adminUpdatePlatformSettings(actor, settings);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold tracking-tight">Platform Settings & Feature Flags</h1>
      <form onSubmit={handleSave} className="rounded-2xl bg-[#141419] border border-[#26262E] p-6 space-y-4">
        <div>
          <label className="block text-xs text-[#91919E] mb-1">Global Announcement Banner</label>
          <input
            type="text"
            maxLength={300}
            value={settings.announcement || ''}
            onChange={(e) => setSettings({ ...settings, announcement: e.target.value })}
            placeholder="Optional platform-wide announcement"
            className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-[#91919E] mb-1">Premium Price (EUR)</label>
            <input
              type="number"
              step="0.01"
              value={settings.premiumPriceEur}
              onChange={(e) => setSettings({ ...settings, premiumPriceEur: Number(e.target.value) })}
              className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-[#91919E] mb-1">Free Storage (MB)</label>
            <input
              type="number"
              value={settings.freeStorageLimitMb}
              onChange={(e) => setSettings({ ...settings, freeStorageLimitMb: Number(e.target.value) })}
              className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-[#91919E] mb-1">Premium Storage (MB)</label>
            <input
              type="number"
              value={settings.premiumStorageLimitMb}
              onChange={(e) => setSettings({ ...settings, premiumStorageLimitMb: Number(e.target.value) })}
              className="w-full rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 text-sm"
            />
          </div>
        </div>
        <label className="flex items-center justify-between text-sm cursor-pointer">
          <span>New User Registration Open</span>
          <input type="checkbox" checked={settings.registrationOpen} onChange={(e) => setSettings({ ...settings, registrationOpen: e.target.checked })} className="accent-[#9B87F5]" />
        </label>
        <label className="flex items-center justify-between text-sm cursor-pointer">
          <span>Community Leaderboard Enabled</span>
          <input type="checkbox" checked={settings.leaderboardEnabled} onChange={(e) => setSettings({ ...settings, leaderboardEnabled: e.target.checked })} className="accent-[#9B87F5]" />
        </label>
        <label className="flex items-center justify-between text-sm cursor-pointer">
          <span>File Hosting Enabled</span>
          <input type="checkbox" checked={settings.fileHostingEnabled} onChange={(e) => setSettings({ ...settings, fileHostingEnabled: e.target.checked })} className="accent-[#9B87F5]" />
        </label>
        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold cursor-pointer"
        >
          {saved ? 'Settings Saved' : 'Save System Settings'}
        </button>
      </form>
    </div>
  );
}
