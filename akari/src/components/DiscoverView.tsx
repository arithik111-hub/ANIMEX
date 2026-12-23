import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Play,
  Quote,
  RefreshCw,
  X,
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { useCatalog } from '../context/CatalogContext';
import { fetchAnimeQuote } from '../lib/anilist';
import { getPersonalizedRecommendations } from '../lib/recommendations';
import { AnimeQuote, AnimeSeries, Episode } from '../types/anime';
import { AnimeCard } from './AnimeCard';
import { formatClock } from './AnimePlayer';

interface DiscoverViewProps {
  onOpenSeries: (anime: AnimeSeries) => void;
  onPlayEpisode: (anime: AnimeSeries, episode: Episode, startSec?: number) => void;
  onNavigateBrowse: () => void;
  onNavigateSimulcasts: () => void;
}

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  onOpenSeries,
  onPlayEpisode,
  onNavigateBrowse,
  onNavigateSimulcasts,
}) => {
  const {
    watchlist,
    toggleWatchlist,
    progressMap,
    removeEpisodeProgress,
    preferences,
  } = useAppState();
  const {
    catalog,
    trendingAnime,
    simulcastAnime,
    movieAnime,
    ghibliAnime,
    anikotoRecentAnime,
    anitoonAnime,
    loadingCatalog,
    catalogError,
    refreshCatalog,
    isLiveAniList,
    ensureIdsLoaded,
  } = useCatalog();

  const [dailyQuote, setDailyQuote] = useState<AnimeQuote | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);

  const loadFreshQuote = (fresh = false) => {
    setLoadingQuote(true);
    void fetchAnimeQuote(undefined, fresh)
      .then((q) => {
        if (q) setDailyQuote(q);
      })
      .finally(() => setLoadingQuote(false));
  };

  useEffect(() => {
    loadFreshQuote(false);
  }, []);

  useEffect(() => {
    const ids = [
      ...Object.keys(watchlist),
      ...Object.values(progressMap).map((p) => p.animeId),
    ];
    if (ids.length > 0) {
      void ensureIdsLoaded(ids);
    }
  }, [watchlist, progressMap, ensureIdsLoaded]);

  const filterMature = (list: AnimeSeries[]) =>
    preferences.matureContent
      ? list
      : list.filter((a) => a.maturityRating !== 'TV-MA');

  const visibleCatalog = useMemo(
    () => filterMature(catalog),
    [catalog, preferences.matureContent]
  );

  const heroShows = useMemo(() => {
    const pool = filterMature(trendingAnime);
    const withBanner = pool.filter(
      (a) => a.bannerUrl && a.bannerUrl !== a.posterUrl
    );
    const chosen = withBanner.length >= 3 ? withBanner : pool;
    return chosen.slice(0, 5);
  }, [trendingAnime, preferences.matureContent]);

  const [heroIdx, setHeroIdx] = useState(0);
  const activeHero =
    heroShows[heroIdx % Math.max(1, heroShows.length)] || visibleCatalog[0] || null;

  const continueWatchingItems = useMemo(() => {
    return Object.values(progressMap)
      .filter((p) => !p.completed && p.progressSeconds > 0)
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      .map((prog) => {
        const anime = visibleCatalog.find((a) => a.id === prog.animeId);
        const episode = anime?.episodes.find((e) => e.id === prog.episodeId);
        if (!anime || !episode) return null;
        return { anime, episode, progress: prog };
      })
      .filter(Boolean) as {
      anime: AnimeSeries;
      episode: Episode;
      progress: { progressSeconds: number; durationSeconds: number };
    }[];
  }, [progressMap, visibleCatalog]);

  const recommendations = useMemo(
    () =>
      getPersonalizedRecommendations(
        catalog,
        progressMap,
        watchlist,
        preferences.matureContent,
        5
      ),
    [catalog, progressMap, watchlist, preferences.matureContent]
  );

  const simulcastShows = useMemo(
    () => filterMature(simulcastAnime),
    [simulcastAnime, preferences.matureContent]
  );

  const topRatedShows = useMemo(
    () =>
      [...visibleCatalog]
        .sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount)
        .slice(0, 5),
    [visibleCatalog]
  );

  const spotlightFilm = useMemo(() => {
    const films = filterMature(movieAnime);
    return films.find((m) => m.bannerUrl !== m.posterUrl) || films[0] || visibleCatalog[0];
  }, [movieAnime, visibleCatalog, preferences.matureContent]);

  const ghibliShows = useMemo(
    () => filterMature(ghibliAnime).slice(0, 10),
    [ghibliAnime, preferences.matureContent]
  );

  const recentAnikotoShows = useMemo(
    () => filterMature(anikotoRecentAnime).slice(0, 10),
    [anikotoRecentAnime, preferences.matureContent]
  );

  const featuredAnitoonShows = useMemo(
    () => filterMature(anitoonAnime).slice(0, 10),
    [anitoonAnime, preferences.matureContent]
  );

  if (!activeHero) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-20">
        <div className="bg-[#14161D] border border-white/[0.08] rounded-xl p-10 text-center space-y-4">
          <h1 className="text-xl sm:text-2xl font-display font-bold text-white">
            {loadingCatalog ? 'Loading live anime catalog...' : 'Live anime catalog unavailable'}
          </h1>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            {loadingCatalog
              ? 'Syncing trending series, simulcasts, and theatrical releases.'
              : catalogError || 'Unable to reach the live anime catalog right now.'}
          </p>
          {!loadingCatalog && (
            <button
              type="button"
              onClick={() => void refreshCatalog()}
              className="px-5 py-2.5 rounded-lg bg-[#F47521] hover:bg-[#FF8A3D] text-black text-sm font-bold cursor-pointer"
            >
              Retry Catalog Sync
            </button>
          )}
        </div>
      </div>
    );
  }

  const heroInWatchlist = Boolean(watchlist[activeHero.id]);
  const heroFirstEp = activeHero.episodes[0];
  const heroResume = heroFirstEp ? progressMap[heroFirstEp.id] : undefined;

  return (
    <div className="space-y-12 sm:space-y-14 pb-16 overflow-x-hidden">
      {/* 1. Hero Showcase Carousel */}
      <section className="relative w-full h-[520px] sm:h-[580px] overflow-hidden bg-[#0B0C10]">
        {(activeHero.bannerUrl || activeHero.posterUrl) && (
          <img
            src={activeHero.bannerUrl || activeHero.posterUrl}
            alt={activeHero.title}
            referrerPolicy="no-referrer"
            onError={(e) => {
              const fallback = activeHero.posterUrl;
              if (fallback && e.currentTarget.getAttribute('src') !== fallback) {
                e.currentTarget.src = fallback;
              } else {
                e.currentTarget.style.display = 'none';
              }
            }}
            className="w-full h-full object-cover object-[center_22%] transition-opacity duration-500"
          />
        )}

        {/* Measured Contrast Scrim */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0C10] via-[#0B0C10]/75 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C10] via-transparent to-[#0B0C10]/40" />

        <div className="absolute inset-0 max-w-[1440px] mx-auto px-4 sm:px-8 flex flex-col justify-end pb-12 sm:pb-14">
          <div className="max-w-2xl space-y-4">
            {/* Clean Unboxed Metadata */}
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-zinc-300 font-medium">
              <span className="text-[#F47521] font-semibold">
                {activeHero.isSimulcast ? `${activeHero.seasonLabel} Simulcast` : activeHero.format}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeHero.genres.slice(0, 3).join(' / ')}</span>
              <span aria-hidden="true">·</span>
              <span>
                {activeHero.audioTracks.includes('dub') ? 'Sub / Dub' : 'Subtitled'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{activeHero.rating.toFixed(1)}</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-display font-extrabold tracking-tight text-white text-balance leading-[1.08]">
              {activeHero.title}
            </h1>

            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed line-clamp-3 max-w-xl">
              {activeHero.synopsis}
            </p>

            {/* Primary CTA + Secondary Controls */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  heroFirstEp &&
                  onPlayEpisode(
                    activeHero,
                    heroFirstEp,
                    heroResume && !heroResume.completed ? heroResume.progressSeconds : 0
                  )
                }
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-[#F47521] hover:bg-[#FF8A3D] text-black text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>
                  {heroResume && !heroResume.completed
                    ? `Resume S${heroFirstEp.seasonNumber} E${heroFirstEp.episodeNumber}`
                    : `Watch S1 E1`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => toggleWatchlist(activeHero.id)}
                className={`inline-flex items-center gap-2 px-4 py-3 rounded-lg border text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  heroInWatchlist
                    ? 'bg-[#F47521]/15 border-[#F47521]/60 text-[#F47521]'
                    : 'bg-[#14161D]/85 border-white/15 text-white hover:border-white/35'
                }`}
              >
                {heroInWatchlist ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>In Watchlist</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-4 h-4" />
                    <span>Add to Watchlist</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onOpenSeries(activeHero)}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Info className="w-4 h-4" />
                <span>Series Details</span>
              </button>
            </div>
          </div>

          {/* Slide Controls */}
          {heroShows.length > 1 && (
            <div className="mt-8 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {heroShows.map((show, idx) => (
                  <button
                    key={show.id}
                    type="button"
                    aria-label={`Show featured anime ${show.title}`}
                    onClick={() => setHeroIdx(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === heroIdx % heroShows.length
                        ? 'w-10 bg-[#F47521]'
                        : 'w-4 bg-white/25 hover:bg-white/45'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous featured slide"
                  onClick={() =>
                    setHeroIdx((prev) => (prev - 1 + heroShows.length) % heroShows.length)
                  }
                  className="p-2 rounded-lg bg-[#14161D]/85 border border-white/10 text-zinc-300 hover:text-white hover:border-white/30 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next featured slide"
                  onClick={() => setHeroIdx((prev) => (prev + 1) % heroShows.length)}
                  className="p-2 rounded-lg bg-[#14161D]/85 border border-white/10 text-zinc-300 hover:text-white hover:border-white/30 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 space-y-14">
        {/* 2. Continue Watching Shelf */}
        {continueWatchingItems.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-xl sm:text-2xl font-display font-bold text-white">
                Continue Watching
              </h2>
              <span className="text-xs text-zinc-400 tabular-nums">
                {continueWatchingItems.length} in progress
              </span>
            </div>

            <div className="flex overflow-x-auto overscroll-x-contain snap-x snap-proximity gap-4 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-5 sm:overflow-visible shelf-scroll">
              {continueWatchingItems.slice(0, 6).map(({ anime, episode, progress }) => {
                const pct = Math.min(
                  100,
                  Math.round((progress.progressSeconds / Math.max(1, progress.durationSeconds)) * 100)
                );
                return (
                  <div
                    key={episode.id}
                    className="w-[78vw] max-w-[300px] shrink-0 snap-start sm:w-auto sm:max-w-none group relative bg-[#14161D] border border-white/[0.08] rounded-xl overflow-hidden hover:border-white/20 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onPlayEpisode(anime, episode, progress.progressSeconds)
                      }
                      className="w-full text-left cursor-pointer"
                    >
                      <div className="relative aspect-video bg-black overflow-hidden">
                        <img
                          src={episode.thumbnailUrl || anime.bannerUrl || anime.posterUrl}
                          alt={`${anime.title} ${episode.title}`}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const fallback = anime.bannerUrl || anime.posterUrl;
                            if (fallback && e.currentTarget.getAttribute('src') !== fallback) {
                              e.currentTarget.src = fallback;
                            }
                          }}
                          className="w-full h-full object-cover object-[center_20%] group-hover:scale-[1.03] transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <div className="w-12 h-12 rounded-full bg-[#F47521] text-black flex items-center justify-center shadow-lg">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </div>
                        </div>
                        <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
                          <div
                            style={{ width: `${pct}%` }}
                            className="h-full bg-[#F47521]"
                          />
                        </div>
                      </div>

                      <div className="p-4">
                        <p className="text-xs text-zinc-400 font-medium truncate">
                          {anime.title}
                        </p>
                        <p className="mt-1 text-sm font-display font-semibold text-white truncate">
                          S{episode.seasonNumber} E{episode.episodeNumber} · {episode.title}
                        </p>
                        <p className="mt-1.5 text-xs font-mono text-zinc-400 tabular-nums">
                          {formatClock(progress.progressSeconds)} /{' '}
                          {formatClock(progress.durationSeconds)}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-label={`Remove ${episode.title} from Continue Watching`}
                      onClick={() => removeEpisodeProgress(episode.id)}
                      className="absolute top-2.5 right-2.5 p-2 rounded-lg bg-black/75 text-zinc-200 hover:text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 2.5 Personalized Recommendations Shelf */}
        {recommendations.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-display font-bold text-white">
                  {recommendations[0].isColdStart
                    ? 'Top Rated Picks'
                    : 'Recommended For You'}
                </h2>
                <p className="text-sm text-zinc-400 mt-0.5">
                  {recommendations[0].isColdStart
                    ? 'Highest-rated live series across Shonen, Seinen, Shojo, and Josei'
                    : 'Ranked by genre, studio, and completion depth from your watch history'}
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateBrowse}
                className="text-sm font-semibold text-[#F47521] hover:text-[#FF8A3D] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore All
              </button>
            </div>

            <div className="flex overflow-x-auto overscroll-x-contain snap-x snap-proximity gap-3.5 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-3 lg:grid-cols-5 sm:gap-5 sm:overflow-visible shelf-scroll">
              {recommendations.map((rec) => (
                <div
                  key={rec.anime.id}
                  className="w-[44vw] max-w-[185px] shrink-0 snap-start sm:w-auto sm:max-w-none"
                >
                  <AnimeCard
                    anime={rec.anime}
                    inWatchlist={Boolean(watchlist[rec.anime.id])}
                    subtitleNote={
                      rec.isColdStart
                        ? rec.reason
                        : `${rec.matchPercent}% match · ${rec.reason}`
                    }
                    onOpenSeries={onOpenSeries}
                    onQuickPlay={(a) => a.episodes[0] && onPlayEpisode(a, a.episodes[0])}
                    onToggleWatchlist={toggleWatchlist}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. Fall 2026 Simulcasts Shelf */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-white">
                {isLiveAniList ? 'Live Simulcasts Airing Now' : 'Fall 2026 Simulcasts'}
              </h2>
              <p className="text-sm text-zinc-400 mt-0.5">
                {isLiveAniList
                  ? 'Currently airing series synced live with Japan broadcast schedules via AniList'
                  : 'New episodes streaming within an hour of Japan broadcast'}
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateSimulcasts}
              className="text-sm font-semibold text-[#F47521] hover:text-[#FF8A3D] whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Schedule
            </button>
          </div>

          <div className="flex overflow-x-auto overscroll-x-contain snap-x snap-proximity gap-3.5 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-3 lg:grid-cols-5 sm:gap-5 sm:overflow-visible shelf-scroll">
            {simulcastShows.slice(0, 5).map((anime) => (
              <div
                key={anime.id}
                className="w-[44vw] max-w-[185px] shrink-0 snap-start sm:w-auto sm:max-w-none"
              >
                <AnimeCard
                  anime={anime}
                  inWatchlist={Boolean(watchlist[anime.id])}
                  onOpenSeries={onOpenSeries}
                  onQuickPlay={(a) => a.episodes[0] && onPlayEpisode(a, a.episodes[0])}
                  onToggleWatchlist={toggleWatchlist}
                />
              </div>
            ))}
          </div>
        </section>

        {/* 4. Asymmetric Feature Film Spotlight */}
        {spotlightFilm && (
          <section className="bg-[#14161D] border border-white/[0.08] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 relative min-h-[260px] lg:min-h-[360px] bg-[#0B0C10]">
              {(spotlightFilm.bannerUrl || spotlightFilm.posterUrl) && (
                <img
                  src={spotlightFilm.bannerUrl || spotlightFilm.posterUrl}
                  alt={spotlightFilm.title}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const fallback = spotlightFilm.posterUrl;
                    if (fallback && e.currentTarget.getAttribute('src') !== fallback) {
                      e.currentTarget.src = fallback;
                    } else {
                      e.currentTarget.style.display = 'none';
                    }
                  }}
                  className="w-full h-full object-cover object-[center_22%]"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-transparent to-[#14161D]" />
            </div>
            <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-center space-y-4">
              <div className="text-xs font-medium text-[#F47521]">
                Theatrical Feature · {spotlightFilm.releaseYear} · {spotlightFilm.studio}
              </div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-white text-balance">
                {spotlightFilm.title}
              </h2>
              <p className="text-sm text-zinc-300 leading-relaxed line-clamp-4">
                {spotlightFilm.synopsis}
              </p>
              <div className="text-xs text-zinc-400 font-mono tabular-nums">
                {Math.max(60, Math.round((spotlightFilm.episodes[0]?.durationSeconds || 6000) / 60))}m ·{' '}
                {spotlightFilm.audioTracks.includes('dub') ? 'Sub / Dub' : 'Subtitled'} ·{' '}
                {spotlightFilm.rating.toFixed(1)}
              </div>
              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    spotlightFilm.episodes[0] &&
                    onPlayEpisode(spotlightFilm, spotlightFilm.episodes[0])
                  }
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F47521] hover:bg-[#FF8A3D] text-black text-sm font-bold transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Stream Film</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSeries(spotlightFilm)}
                  className="px-4 py-2.5 rounded-lg border border-white/15 hover:border-white/35 text-sm font-medium text-white transition-colors cursor-pointer"
                >
                  Details
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 4.1 Featured Catalog (AniToon) Shelf */}
        {featuredAnitoonShows.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-display font-bold text-white">
                  Featured Catalog (AniToon)
                </h2>
                <p className="text-sm text-zinc-400 mt-0.5">
                  Curated seasonal &amp; multi-audio anime picks synced from AniToon
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateBrowse}
                className="text-sm font-semibold text-[#F47521] hover:text-[#FF8A3D] whitespace-nowrap shrink-0 cursor-pointer"
              >
                View All
              </button>
            </div>

            <div className="flex overflow-x-auto overscroll-x-contain snap-x snap-proximity gap-3.5 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-3 lg:grid-cols-5 sm:gap-5 sm:overflow-visible shelf-scroll">
              {featuredAnitoonShows.slice(0, 5).map((anime) => (
                <div
                  key={anime.id}
                  className="w-[44vw] max-w-[185px] shrink-0 snap-start sm:w-auto sm:max-w-none"
                >
                  <AnimeCard
                    anime={anime}
                    inWatchlist={Boolean(watchlist[anime.id])}
                    subtitleNote={anime.tagline || (anime.audioTracks.includes('dub') ? 'Multi-Audio' : 'Subtitled')}
                    onOpenSeries={onOpenSeries}
                    onQuickPlay={(a) => a.episodes[0] && onPlayEpisode(a, a.episodes[0])}
                    onToggleWatchlist={toggleWatchlist}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 4.2 Recently Updated (MegaPlay / Anikoto) Shelf */}
        {recentAnikotoShows.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-display font-bold text-white">
                  Recently Updated (MegaPlay)
                </h2>
                <p className="text-sm text-zinc-400 mt-0.5">
                  Fresh episodes synced from Anikoto with instant MegaPlay iframe playback
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateBrowse}
                className="text-sm font-semibold text-[#F47521] hover:text-[#FF8A3D] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Browse All
              </button>
            </div>

            <div className="flex overflow-x-auto overscroll-x-contain snap-x snap-proximity gap-3.5 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-3 lg:grid-cols-5 sm:gap-5 sm:overflow-visible shelf-scroll">
              {recentAnikotoShows.slice(0, 5).map((anime) => (
                <div
                  key={anime.id}
                  className="w-[44vw] max-w-[185px] shrink-0 snap-start sm:w-auto sm:max-w-none"
                >
                  <AnimeCard
                    anime={anime}
                    inWatchlist={Boolean(watchlist[anime.id])}
                    subtitleNote={
                      anime.audioTracks.includes('dub')
                        ? 'MegaPlay · Sub / Dub'
                        : 'MegaPlay · Sub'
                    }
                    onOpenSeries={onOpenSeries}
                    onQuickPlay={(a) => a.episodes[0] && onPlayEpisode(a, a.episodes[0])}
                    onToggleWatchlist={toggleWatchlist}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 4.5 Studio Ghibli Classics Shelf */}
        {ghibliShows.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-display font-bold text-white">
                  Studio Ghibli Classics
                </h2>
                <p className="text-sm text-zinc-400 mt-0.5">
                  Timeless theatrical features indexed live via the Studio Ghibli API
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateBrowse}
                className="text-sm font-semibold text-[#F47521] hover:text-[#FF8A3D] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore All
              </button>
            </div>

            <div className="flex overflow-x-auto overscroll-x-contain snap-x snap-proximity gap-3.5 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-3 lg:grid-cols-5 sm:gap-5 sm:overflow-visible shelf-scroll">
              {ghibliShows.slice(0, 5).map((anime) => (
                <div
                  key={anime.id}
                  className="w-[44vw] max-w-[185px] shrink-0 snap-start sm:w-auto sm:max-w-none"
                >
                  <AnimeCard
                    anime={anime}
                    inWatchlist={Boolean(watchlist[anime.id])}
                    subtitleNote={`${anime.releaseYear} · ${anime.director}`}
                    onOpenSeries={onOpenSeries}
                    onQuickPlay={(a) => a.episodes[0] && onPlayEpisode(a, a.episodes[0])}
                    onToggleWatchlist={toggleWatchlist}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 5. Top Rated Across Animex */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-white">
                Top Rated Classics & Hits
              </h2>
              <p className="text-sm text-zinc-400 mt-0.5">
                Highest-scored series curated by the community
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateBrowse}
              className="text-sm font-semibold text-[#F47521] hover:text-[#FF8A3D] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Browse All
            </button>
          </div>

          <div className="flex overflow-x-auto overscroll-x-contain snap-x snap-proximity gap-3.5 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-3 lg:grid-cols-5 sm:gap-5 sm:overflow-visible shelf-scroll">
            {topRatedShows.map((anime) => (
              <div
                key={anime.id}
                className="w-[44vw] max-w-[185px] shrink-0 snap-start sm:w-auto sm:max-w-none"
              >
                <AnimeCard
                  anime={anime}
                  inWatchlist={Boolean(watchlist[anime.id])}
                  onOpenSeries={onOpenSeries}
                  onQuickPlay={(a) => a.episodes[0] && onPlayEpisode(a, a.episodes[0])}
                  onToggleWatchlist={toggleWatchlist}
                />
              </div>
            ))}
          </div>
        </section>

        {/* 6. Iconic Anime Quote Strip (AnimeChan) */}
        {dailyQuote && (
          <section className="bg-[#14161D] border border-white/[0.08] rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="p-2.5 rounded-lg bg-[#F47521]/15 border border-[#F47521]/30 text-[#F47521] shrink-0">
                <Quote className="w-4 h-4" />
              </div>
              <div className="space-y-1 min-w-0">
                <p className="text-sm sm:text-base text-zinc-100 italic leading-relaxed">
                  &ldquo;{dailyQuote.content}&rdquo;
                </p>
                <p className="text-xs text-zinc-400">
                  <span className="font-semibold text-white">{dailyQuote.character}</span>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#F47521] font-medium">{dailyQuote.anime}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={loadingQuote}
              onClick={() => loadFreshQuote(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B0C10] border border-white/10 hover:border-[#F47521]/60 text-xs font-medium text-zinc-200 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingQuote ? 'animate-spin text-[#F47521]' : ''}`}
              />
              <span>New Quote</span>
            </button>
          </section>
        )}
      </div>
    </div>
  );
};
