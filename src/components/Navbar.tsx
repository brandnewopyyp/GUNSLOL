import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { VoidLogo } from './VoidLogo';
import { useAuth } from '../context/AuthContext';

const NAV_LINKS = [
  { to: '/features', label: 'Features' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/help', label: 'Help Center' },
];

export function Navbar() {
  const { firebaseUser, profile } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#26262E]/80 bg-[#08080B]/85 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9B87F5] rounded-lg whitespace-nowrap shrink-0"
        >
          <VoidLogo size={26} />
        </Link>

        {/* Zone 2: 4 single-line Navigation Links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-sm font-medium text-[#91919E]">
          {NAV_LINKS.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-[#F5F5F7] ${
                  active ? 'text-[#F5F5F7]' : ''
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-0.5 h-0.5 bg-[#9B87F5] rounded-full" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            to={firebaseUser ? (profile ? '/dashboard' : '/register') : '/login'}
            className="hidden md:inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#9B87F5] text-[#08080B] text-sm font-semibold hover:bg-[#AA99F8] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9B87F5]"
          >
            {firebaseUser ? (profile ? 'Dashboard' : 'Finish Setup') : 'Sign In'}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#26262E] bg-[#141419] text-[#F5F5F7] hover:bg-[#1B1B22] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="md:hidden border-t border-[#26262E] bg-[#101014] overflow-hidden"
          >
            <div className="px-4 py-4 flex flex-col gap-2">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="px-3 py-2.5 rounded-lg text-sm font-medium text-[#F5F5F7] hover:bg-[#1B1B22] transition-colors"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                to={firebaseUser ? (profile ? '/dashboard' : '/register') : '/login'}
                onClick={() => setMobileOpen(false)}
                className="mt-2 px-4 py-2.5 rounded-lg bg-[#9B87F5] text-[#08080B] text-sm font-semibold text-center"
              >
                {firebaseUser ? (profile ? 'Open Dashboard' : 'Finish Setup') : 'Sign In'}
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
