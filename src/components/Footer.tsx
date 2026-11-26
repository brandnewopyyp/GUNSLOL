import { Link } from 'react-router-dom';
import { VoidLogo } from './VoidLogo';

export function Footer() {
  return (
    <footer className="border-t border-[#26262E] bg-[#08080B]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-[#26262E]">
          <div>
            <Link to="/" className="inline-block mb-3">
              <VoidLogo size={22} />
            </Link>
            <p className="text-sm text-[#91919E] leading-relaxed max-w-xs">
              Your identity. Your rules. Customizable bio pages, real-time analytics, and secure media hosting.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#F5F5F7] mb-3">Platform</h3>
            <ul className="space-y-2.5 text-sm text-[#91919E]">
              <li><Link to="/features" className="hover:text-[#F5F5F7] transition-colors">Features</Link></li>
              <li><Link to="/pricing" className="hover:text-[#F5F5F7] transition-colors">Pricing</Link></li>
              <li><Link to="/leaderboard" className="hover:text-[#F5F5F7] transition-colors">Leaderboard</Link></li>
              <li><Link to="/help" className="hover:text-[#F5F5F7] transition-colors">Help Center</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#F5F5F7] mb-3">Trust & Legal</h3>
            <ul className="space-y-2.5 text-sm text-[#91919E]">
              <li><Link to="/terms" className="hover:text-[#F5F5F7] transition-colors">Terms of Service</Link></li>
              <li><Link to="/privacy" className="hover:text-[#F5F5F7] transition-colors">Privacy Policy</Link></li>
              <li><Link to="/community-guidelines" className="hover:text-[#F5F5F7] transition-colors">Community Guidelines</Link></li>
              <li><Link to="/copyright" className="hover:text-[#F5F5F7] transition-colors">Copyright & DMCA</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#F5F5F7] mb-3">Safety & Access</h3>
            <ul className="space-y-2.5 text-sm text-[#91919E]">
              <li><Link to="/report" className="hover:text-[#F5F5F7] transition-colors">Report Content or Appeal</Link></li>
              <li><Link to="/login" className="hover:text-[#F5F5F7] transition-colors">Account Sign In</Link></li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#91919E]">
          <p>© {new Date().getFullYear()} VOID.LOL. All rights reserved.</p>
          <p>Protected media hosting · Privacy-preserving analytics</p>
        </div>
      </div>
    </footer>
  );
}
