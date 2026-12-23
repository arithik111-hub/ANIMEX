import React, { useEffect, useState } from 'react';
import { Megaphone, X } from 'lucide-react';
import { BrowseView } from './components/BrowseView';
import { DiscoverView } from './components/DiscoverView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GenresView } from './components/GenresView';
import { SearchModal } from './components/SearchModal';
import { SeriesDetailView } from './components/SeriesDetailView';
import { SimulcastsView } from './components/SimulcastsView';
import { StudioView } from './components/StudioView';
import { NavTab, TopNav } from './components/TopNav';
import { WatchWorkspace } from './components/WatchWorkspace';
import { WatchlistView } from './components/WatchlistView';
import { ProfileModal } from './components/ProfileModal';
import { SettingsView } from './components/SettingsView';
import { AppStateProvider, useAppState } from './context/AppStateContext';
import { CatalogProvider } from './context/CatalogContext';
import { AnimeSeries, Episode } from './types/anime';

type ActiveRoute =
  | { kind: 'tab'; tab: NavTab }
  | { kind: 'series'; anime: AnimeSeries; previousTab: NavTab }
  | {
      kind: 'watch';
      anime: AnimeSeries;
      episode: Episode;
      startSec: number;
      previousTab: NavTab;
    };

function AppShell() {
  const { authError, studioBanner } = useAppState();
  const [route, setRoute] = useState<ActiveRoute>({ kind: 'tab', tab: 'discover' });
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dismissedBannerAt, setDismissedBannerAt] = useState<number | null>(null);

  useEffect(() => {
    if (authError) {
      setProfileOpen(true);
    }
  }, [authError]);

  const activeTab: NavTab =
    route.kind === 'tab' ? route.tab : route.previousTab;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigateTab = (tab: NavTab) => {
    setRoute({ kind: 'tab', tab });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSeries = (anime: AnimeSeries) => {
    setRoute({ kind: 'series', anime, previousTab: activeTab });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const playEpisode = (anime: AnimeSeries, episode: Episode, startSec = 0) => {
    setRoute({
      kind: 'watch',
      anime,
      episode,
      startSec,
      previousTab: activeTab,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#0B0C10] text-[#F3F4F6] flex flex-col">
      <TopNav
        activeTab={activeTab}
        onNavigate={navigateTab}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
      />

      {studioBanner?.active && dismissedBannerAt !== studioBanner.updatedAtMs && (
        <div className="bg-[#F47521]/12 border-b border-[#F47521]/30 px-4 sm:px-8 py-2.5">
          <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0 text-xs sm:text-sm">
              <Megaphone className="w-4 h-4 text-[#F47521] shrink-0" />
              <span className="font-semibold text-white shrink-0">
                {studioBanner.title}
              </span>
              {studioBanner.message && (
                <span className="text-zinc-300 truncate">{studioBanner.message}</span>
              )}
            </div>
            <button
              type="button"
              aria-label="Dismiss announcement"
              onClick={() => setDismissedBannerAt(studioBanner.updatedAtMs)}
              className="p-1 rounded text-zinc-400 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {route.kind === 'watch' && (
          <WatchWorkspace
            anime={route.anime}
            episode={route.episode}
            initialTimeSec={route.startSec}
            onBackToSeries={() =>
              setRoute({
                kind: 'series',
                anime: route.anime,
                previousTab: route.previousTab,
              })
            }
            onSelectEpisode={(ep) => playEpisode(route.anime, ep, 0)}
            onSwitchSeries={(nextAnime, nextEp) =>
              playEpisode(nextAnime, nextEp || nextAnime.episodes[0], 0)
            }
          />
        )}

        {route.kind === 'series' && (
          <SeriesDetailView
            anime={route.anime}
            onBack={() => navigateTab(route.previousTab)}
            onOpenSeries={openSeries}
            onPlayEpisode={playEpisode}
          />
        )}

        {route.kind === 'tab' && route.tab === 'discover' && (
          <DiscoverView
            onOpenSeries={openSeries}
            onPlayEpisode={playEpisode}
            onNavigateBrowse={() => navigateTab('browse')}
            onNavigateSimulcasts={() => navigateTab('simulcasts')}
          />
        )}

        {route.kind === 'tab' && route.tab === 'browse' && (
          <BrowseView onOpenSeries={openSeries} onPlayEpisode={playEpisode} />
        )}

        {route.kind === 'tab' && route.tab === 'genres' && (
          <GenresView onOpenSeries={openSeries} onPlayEpisode={playEpisode} />
        )}

        {route.kind === 'tab' && route.tab === 'simulcasts' && (
          <SimulcastsView onOpenSeries={openSeries} onPlayEpisode={playEpisode} />
        )}

        {route.kind === 'tab' && route.tab === 'watchlist' && (
          <WatchlistView
            onOpenSeries={openSeries}
            onPlayEpisode={playEpisode}
            onNavigateBrowse={() => navigateTab('browse')}
          />
        )}

        {route.kind === 'tab' && route.tab === 'settings' && <SettingsView />}

        {route.kind === 'tab' && route.tab === 'studio' && (
          <StudioView onBackToDiscover={() => navigateTab('discover')} />
        )}
      </main>

      <footer className="border-t border-white/[0.08] bg-[#0B0C10] py-8 px-4 sm:px-8">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex items-center gap-4">
            <span className="font-display font-bold text-sm text-zinc-200">Animex</span>
            <span>Curated Anime, Simulcasts & Theatrical Features</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => navigateTab('browse')}
              className="hover:text-zinc-200 cursor-pointer"
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => navigateTab('genres')}
              className="hover:text-zinc-200 cursor-pointer"
            >
              Genres
            </button>
            <button
              type="button"
              onClick={() => navigateTab('simulcasts')}
              className="hover:text-zinc-200 cursor-pointer"
            >
              Simulcast Calendar
            </button>
            <button
              type="button"
              onClick={() => navigateTab('watchlist')}
              className="hover:text-zinc-200 cursor-pointer"
            >
              Watchlist
            </button>
            <button
              type="button"
              onClick={() => navigateTab('settings')}
              className="hover:text-zinc-200 cursor-pointer"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="hover:text-zinc-200 cursor-pointer"
            >
              Profile
            </button>
            <button
              type="button"
              onClick={() => navigateTab('studio')}
              className="hover:text-zinc-200 cursor-pointer"
            >
              Admin Studio
            </button>
          </div>
        </div>
      </footer>

      <SearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectSeries={openSeries}
        onPlayEpisode={playEpisode}
      />

      <ProfileModal
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
        onOpenStudio={() => navigateTab('studio')}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppStateProvider>
        <CatalogProvider>
          <AppShell />
        </CatalogProvider>
      </AppStateProvider>
    </ErrorBoundary>
  );
}
