import React from 'react';
import { LogIn, Menu, Search, X } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { getCharacterAvatar } from '../data/characterAvatars';

export type NavTab =
  | 'discover'
  | 'browse'
  | 'genres'
  | 'simulcasts'
  | 'watchlist'
  | 'settings'
  | 'studio';

interface TopNavProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  onOpenSearch: () => void;
  onOpenProfile: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'discover', label: 'Discover' },
  { id: 'browse', label: 'Browse' },
  { id: 'genres', label: 'Genres' },
  { id: 'simulcasts', label: 'Simulcasts' },
  { id: 'watchlist', label: 'Watchlist' },
  { id: 'settings', label: 'Settings' },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onNavigate,
  onOpenSearch,
  onOpenProfile,
}) => {
  const { user, signingIn, signInWithGoogle, preferences, isAdmin } = useAppState();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const activeAvatar = getCharacterAvatar(preferences.avatarKey);

  const visibleNavItems = React.useMemo(
    () => (isAdmin ? [...NAV_ITEMS, { id: 'studio' as NavTab, label: 'Studio' }] : NAV_ITEMS),
    [isAdmin]
  );

  const handleNavClick = (tab: NavTab) => {
    onNavigate(tab);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0B0C10]/95 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('discover')}
          className="text-xl font-display font-extrabold tracking-tight text-white hover:text-[#F47521] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F47521] rounded"
        >
          Animex
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {visibleNavItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F47521] ${
                  isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[#F47521]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Search + Google Login / Profile */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1C1F28] hover:bg-[#252936] border border-white/10 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F47521]"
          >
            <Search className="w-4 h-4 text-[#F47521]" />
            <span className="hidden sm:inline">Search</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={onOpenProfile}
              className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-lg bg-[#14161D] hover:bg-[#1C1F28] border border-white/15 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F47521]"
            >
              <img
                src={activeAvatar.src}
                alt={`${activeAvatar.name} profile picture`}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover border border-[#F47521]/70 shrink-0"
              />
              <span className="hidden sm:inline max-w-[120px] truncate">
                {user.displayName?.split(' ')[0] || preferences.displayName}
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={signingIn}
                onClick={signInWithGoogle}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F47521] hover:bg-[#FF8A3D] disabled:opacity-60 text-black text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F47521]"
              >
                <LogIn className="w-4 h-4" />
                <span>{signingIn ? 'Signing in...' : 'Sign in'}</span>
              </button>
              <button
                type="button"
                aria-label="Open profile and character avatars"
                onClick={onOpenProfile}
                className="p-1 rounded-lg bg-[#14161D] hover:bg-[#1C1F28] border border-white/15 transition-colors cursor-pointer shrink-0"
              >
                <img
                  src={activeAvatar.src}
                  alt={`${activeAvatar.name} profile picture`}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-white/20"
                />
              </button>
            </div>
          )}

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-zinc-300 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/[0.08] bg-[#14161D] px-4 py-3 space-y-1">
          {visibleNavItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#F47521]/15 text-[#F47521]'
                    : 'text-zinc-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenProfile();
            }}
            className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-zinc-300 hover:bg-white/5 hover:text-white"
          >
            {user ? 'Profile & Settings' : 'Guest Preferences'}
          </button>
        </div>
      )}
    </header>
  );
};
