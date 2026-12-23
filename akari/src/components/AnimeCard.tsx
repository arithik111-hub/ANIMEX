import React, { useState } from 'react';
import { Bookmark, Check, Film, Play } from 'lucide-react';
import { AnimeSeries } from '../types/anime';

interface AnimeCardProps {
  anime: AnimeSeries;
  inWatchlist: boolean;
  subtitleNote?: string;
  onOpenSeries: (anime: AnimeSeries) => void;
  onQuickPlay: (anime: AnimeSeries) => void;
  onToggleWatchlist: (animeId: string) => void;
}

export const AnimeCard: React.FC<AnimeCardProps> = ({
  anime,
  inWatchlist,
  subtitleNote,
  onOpenSeries,
  onQuickPlay,
  onToggleWatchlist,
}) => {
  const [imgError, setImgError] = useState(false);

  React.useEffect(() => {
    setImgError(false);
  }, [anime.posterUrl]);

  const audioLabel = anime.audioTracks.includes('dub') ? 'Sub / Dub' : 'Subtitled';

  return (
    <article className="group flex flex-col">
      {/* Poster Container */}
      <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-[#14161D] border border-white/[0.07]">
        {!imgError && anime.posterUrl ? (
          <img
            src={anime.posterUrl}
            alt={`${anime.title} key visual`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-top transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#1C1F28] to-[#0B0C10]">
            <Film className="w-8 h-8 text-zinc-500 mb-2" />
            <span className="text-sm font-display font-semibold text-zinc-200 line-clamp-2">
              {anime.title}
            </span>
          </div>
        )}

        {/* Measured Gradient Scrim for Hover Actions */}
        <div
          onClick={() => onOpenSeries(anime)}
          className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 cursor-pointer flex flex-col justify-end p-3.5"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickPlay(anime);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#F47521] hover:bg-[#FF8A3D] text-black text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Watch E1</span>
            </button>

            <button
              type="button"
              aria-label={inWatchlist ? 'Remove from watchlist' : 'Add to watchlist'}
              onClick={(e) => {
                e.stopPropagation();
                onToggleWatchlist(anime.id);
              }}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                inWatchlist
                  ? 'bg-[#F47521]/20 border-[#F47521]/60 text-[#F47521]'
                  : 'bg-[#14161D]/90 border-white/15 text-zinc-200 hover:border-white/40'
              }`}
            >
              {inWatchlist ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Card Body — Direct Title + Clean Unboxed Metadata */}
      <button
        type="button"
        onClick={() => onOpenSeries(anime)}
        className="mt-3 text-left focus-visible:outline-2 focus-visible:outline-[#F47521] rounded cursor-pointer"
      >
        <h3 className="text-[15px] font-display font-semibold text-zinc-100 group-hover:text-[#F47521] transition-colors line-clamp-1">
          {anime.title}
        </h3>
        <div className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400 tabular-nums truncate">
          <span>{anime.genres[0]}</span>
          <span aria-hidden="true">·</span>
          <span>{anime.demographic}</span>
          <span aria-hidden="true">·</span>
          <span>{audioLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="text-zinc-300 font-medium">{anime.rating.toFixed(1)}</span>
        </div>
        {subtitleNote && (
          <p className="mt-1 text-xs text-[#F47521]/90 truncate">{subtitleNote}</p>
        )}
      </button>
    </article>
  );
};
