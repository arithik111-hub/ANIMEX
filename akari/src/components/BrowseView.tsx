import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Hash, Loader2, RefreshCw, Search, Tv, X } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { useCatalog } from '../context/CatalogContext';
import { fetchAnikotoRecent, fetchAnikotoSeriesById } from '../lib/anilist';
import { AnikotoPagination, AnimeSeries, Episode } from '../types/anime';
import { AnimeCard } from './AnimeCard';

interface BrowseViewProps {
  onOpenSeries: (anime: AnimeSeries) => void;
  onPlayEpisode: (anime: AnimeSeries, episode: Episode) => void;
}

export const BrowseView: React.FC<BrowseViewProps> = ({
  onOpenSeries,
  onPlayEpisode,
}) => {
  const { watchlist, toggleWatchlist, preferences } = useAppState();
  const {
    catalog,
    anitoonAnime,
    searchLive,
    mergeIntoCatalog,
    isLiveAniList,
    loadingCatalog,
    loadingMore,
    hasMorePages,
    loadMorePages,
    refreshCatalog,
    catalogError,
  } = useCatalog();

  const [browseSource, setBrowseSource] = useState<'merged' | 'anitoon' | 'anikoto'>('merged');
  const [searchText, setSearchText] = useState('');
  const [liveResults, setLiveResults] = useState<AnimeSeries[] | null>(null);
  const [searchingLive, setSearchingLive] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Anikoto paginated recent catalog state
  const [akPage, setAkPage] = useState(1);
  const [akItems, setAkItems] = useState<AnimeSeries[]>([]);
  const [akPagination, setAkPagination] = useState<AnikotoPagination | null>(null);
  const [akLoading, setAkLoading] = useState(false);
  const [akError, setAkError] = useState<string | null>(null);

  // Direct Anikoto Series ID lookup (e.g. 9591)
  const [akIdInput, setAkIdInput] = useState('');
  const [akIdLoading, setAkIdLoading] = useState(false);
  const [akIdError, setAkIdError] = useState<string | null>(null);

  // Query merged live anime APIs whenever search text is entered in merged mode
  useEffect(() => {
    if (browseSource !== 'merged') return;
    const q = searchText.trim();
    if (!q) {
      setLiveResults(null);
      setSearchingLive(false);
      setSearchError(null);
      return;
    }

    let cancelled = false;
    setSearchingLive(true);
    setSearchError(null);
    const timer = window.setTimeout(() => {
      searchLive(q, [])
        .then((results) => {
          if (!cancelled) {
            setLiveResults(results);
            setSearchError(null);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setLiveResults(null);
            setSearchError('Could not fetch live results; showing cached catalog.');
          }
        })
        .finally(() => {
          if (!cancelled) setSearchingLive(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchText, searchLive, browseSource]);

  // Load paginated Anikoto recent catalog when viewing Anikoto tab
  useEffect(() => {
    if (browseSource !== 'anikoto') return;
    let cancelled = false;
    setAkLoading(true);
    setAkError(null);
    fetchAnikotoRecent(akPage, 20)
      .then((res) => {
        if (cancelled) return;
        setAkItems(res.items);
        setAkPagination(res.pagination);
        if (res.items.length > 0) {
          mergeIntoCatalog(res.items);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAkError('Unable to load Anikoto page right now. Please try again.');
        }
      })
      .finally(() => {
        if (!cancelled) setAkLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [browseSource, akPage, mergeIntoCatalog]);

  const handleOpenAnikotoId = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = akIdInput.trim();
    if (!cleaned) return;
    setAkIdLoading(true);
    setAkIdError(null);
    try {
      const result = await fetchAnikotoSeriesById(cleaned);
      if (result.error || !result.anime) {
        setAkIdError(result.error || 'Series not found.');
        return;
      }
      mergeIntoCatalog([result.anime]);
      setAkIdInput('');
      onOpenSeries(result.anime);
    } finally {
      setAkIdLoading(false);
    }
  };

  const filteredShows = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (browseSource === 'anitoon') {
      return anitoonAnime.filter((anime) => {
        if (!preferences.matureContent && anime.maturityRating === 'TV-MA') return false;
        if (!q) return true;
        return (
          anime.title.toLowerCase().includes(q) ||
          anime.japaneseTitle.toLowerCase().includes(q) ||
          anime.studio.toLowerCase().includes(q) ||
          anime.tagline.toLowerCase().includes(q) ||
          anime.genres.some((g) => g.toLowerCase().includes(q))
        );
      });
    }

    if (browseSource === 'anikoto') {
      return akItems.filter((anime) => {
        if (!preferences.matureContent && anime.maturityRating === 'TV-MA') return false;
        if (!q) return true;
        return (
          anime.title.toLowerCase().includes(q) ||
          anime.japaneseTitle.toLowerCase().includes(q) ||
          anime.genres.some((g) => g.toLowerCase().includes(q))
        );
      });
    }

    const localMatches = catalog.filter((anime) => {
      if (!preferences.matureContent && anime.maturityRating === 'TV-MA') return false;
      if (
        q &&
        !anime.title.toLowerCase().includes(q) &&
        !anime.japaneseTitle.toLowerCase().includes(q) &&
        !anime.studio.toLowerCase().includes(q) &&
        !anime.genres.some((g) => g.toLowerCase().includes(q)) &&
        !anime.synopsis.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (!liveResults) return localMatches;

    const seen = new Set<string>();
    const combined: AnimeSeries[] = [];
    for (const item of [...liveResults, ...localMatches]) {
      if (!preferences.matureContent && item.maturityRating === 'TV-MA') continue;
      if (!seen.has(item.id)) {
        seen.add(item.id);
        combined.push(item);
      }
    }
    return combined;
  }, [browseSource, anitoonAnime, akItems, catalog, liveResults, searchText, preferences.matureContent]);

  const hasSearch = searchText.trim().length > 0;

  const resetSearch = () => {
    setSearchText('');
    setLiveResults(null);
    setSearchError(null);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-white">
            Browse Anime Catalog
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {browseSource === 'anikoto'
              ? 'Anikoto recent anime directory with MegaPlay episode embeds'
              : browseSource === 'anitoon'
              ? 'Curated AniToon seasonal & multi-audio anime catalog with MegaPlay playback'
              : isLiveAniList
              ? 'Merged live catalog from AniList, AniToon, Kitsu, Shikimori, Studio Ghibli, TVMaze, and Anikoto'
              : 'Search anime titles across the catalog'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {(loadingCatalog || searchingLive || akLoading) && (
            <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F47521]" />
              <span>
                {akLoading
                  ? 'Loading Anikoto page...'
                  : searchingLive
                  ? 'Searching catalogs...'
                  : 'Importing catalog...'}
              </span>
            </span>
          )}
          {!loadingCatalog && catalogError && browseSource === 'merged' && (
            <button
              type="button"
              onClick={() => void refreshCatalog()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 hover:text-amber-300 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Live Import</span>
            </button>
          )}
          {hasSearch && (
            <button
              type="button"
              onClick={resetSearch}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F47521] hover:text-[#FF8A3D] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear search</span>
            </button>
          )}
          <span className="text-xs font-mono text-zinc-400 tabular-nums">
            {browseSource === 'anikoto' && akPagination
              ? `${akPagination.total.toLocaleString()} total · Page ${akPagination.page}/${akPagination.totalPages}`
              : `${filteredShows.length} titles available`}
          </span>
        </div>
      </div>

      {/* Source Tabs + Search + Direct Anikoto ID Lookup */}
      <div className="bg-[#14161D] border border-white/[0.08] rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center p-1 rounded-lg bg-[#0B0C10] border border-white/10 self-start gap-0.5">
            <button
              type="button"
              onClick={() => setBrowseSource('merged')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                browseSource === 'merged'
                  ? 'bg-[#F47521] text-black font-bold'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              All Catalog
            </button>
            <button
              type="button"
              onClick={() => setBrowseSource('anitoon')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                browseSource === 'anitoon'
                  ? 'bg-[#F47521] text-black font-bold'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              AniToon
            </button>
            <button
              type="button"
              onClick={() => setBrowseSource('anikoto')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                browseSource === 'anikoto'
                  ? 'bg-[#F47521] text-black font-bold'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Tv className="w-3.5 h-3.5" />
              <span>Anikoto Recent</span>
            </button>
          </div>

          <form
            onSubmit={(e) => void handleOpenAnikotoId(e)}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="relative">
              <Hash className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                inputMode="numeric"
                value={akIdInput}
                onChange={(e) => {
                  setAkIdInput(e.target.value.replace(/[^\d]/g, '').slice(0, 9));
                  if (akIdError) setAkIdError(null);
                }}
                placeholder="Anikoto Series ID (e.g. 9591)"
                className="w-56 pl-8 pr-3 py-1.5 rounded-lg bg-[#0B0C10] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#F47521]"
              />
            </div>
            <button
              type="submit"
              disabled={akIdLoading || !akIdInput.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#F47521] hover:bg-[#FF8A3D] disabled:opacity-50 text-black text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              {akIdLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Open Series</span>
            </button>
          </form>
        </div>

        {akIdError && <p className="text-xs text-rose-400">{akIdError}</p>}

        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={
              browseSource === 'anikoto'
                ? 'Filter this Anikoto page by title or genre...'
                : browseSource === 'anitoon'
                ? 'Filter AniToon catalog by title, studio, or language...'
                : 'Search any anime title, studio, or keyword...'
            }
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0B0C10] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#F47521]"
          />
        </div>
      </div>

      {browseSource === 'merged' && searchError && (
        <p className="text-xs text-amber-400">{searchError}</p>
      )}
      {browseSource === 'anikoto' && akError && (
        <p className="text-xs text-amber-400">{akError}</p>
      )}

      {/* Results Grid */}
      {akLoading && browseSource === 'anikoto' && akItems.length === 0 ? (
        <div className="bg-[#14161D] border border-white/[0.08] rounded-xl p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#F47521]" />
          <p className="text-sm text-zinc-400">Loading Anikoto catalog...</p>
        </div>
      ) : filteredShows.length === 0 ? (
        <div className="bg-[#14161D] border border-white/[0.08] rounded-xl p-12 text-center space-y-3">
          <p className="text-base font-display font-semibold text-white">
            {hasSearch ? `No anime matched "${searchText}"` : 'No titles found on this page'}
          </p>
          <p className="text-sm text-zinc-400">
            {hasSearch
              ? 'Try another title or clear your search to view more results.'
              : 'Try another page or open a specific Anikoto Series ID above.'}
          </p>
          {hasSearch && (
            <button
              type="button"
              onClick={resetSearch}
              className="mt-2 px-4 py-2 rounded-lg bg-[#F47521] hover:bg-[#FF8A3D] text-black text-xs font-bold cursor-pointer"
            >
              Clear Search
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
            {filteredShows.map((anime) => (
              <AnimeCard
                key={anime.id}
                anime={anime}
                inWatchlist={Boolean(watchlist[anime.id])}
                subtitleNote={
                  browseSource === 'anikoto'
                    ? `MegaPlay · ${anime.audioTracks.includes('dub') ? 'Sub / Dub' : 'Sub'}`
                    : browseSource === 'anitoon'
                    ? anime.tagline || (anime.audioTracks.includes('dub') ? 'Multi-Audio' : 'Subtitled')
                    : undefined
                }
                onOpenSeries={onOpenSeries}
                onQuickPlay={(a) => a.episodes[0] && onPlayEpisode(a, a.episodes[0])}
                onToggleWatchlist={toggleWatchlist}
              />
            ))}
          </div>

          {browseSource === 'anikoto' && akPagination && akPagination.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
              <button
                type="button"
                disabled={akLoading || akPage <= 1}
                onClick={() => setAkPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#14161D] hover:bg-white/[0.06] border border-white/15 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <span className="text-xs font-mono text-zinc-300 tabular-nums px-2">
                Page {akPagination.page} of {akPagination.totalPages}
              </span>
              <button
                type="button"
                disabled={akLoading || akPage >= akPagination.totalPages}
                onClick={() =>
                  setAkPage((p) => Math.min(akPagination.totalPages, p + 1))
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#14161D] hover:bg-white/[0.06] border border-white/15 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {browseSource === 'merged' && !hasSearch && hasMorePages && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void loadMorePages()}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#14161D] hover:bg-white/[0.06] border border-white/15 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
              >
                {loadingMore ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#F47521]" />
                    <span>Loading more anime...</span>
                  </>
                ) : (
                  <span>Load More Anime</span>
                )}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
