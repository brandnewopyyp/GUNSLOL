import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  FileText,
  Flag,
  FolderOpen,
  LayoutGrid,
  Settings,
  ShieldAlert,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { VoidLogo } from '../../components/VoidLogo';

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutGrid, exact: true },
  { to: '/admin/users', label: 'Users & Roles', icon: Users },
  { to: '/admin/reports', label: 'Reports Queue', icon: Flag },
  { to: '/admin/files', label: 'File Moderation', icon: FolderOpen },
  { to: '/admin/themes', label: 'Theme Moderation', icon: Sparkles },
  { to: '/admin/badges', label: 'Badges', icon: Award },
  { to: '/admin/payments', label: 'Redeem & Pricing', icon: Ticket },
  { to: '/admin/audit', label: 'Audit Logs', icon: FileText },
  { to: '/admin/settings', label: 'System Settings', icon: Settings },
];

export function AdminShell() {
  const { firebaseUser, isAdmin, authReady, profileLoading } = useAuth();
  const location = useLocation();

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

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-[#141419] border border-[#26262E] p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold">Unauthorized</h1>
          <p className="mt-2 text-sm text-[#91919E]">
            Administrative privileges are enforced server-side. This account does not hold an authorized admin role.
          </p>
          <Link
            to="/dashboard"
            className="mt-6 inline-flex px-5 py-2.5 rounded-xl bg-[#9B87F5] text-[#08080B] text-sm font-semibold"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex flex-col lg:flex-row">
      <aside className="w-full lg:w-64 shrink-0 bg-[#101014] border-b lg:border-b-0 lg:border-r border-[#26262E] p-4 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between px-2 pb-4 border-b border-[#26262E]">
            <VoidLogo size={22} />
            <span className="text-[11px] font-mono-data text-amber-300">ADMIN</span>
          </div>

          <nav className="mt-4 flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? location.pathname === item.to
                : location.pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#9B87F5]/15 text-[#F5F5F7] border border-[#9B87F5]/35'
                      : 'text-[#91919E] hover:text-[#F5F5F7] hover:bg-[#1B1B22]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-[#9B87F5]' : ''}`} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <Link
          to="/dashboard"
          className="hidden lg:inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#91919E] hover:text-[#F5F5F7] hover:bg-[#1B1B22] mt-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to User Dashboard
        </Link>
      </aside>

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
        <Outlet />
      </main>
    </div>
  );
}
