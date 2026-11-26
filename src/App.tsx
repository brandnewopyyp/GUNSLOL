import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './pages/LandingPage';

const LoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage })));
const FeaturesPage = lazy(() => import('./pages/PublicPages').then((m) => ({ default: m.FeaturesPage })));
const PricingPage = lazy(() => import('./pages/PublicPages').then((m) => ({ default: m.PricingPage })));
const LeaderboardPage = lazy(() => import('./pages/PublicPages').then((m) => ({ default: m.LeaderboardPage })));
const HelpPage = lazy(() => import('./pages/PublicPages').then((m) => ({ default: m.HelpPage })));
const LegalPage = lazy(() => import('./pages/PublicPages').then((m) => ({ default: m.LegalPage })));
const ReportPage = lazy(() => import('./pages/PublicPages').then((m) => ({ default: m.ReportPage })));
const NotFoundPage = lazy(() => import('./pages/PublicPages').then((m) => ({ default: m.NotFoundPage })));
const PublicProfilePage = lazy(() => import('./pages/PublicProfilePage').then((m) => ({ default: m.PublicProfilePage })));

const DashboardShell = lazy(() => import('./pages/dashboard/DashboardShell').then((m) => ({ default: m.DashboardShell })));
const DashboardOverview = lazy(() => import('./pages/dashboard/DashboardOverview').then((m) => ({ default: m.DashboardOverview })));
const CustomizeStudio = lazy(() => import('./pages/dashboard/CustomizeStudio').then((m) => ({ default: m.CustomizeStudio })));
const LinksManagerPage = lazy(() => import('./pages/dashboard/LinksAndLayoutPages').then((m) => ({ default: m.LinksManagerPage })));
const LayoutSettingsPage = lazy(() => import('./pages/dashboard/LinksAndLayoutPages').then((m) => ({ default: m.LayoutSettingsPage })));
const AssetsPage = lazy(() => import('./pages/dashboard/LinksAndLayoutPages').then((m) => ({ default: m.AssetsPage })));
const TemplatesPage = lazy(() => import('./pages/dashboard/TemplatesPage').then((m) => ({ default: m.TemplatesPage })));
const AnalyticsDashboardPage = lazy(() => import('./pages/dashboard/AnalyticsAndBadgesPages').then((m) => ({ default: m.AnalyticsDashboardPage })));
const BadgesDashboardPage = lazy(() => import('./pages/dashboard/AnalyticsAndBadgesPages').then((m) => ({ default: m.BadgesDashboardPage })));
const FileHostingPage = lazy(() => import('./pages/dashboard/FileHostingPage').then((m) => ({ default: m.FileHostingPage })));
const PremiumDashboardPage = lazy(() => import('./pages/dashboard/PremiumAndAccountPages').then((m) => ({ default: m.PremiumDashboardPage })));
const AccountSettingsPage = lazy(() => import('./pages/dashboard/PremiumAndAccountPages').then((m) => ({ default: m.AccountSettingsPage })));
const SecurityDashboardPage = lazy(() => import('./pages/dashboard/PremiumAndAccountPages').then((m) => ({ default: m.SecurityDashboardPage })));

const AdminShell = lazy(() => import('./pages/admin/AdminShell').then((m) => ({ default: m.AdminShell })));
const AdminOverviewPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminOverviewPage })));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminUsersPage })));
const AdminReportsPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminReportsPage })));
const AdminFilesPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminFilesPage })));
const AdminThemesPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminThemesPage })));
const AdminBadgesPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminBadgesPage })));
const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminPaymentsPage })));
const AdminAuditLogsPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminAuditLogsPage })));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminSettingsPage })));

const TERMS_SECTIONS = [
  { heading: '1. Account Eligibility & Handles', body: 'Usernames on VOID.LOL are claimed on a first-come, verified-identity basis. Impersonation of staff, official services, or third parties is prohibited and subject to suspension.' },
  { heading: '2. Acceptable Media & External Links', body: 'You retain responsibility for all content uploaded or linked from your profile. Phishing, malware distribution, executable scripts, and abusive embeds are strictly disallowed.' },
  { heading: '3. Premium Entitlements', body: 'Premium memberships and redeem codes unlock platform customization capabilities as specified at checkout or issuance and are governed by applicable consumer refund policies.' },
];

const PRIVACY_SECTIONS = [
  { heading: '1. PII Isolation', body: 'Account email addresses and private role metadata are isolated from public profiles and accessible only to you and authorized administrators.' },
  { heading: '2. Privacy-Preserving Analytics', body: 'Profile views and link click metrics store aggregated daily counts, coarse device categories, and referrer categories without exposing visitor IP addresses or personal identities.' },
  { heading: '3. Data Portability & Erasure', body: 'You can export your complete profile and account record as JSON or delete your profile data at any time from Account Settings.' },
];

const GUIDELINES_SECTIONS = [
  { heading: 'Respect Identity & Safety', body: 'Do not use VOID.LOL to harass, dox, impersonate, or distribute deceptive links. Maintain age-appropriate and lawful content across public profiles and hosted files.' },
  { heading: 'Moderation & Appeals', body: 'Reported profiles or media are reviewed by moderators. Suspended accounts may submit an appeal through the Safety Reporting portal.' },
];

const COPYRIGHT_SECTIONS = [
  { heading: 'DMCA & Takedown Notices', body: 'If you believe hosted media or a profile infringes your copyright, submit a Copyright / DMCA notice via /report with the target identifier and ownership verification details.' },
];

function RouteLoader() {
  return (
    <div className="min-h-screen bg-[#08080B] flex items-center justify-center">
      <div className="w-9 h-9 rounded-full border-2 border-[#9B87F5] border-t-transparent animate-spin" />
    </div>
  );
}

export default function App() {
  const [resolvedDomainUser, setResolvedDomainUser] = useState<string | null>(null);

  useEffect(() => {
    const host = window.location.hostname.toLowerCase();
    if (!host || host === 'localhost' || host === '127.0.0.1' || host.endsWith('.run.app') || host.endsWith('void.lol')) {
      return;
    }
    fetch(`/api/domains/resolve?host=${encodeURIComponent(host)}`)
      .then((r) => r.json())
      .then((data: { customDomain?: boolean; username?: string }) => {
        if (data.customDomain && data.username) {
          setResolvedDomainUser(data.username);
        }
      })
      .catch(() => undefined);
  }, []);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteLoader />}>
            <Routes>
              {/* Public Marketing & Legal Routes (or Custom Domain Root) */}
              <Route
                path="/"
                element={resolvedDomainUser ? <PublicProfilePage domainUsername={resolvedDomainUser} /> : <LandingPage />}
              />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ForgotPasswordPage />} />
              <Route path="/features" element={<FeaturesPage />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/help" element={<HelpPage />} />
              <Route path="/terms" element={<LegalPage title="Terms of Service" sections={TERMS_SECTIONS} />} />
              <Route path="/privacy" element={<LegalPage title="Privacy Policy" sections={PRIVACY_SECTIONS} />} />
              <Route path="/community-guidelines" element={<LegalPage title="Community Guidelines" sections={GUIDELINES_SECTIONS} />} />
              <Route path="/copyright" element={<LegalPage title="Copyright & DMCA" sections={COPYRIGHT_SECTIONS} />} />
              <Route path="/report" element={<ReportPage />} />

              {/* User Dashboard Routes */}
              <Route path="/dashboard" element={<DashboardShell />}>
                <Route index element={<DashboardOverview />} />
                <Route path="customize" element={<CustomizeStudio />} />
                <Route path="links" element={<LinksManagerPage />} />
                <Route path="layout" element={<LayoutSettingsPage />} />
                <Route path="assets" element={<AssetsPage />} />
                <Route path="templates" element={<TemplatesPage />} />
                <Route path="analytics" element={<AnalyticsDashboardPage />} />
                <Route path="badges" element={<BadgesDashboardPage />} />
                <Route path="files" element={<FileHostingPage />} />
                <Route path="premium" element={<PremiumDashboardPage />} />
                <Route path="settings" element={<AccountSettingsPage />} />
                <Route path="security" element={<SecurityDashboardPage />} />
              </Route>

              {/* Protected Admin Console Routes */}
              <Route path="/admin" element={<AdminShell />}>
                <Route index element={<AdminOverviewPage />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="reports" element={<AdminReportsPage />} />
                <Route path="files" element={<AdminFilesPage />} />
                <Route path="themes" element={<AdminThemesPage />} />
                <Route path="badges" element={<AdminBadgesPage />} />
                <Route path="payments" element={<AdminPaymentsPage />} />
                <Route path="audit" element={<AdminAuditLogsPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
              </Route>

              {/* Public Profile Dynamic Route */}
              <Route path="/:username" element={<PublicProfilePage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
