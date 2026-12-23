import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  EyeOff,
  Film,
  KeyRound,
  LogIn,
  LogOut,
  Megaphone,
  MessageSquareWarning,
  Play,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { BOOTSTRAPPED_ADMIN_EMAIL, useAppState } from '../context/AppStateContext';
import { useCatalog } from '../context/CatalogContext';
import {
  fetchTelegramBotStatus,
  fetchTelegramVideoUpdates,
  resolveTelegramFileId,
  TelegramBotStatus,
} from '../lib/telegramApi';
import {
  AnimeRating,
  AnimeSeries,
  EpisodeComment,
  StudioCatalogOverride,
  TelegramVideoCandidate,
} from '../types/anime';

type StudioTab = 'catalog' | 'telegram' | 'banner' | 'moderation' | 'admins';

interface StudioViewProps {
  onBackToDiscover: () => void;
}

export const StudioView: React.FC<StudioViewProps> = ({ onBackToDiscover }) => {
  const {
    user,
    authReady,
    authError,
    signingIn,
    signInWithGoogle,
    signOutUser,
    isAdmin,
    isBootstrappedAdmin,
    adminLoading,
    adminUsers,
    studioBanner,
    studioOverrides,
    studioEpisodeSources,
    saveStudioBanner,
    clearStudioBanner,
    saveStudioOverride,
    deleteStudioOverride,
    saveStudioEpisodeSource,
    deleteStudioEpisodeSource,
    addAdminUser,
    removeAdminUser,
    fetchRecentModerationData,
    deleteComment,
    deleteAnimeRating,
  } = useAppState();

  const { rawCatalog, searchLive, findAnimeById, enrichAnimeDetails } = useCatalog();

  const [activeTab, setActiveTab] = useState<StudioTab>('catalog');
  const [statusNotice, setStatusNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  // Catalog Override Editor state
  const [catalogSearch, setCatalogSearch] = useState('');
  const [searchingCatalog, setSearchingCatalog] = useState(false);
  const [searchResults, setSearchResults] = useState<AnimeSeries[]>([]);
  const [selectedAnimeId, setSelectedAnimeId] = useState('');
  const [overrideTitle, setOverrideTitle] = useState('');
  const [overridePoster, setOverridePoster] = useState('');
  const [overrideBanner, setOverrideBanner] = useState('');
  const [overrideFeatured, setOverrideFeatured] = useState(false);
  const [overrideHidden, setOverrideHidden] = useState(false);
  const [overrideNote, setOverrideNote] = useState('');
  const [overrideStreamSite, setOverrideStreamSite] = useState('');
  const [overrideStreamUrl, setOverrideStreamUrl] = useState('');
  const [savingOverride, setSavingOverride] = useState(false);

  // Broadcast Banner Editor state
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerMessage, setBannerMessage] = useState('');
  const [bannerActive, setBannerActive] = useState(true);
  const [savingBanner, setSavingBanner] = useState(false);

  // Moderation state
  const [modLoading, setModLoading] = useState(false);
  const [modComments, setModComments] = useState<EpisodeComment[]>([]);
  const [modRatings, setModRatings] = useState<AnimeRating[]>([]);

  // Admin Roster Form state
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);

  // Telegram Import state
  const [tgStatus, setTgStatus] = useState<TelegramBotStatus | null>(null);
  const [tgStatusLoading, setTgStatusLoading] = useState(false);
  const [tgUpdatesLoading, setTgUpdatesLoading] = useState(false);
  const [tgCandidates, setTgCandidates] = useState<TelegramVideoCandidate[]>([]);
  const [tgNextOffset, setTgNextOffset] = useState<number | null>(null);
  const [tgAnimeQuery, setTgAnimeQuery] = useState('');
  const [tgSearchingAnime, setTgSearchingAnime] = useState(false);
  const [tgAnimeResults, setTgAnimeResults] = useState<AnimeSeries[]>([]);
  const [tgSelectedAnimeId, setTgSelectedAnimeId] = useState('');
  const [tgEnrichingAnime, setTgEnrichingAnime] = useState(false);
  const [tgEpisodeId, setTgEpisodeId] = useState('');
  const [tgSeasonNumber, setTgSeasonNumber] = useState(1);
  const [tgEpisodeNumber, setTgEpisodeNumber] = useState(1);
  const [tgEpisodeTitle, setTgEpisodeTitle] = useState('');
  const [tgFileId, setTgFileId] = useState('');
  const [tgFileUniqueId, setTgFileUniqueId] = useState('');
  const [tgChatTitle, setTgChatTitle] = useState('Telegram');
  const [tgMessageId, setTgMessageId] = useState(0);
  const [tgFileName, setTgFileName] = useState('');
  const [tgMimeType, setTgMimeType] = useState('video/mp4');
  const [tgFileSizeBytes, setTgFileSizeBytes] = useState(0);
  const [tgDurationSeconds, setTgDurationSeconds] = useState(0);
  const [tgThumbnailFileId, setTgThumbnailFileId] = useState('');
  const [tgVerifyingFile, setTgVerifyingFile] = useState(false);
  const [tgFileVerified, setTgFileVerified] = useState(false);
  const [tgSavingSource, setTgSavingSource] = useState(false);
  const [tgPreviewFileId, setTgPreviewFileId] = useState<string | null>(null);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setStatusNotice({ type, text });
    setTimeout(() => {
      setStatusNotice((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }, []);

  useEffect(() => {
    if (studioBanner) {
      setBannerTitle(studioBanner.title);
      setBannerMessage(studioBanner.message);
      setBannerActive(studioBanner.active);
    }
  }, [studioBanner]);

  const loadModeration = useCallback(async () => {
    if (!isAdmin) return;
    setModLoading(true);
    try {
      const data = await fetchRecentModerationData();
      setModComments(data.comments);
      setModRatings(data.ratings);
    } catch {
      showToast('err', 'Unable to load recent community activity.');
    } finally {
      setModLoading(false);
    }
  }, [isAdmin, fetchRecentModerationData, showToast]);

  const loadTelegramStatus = useCallback(async () => {
    if (!isAdmin || !user) return;
    setTgStatusLoading(true);
    try {
      const status = await fetchTelegramBotStatus(user);
      setTgStatus(status);
    } catch (err) {
      setTgStatus({
        configured: false,
        bot: null,
        error: err instanceof Error ? err.message : 'Unable to reach Telegram status endpoint.',
      });
    } finally {
      setTgStatusLoading(false);
    }
  }, [isAdmin, user]);

  useEffect(() => {
    if (isAdmin && activeTab === 'moderation') {
      void loadModeration();
    }
    if (isAdmin && activeTab === 'telegram' && !tgStatus && !tgStatusLoading) {
      void loadTelegramStatus();
    }
  }, [isAdmin, activeTab, loadModeration, tgStatus, tgStatusLoading, loadTelegramStatus]);

  const filteredLocalCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const base = searchResults.length > 0 ? searchResults : rawCatalog;
    if (!q) return base.slice(0, 10);
    return base
      .filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.id.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [catalogSearch, rawCatalog, searchResults]);

  const overrideList = useMemo(
    () => Object.values(studioOverrides).sort((a, b) => b.updatedAtMs - a.updatedAtMs),
    [studioOverrides]
  );

  const populateOverrideForm = (
    animeId: string,
    title: string,
    existing?: StudioCatalogOverride
  ) => {
    setSelectedAnimeId(animeId);
    setOverrideTitle(existing?.title || title);
    setOverridePoster(existing?.posterUrl || '');
    setOverrideBanner(existing?.bannerUrl || '');
    setOverrideFeatured(existing?.featured ?? false);
    setOverrideHidden(existing?.hidden ?? false);
    setOverrideNote(existing?.studioNote || '');
    setOverrideStreamSite(existing?.officialStreamSite || '');
    setOverrideStreamUrl(existing?.officialStreamUrl || '');
  };

  const handleCatalogSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = catalogSearch.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    setSearchingCatalog(true);
    try {
      const results = await searchLive(q);
      setSearchResults(results);
    } catch {
      showToast('err', 'Live catalog search failed.');
    } finally {
      setSearchingCatalog(false);
    }
  };

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAnimeId.trim() || !overrideTitle.trim()) {
      showToast('err', 'Select an anime title first.');
      return;
    }
    setSavingOverride(true);
    try {
      await saveStudioOverride({
        animeId: selectedAnimeId,
        title: overrideTitle,
        posterUrl: overridePoster,
        bannerUrl: overrideBanner,
        featured: overrideFeatured,
        hidden: overrideHidden,
        studioNote: overrideNote,
        officialStreamSite: overrideStreamSite,
        officialStreamUrl: overrideStreamUrl,
      });
      showToast('ok', `Saved Studio settings for ${overrideTitle}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to save override.');
    } finally {
      setSavingOverride(false);
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerTitle.trim()) {
      showToast('err', 'Enter a banner headline before publishing.');
      return;
    }
    setSavingBanner(true);
    try {
      await saveStudioBanner({
        title: bannerTitle,
        message: bannerMessage,
        active: bannerActive,
      });
      showToast('ok', bannerActive ? 'Live broadcast banner published.' : 'Banner saved (inactive).');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to update banner.');
    } finally {
      setSavingBanner(false);
    }
  };

  const handleClearBanner = async () => {
    setSavingBanner(true);
    try {
      await clearStudioBanner();
      setBannerTitle('');
      setBannerMessage('');
      setBannerActive(false);
      showToast('ok', 'Broadcast banner removed.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to clear banner.');
    } finally {
      setSavingBanner(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAdmin(true);
    try {
      await addAdminUser(newAdminUid, newAdminEmail);
      setNewAdminUid('');
      setNewAdminEmail('');
      showToast('ok', 'Studio administrator added.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to add admin.');
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const tgSelectedAnime = useMemo(
    () =>
      (tgSelectedAnimeId ? findAnimeById(tgSelectedAnimeId) : undefined) ||
      tgAnimeResults.find((a) => a.id === tgSelectedAnimeId) ||
      rawCatalog.find((a) => a.id === tgSelectedAnimeId),
    [tgSelectedAnimeId, findAnimeById, tgAnimeResults, rawCatalog]
  );

  const tgFilteredAnimeChoices = useMemo(() => {
    const q = tgAnimeQuery.trim().toLowerCase();
    const base = tgAnimeResults.length > 0 ? tgAnimeResults : rawCatalog;
    if (!q) return base.slice(0, 8);
    return base
      .filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.id.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [tgAnimeQuery, tgAnimeResults, rawCatalog]);

  const handleSelectTelegramAnime = useCallback(
    async (anime: AnimeSeries, preferredSeason?: number, preferredEp?: number) => {
      setTgSelectedAnimeId(anime.id);
      setTgEnrichingAnime(true);
      try {
        const enriched =
          anime.sourceType && anime.sourceType !== 'curated'
            ? await enrichAnimeDetails(anime)
            : anime;
        const targetSeason = preferredSeason ?? tgSeasonNumber;
        const targetEp = preferredEp ?? tgEpisodeNumber;
        const matched =
          enriched.episodes.find(
            (ep) =>
              ep.seasonNumber === targetSeason && ep.episodeNumber === targetEp
          ) ||
          enriched.episodes.find((ep) => ep.episodeNumber === targetEp) ||
          enriched.episodes[0];
        if (matched) {
          setTgEpisodeId(matched.id);
          setTgSeasonNumber(matched.seasonNumber);
          setTgEpisodeNumber(matched.episodeNumber);
          setTgEpisodeTitle(matched.title);
        } else {
          setTgEpisodeId(
            targetSeason === 1
              ? `${enriched.id}-e${targetEp}`
              : `${enriched.id}-s${targetSeason}-e${targetEp}`
          );
        }
      } finally {
        setTgEnrichingAnime(false);
      }
    },
    [enrichAnimeDetails, tgSeasonNumber, tgEpisodeNumber]
  );

  const handleScanTelegramUpdates = async (useOffset: boolean) => {
    if (!user) return;
    setTgUpdatesLoading(true);
    try {
      const resp = await fetchTelegramVideoUpdates(
        user,
        useOffset ? tgNextOffset : null
      );
      setTgCandidates((prev) => {
        if (!useOffset) return resp.items;
        const existingIds = new Set(prev.map((i) => `${i.updateId}_${i.fileId}`));
        const next = resp.items.filter((i) => !existingIds.has(`${i.updateId}_${i.fileId}`));
        return [...next, ...prev];
      });
      setTgNextOffset(resp.nextOffset);
      if (resp.items.length === 0) {
        showToast(
          'ok',
          'No new video messages found in bot updates. Forward or send a video to your bot/channel first.'
        );
      } else {
        showToast('ok', `Found ${resp.items.length} Telegram video post(s).`);
      }
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'Unable to scan Telegram updates.'
      );
    } finally {
      setTgUpdatesLoading(false);
    }
  };

  const handlePickTelegramCandidate = async (candidate: TelegramVideoCandidate) => {
    setTgFileId(candidate.fileId);
    setTgFileUniqueId(candidate.fileUniqueId);
    setTgChatTitle(candidate.chatTitle || 'Telegram');
    setTgMessageId(candidate.messageId);
    setTgFileName(candidate.fileName);
    setTgMimeType(candidate.mimeType || 'video/mp4');
    setTgFileSizeBytes(candidate.fileSizeBytes);
    setTgDurationSeconds(candidate.durationSeconds);
    setTgThumbnailFileId(candidate.thumbnailFileId || '');
    setTgFileVerified(!candidate.overBotApiLimit);

    const nextSeason = candidate.detectedSeason || 1;
    const nextEp = candidate.detectedEpisode || 1;
    setTgSeasonNumber(nextSeason);
    setTgEpisodeNumber(nextEp);
    setTgEpisodeTitle(
      candidate.caption
        ? candidate.caption.slice(0, 120)
        : `Episode ${nextEp}`
    );

    if (candidate.detectedTitle) {
      setTgAnimeQuery(candidate.detectedTitle);
      const q = candidate.detectedTitle.toLowerCase();
      const localMatch = rawCatalog.find((a) =>
        a.title.toLowerCase().includes(q)
      );
      if (localMatch) {
        await handleSelectTelegramAnime(localMatch, nextSeason, nextEp);
      } else {
        setTgSearchingAnime(true);
        try {
          const live = await searchLive(candidate.detectedTitle);
          setTgAnimeResults(live);
          if (live[0]) {
            await handleSelectTelegramAnime(live[0], nextSeason, nextEp);
          }
        } catch {
          // Allow manual anime selection
        } finally {
          setTgSearchingAnime(false);
        }
      }
    } else if (tgSelectedAnime) {
      const matched = tgSelectedAnime.episodes.find(
        (ep) => ep.seasonNumber === nextSeason && ep.episodeNumber === nextEp
      );
      setTgEpisodeId(
        matched?.id ||
          (nextSeason === 1
            ? `${tgSelectedAnime.id}-e${nextEp}`
            : `${tgSelectedAnime.id}-s${nextSeason}-e${nextEp}`)
      );
      if (matched) setTgEpisodeTitle(matched.title);
    }
  };

  const handleTelegramAnimeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = tgAnimeQuery.trim();
    if (!q) {
      setTgAnimeResults([]);
      return;
    }
    setTgSearchingAnime(true);
    try {
      const results = await searchLive(q);
      setTgAnimeResults(results);
    } catch {
      showToast('err', 'Anime search failed.');
    } finally {
      setTgSearchingAnime(false);
    }
  };

  const handleVerifyTelegramFile = async () => {
    if (!user || !tgFileId.trim()) {
      showToast('err', 'Enter or select a Telegram file_id first.');
      return;
    }
    setTgVerifyingFile(true);
    try {
      const resolved = await resolveTelegramFileId(user, tgFileId.trim());
      setTgFileVerified(true);
      setTgFileSizeBytes(resolved.fileSizeBytes);
      if (resolved.mimeType) setTgMimeType(resolved.mimeType);
      showToast('ok', 'Telegram file_id verified and ready for streaming.');
    } catch (err) {
      setTgFileVerified(false);
      showToast(
        'err',
        err instanceof Error ? err.message : 'Unable to verify Telegram file_id.'
      );
    } finally {
      setTgVerifyingFile(false);
    }
  };

  const handleSaveTelegramSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tgSelectedAnime) {
      showToast('err', 'Select a target anime series first.');
      return;
    }
    if (!/^[a-zA-Z0-9_-]{10,220}$/.test(tgFileId.trim())) {
      showToast('err', 'Provide a valid Telegram file_id (10–220 chars).');
      return;
    }
    const cleanSeason = Math.max(1, Math.min(50, Math.round(tgSeasonNumber || 1)));
    const cleanEp = Math.max(1, Math.min(2000, Math.round(tgEpisodeNumber || 1)));
    const matchedEp = tgSelectedAnime.episodes.find(
      (ep) => ep.seasonNumber === cleanSeason && ep.episodeNumber === cleanEp
    );
    const resolvedEpId =
      tgEpisodeId.trim() ||
      matchedEp?.id ||
      (cleanSeason === 1
        ? `${tgSelectedAnime.id}-e${cleanEp}`
        : `${tgSelectedAnime.id}-s${cleanSeason}-e${cleanEp}`);

    setTgSavingSource(true);
    try {
      await saveStudioEpisodeSource({
        animeId: tgSelectedAnime.id,
        animeTitle: tgSelectedAnime.title,
        episodeId: resolvedEpId,
        seasonNumber: cleanSeason,
        episodeNumber: cleanEp,
        episodeTitle:
          tgEpisodeTitle.trim() || matchedEp?.title || `Episode ${cleanEp}`,
        telegramFileId: tgFileId.trim(),
        telegramFileUniqueId: tgFileUniqueId.trim(),
        telegramChatTitle: tgChatTitle.trim() || 'Telegram',
        telegramMessageId: tgMessageId,
        fileName: tgFileName.trim() || `${tgSelectedAnime.id}-ep${cleanEp}.mp4`,
        mimeType: tgMimeType.trim() || 'video/mp4',
        fileSizeBytes: tgFileSizeBytes,
        durationSeconds: tgDurationSeconds || matchedEp?.durationSeconds || 1440,
        thumbnailFileId: tgThumbnailFileId.trim(),
      });
      showToast(
        'ok',
        `Imported Telegram video for ${tgSelectedAnime.title} · S${cleanSeason} E${cleanEp}.`
      );
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'Failed to save episode source.'
      );
    } finally {
      setTgSavingSource(false);
    }
  };

  // Gate 1: Verification loading
  if (!authReady || adminLoading) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20">
        <div className="bg-[#14161D] border border-white/[0.08] rounded-2xl p-8 text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-[#F47521]/15 border border-[#F47521]/30 text-[#F47521] flex items-center justify-center mx-auto">
            <KeyRound className="w-5 h-5 animate-pulse" />
          </div>
          <h1 className="text-xl font-display font-bold text-white">
            Verifying Studio Access
          </h1>
          <p className="text-sm text-zinc-400">
            Checking administrator credentials with Firebase Authentication...
          </p>
        </div>
      </div>
    );
  }

  // Gate 2: Not signed in with verified Google account
  if (!user || !user.emailVerified) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 sm:py-24">
        <div className="bg-[#14161D] border border-white/[0.08] rounded-2xl p-7 sm:p-9 space-y-6 shadow-2xl">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#F47521]/15 border border-[#F47521]/30 text-[#F47521] flex items-center justify-center shrink-0">
              <KeyRound className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#F47521]">
                Admin Only
              </p>
              <h1 className="text-2xl font-display font-extrabold text-white">
                Animex Studio Login
              </h1>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Animex Studio is restricted to verified administrators. Sign in with an
                authorized Google account to manage spotlight curation, official links,
                broadcast banners, and community moderation.
              </p>
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300">
              {authError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={signingIn}
              onClick={signInWithGoogle}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#F47521] hover:bg-[#FF8A3D] disabled:opacity-60 text-black text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>{signingIn ? 'Connecting...' : 'Sign in with Admin Google Account'}</span>
            </button>

            <button
              type="button"
              onClick={onBackToDiscover}
              className="px-4 py-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Return to Discover
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Gate 3: Signed in, but not an authorized Studio Admin
  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 sm:py-24">
        <div className="bg-[#14161D] border border-rose-500/25 rounded-2xl p-7 sm:p-9 space-y-6 shadow-2xl">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-400">
                Access Denied
              </p>
              <h1 className="text-2xl font-display font-extrabold text-white">
                Administrator Permission Required
              </h1>
              <p className="text-sm text-zinc-300 leading-relaxed">
                Signed in as <span className="font-semibold text-white">{user.email}</span>.
                This Google account is not on the Animex Studio administrator roster.
              </p>
            </div>
          </div>

          <div className="bg-[#0B0C10] border border-white/[0.08] rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-zinc-400">Your Firebase Account UID</span>
              <button
                type="button"
                onClick={handleCopyUid}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F47521] hover:text-[#FF8A3D] cursor-pointer"
              >
                {copiedUid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUid ? 'Copied' : 'Copy UID'}</span>
              </button>
            </div>
            <p className="text-xs font-mono text-zinc-200 break-all">{user.uid}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={async () => {
                await signOutUser();
                await signInWithGoogle();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F47521] hover:bg-[#FF8A3D] text-black text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Switch Google Account</span>
            </button>

            <button
              type="button"
              onClick={onBackToDiscover}
              className="px-4 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Return to Discover
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Authorized Studio Workspace
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-8">
      {/* Studio Header */}
      <div className="bg-[#14161D] border border-white/[0.08] rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#F47521]/15 border border-[#F47521]/30 text-[#F47521] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white">
                Animex Studio
              </h1>
              <span className="text-xs font-semibold text-[#F47521] bg-[#F47521]/10 border border-[#F47521]/30 px-2.5 py-0.5 rounded-md">
                {isBootstrappedAdmin ? 'Primary Admin' : 'Studio Admin'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              Signed in as <span className="text-zinc-200 font-medium">{user.email}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToDiscover}
            className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            View Live Site
          </button>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B0C10] hover:bg-white/5 border border-white/10 text-xs font-semibold text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {statusNotice && (
        <div
          className={`px-4 py-3 rounded-xl border text-sm font-medium ${
            statusNotice.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {statusNotice.text}
        </div>
      )}

      {/* Studio Sub-Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-white/[0.08]">
        {[
          { id: 'catalog' as StudioTab, label: 'Catalog & Spotlight', icon: Film },
          { id: 'telegram' as StudioTab, label: 'Telegram Import', icon: Send },
          { id: 'banner' as StudioTab, label: 'Broadcast Banner', icon: Megaphone },
          { id: 'moderation' as StudioTab, label: 'Moderation', icon: MessageSquareWarning },
          { id: 'admins' as StudioTab, label: 'Admin Access', icon: UserPlus },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                active
                  ? 'border-[#F47521] text-white bg-white/[0.04]'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className="w-4 h-4 text-[#F47521]" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Catalog & Spotlight */}
      {activeTab === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Pick Anime + Active Overrides */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-[#14161D] border border-white/[0.08] rounded-xl p-5 space-y-4">
              <h2 className="text-base font-display font-bold text-white">
                Select Anime from Catalog
              </h2>
              <form onSubmit={handleCatalogSearchSubmit} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Search live anime title..."
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0C10] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F47521]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searchingCatalog}
                  className="px-4 py-2 rounded-lg bg-[#F47521] hover:bg-[#FF8A3D] disabled:opacity-60 text-black text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {searchingCatalog ? 'Searching...' : 'Search'}
                </button>
              </form>

              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {filteredLocalCatalog.map((anime) => {
                  const hasOverride = Boolean(studioOverrides[anime.id]);
                  const isSelected = selectedAnimeId === anime.id;
                  return (
                    <button
                      key={anime.id}
                      type="button"
                      onClick={() =>
                        populateOverrideForm(
                          anime.id,
                          anime.title,
                          studioOverrides[anime.id]
                        )
                      }
                      className={`w-full flex items-center gap-3 p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#F47521]/12 border-[#F47521]'
                          : 'bg-[#0B0C10] border-white/[0.06] hover:border-white/20'
                      }`}
                    >
                      <img
                        src={anime.posterUrl}
                        alt={anime.title}
                        referrerPolicy="no-referrer"
                        className="w-10 h-14 object-cover rounded shrink-0 bg-zinc-900"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate">
                          {anime.title}
                        </p>
                        <p className="text-[11px] text-zinc-400 font-mono truncate">
                          {anime.id} · {anime.format}
                        </p>
                      </div>
                      {hasOverride && (
                        <span className="text-[10px] font-semibold text-[#F47521] shrink-0">
                          Configured
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-[#14161D] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-display font-bold text-white">
                  Active Studio Overrides
                </h2>
                <span className="text-xs font-mono text-zinc-400">
                  {overrideList.length}
                </span>
              </div>

              {overrideList.length === 0 ? (
                <p className="text-xs text-zinc-400 py-3">
                  No catalog overrides published yet. Select an anime above to feature,
                  hide, or pin an official stream link.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {overrideList.map((ov) => (
                    <div
                      key={ov.animeId}
                      className="p-3 rounded-lg bg-[#0B0C10] border border-white/[0.08] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {ov.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-zinc-400">
                          {ov.featured && (
                            <span className="inline-flex items-center gap-1 text-[#F47521]">
                              <Sparkles className="w-3 h-3" />
                              Featured
                            </span>
                          )}
                          {ov.hidden && (
                            <span className="inline-flex items-center gap-1 text-rose-400">
                              <EyeOff className="w-3 h-3" />
                              Hidden
                            </span>
                          )}
                          {ov.officialStreamSite && (
                            <span>Pinned: {ov.officialStreamSite}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => populateOverrideForm(ov.animeId, ov.title, ov)}
                          className="px-2.5 py-1.5 rounded bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-200 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteStudioOverride(ov.animeId)}
                          aria-label={`Delete override for ${ov.title}`}
                          className="p-1.5 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Override Editor Form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSaveOverride}
              className="bg-[#14161D] border border-white/[0.08] rounded-xl p-6 space-y-5"
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                <div>
                  <h2 className="text-lg font-display font-bold text-white">
                    {selectedAnimeId ? `Configure: ${overrideTitle}` : 'Catalog Item Editor'}
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Changes write to Firestore and update Discover, Browse, and Official Links live.
                  </p>
                </div>
                {selectedAnimeId && (
                  <span className="text-xs font-mono text-zinc-400">{selectedAnimeId}</span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#0B0C10] border border-white/[0.08] cursor-pointer">
                  <div>
                    <p className="text-sm font-semibold text-white">Feature in Hero</p>
                    <p className="text-xs text-zinc-400">Pin to top of Discover carousel</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={overrideFeatured}
                    onChange={(e) => setOverrideFeatured(e.target.checked)}
                    className="w-4 h-4 accent-[#F47521]"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#0B0C10] border border-white/[0.08] cursor-pointer">
                  <div>
                    <p className="text-sm font-semibold text-white">Hide from Catalog</p>
                    <p className="text-xs text-zinc-400">Exclude from public shelves</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={overrideHidden}
                    onChange={(e) => setOverrideHidden(e.target.checked)}
                    className="w-4 h-4 accent-rose-500"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-300 block">
                  Studio Note / Tagline Override
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={overrideNote}
                  onChange={(e) => setOverrideNote(e.target.value)}
                  placeholder="Optional editorial note shown on series details"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C10] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F47521]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300 block">
                    Pinned Official Platform Name
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={overrideStreamSite}
                    onChange={(e) => setOverrideStreamSite(e.target.value)}
                    placeholder="e.g. Crunchyroll, Netflix, Hulu"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C10] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F47521]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300 block">
                    Pinned Official Stream URL
                  </label>
                  <input
                    type="url"
                    maxLength={500}
                    value={overrideStreamUrl}
                    onChange={(e) => setOverrideStreamUrl(e.target.value)}
                    placeholder="https://www.crunchyroll.com/..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C10] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F47521]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300 block">
                    Custom Poster URL (optional)
                  </label>
                  <input
                    type="url"
                    maxLength={500}
                    value={overridePoster}
                    onChange={(e) => setOverridePoster(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C10] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F47521]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300 block">
                    Custom Banner URL (optional)
                  </label>
                  <input
                    type="url"
                    maxLength={500}
                    value={overrideBanner}
                    onChange={(e) => setOverrideBanner(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C10] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F47521]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAnimeId('');
                    setOverrideTitle('');
                    setOverridePoster('');
                    setOverrideBanner('');
                    setOverrideFeatured(false);
                    setOverrideHidden(false);
                    setOverrideNote('');
                    setOverrideStreamSite('');
                    setOverrideStreamUrl('');
                  }}
                  className="px-4 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 cursor-pointer"
                >
                  Clear Editor
                </button>
                <button
                  type="submit"
                  disabled={savingOverride || !selectedAnimeId}
                  className="px-5 py-2.5 rounded-lg bg-[#F47521] hover:bg-[#FF8A3D] disabled:opacity-50 text-black text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {savingOverride ? 'Publishing...' : 'Save Studio Override'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: Telegram Bot API Source Import */}
      {activeTab === 'telegram' && (
        <div className="space-y-6">
          {/* Bot Status & Scanner Header */}
          <div className="bg-[#14161D] border border-white/[0.08] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <Send className="w-4 h-4 text-[#F47521]" />
                <h2 className="text-lg font-display font-bold text-white">
                  Telegram Bot Source Importer
                </h2>
                {tgStatusLoading ? (
                  <span className="text-xs text-zinc-400">Checking bot...</span>
                ) : tgStatus?.configured && tgStatus.bot ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-md">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>@{tgStatus.bot.username} Connected</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 rounded-md">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Bot Token Not Configured</span>
                  </span>
                )}
              </div>
              {tgStatus?.configured && tgStatus.bot ? (
                <p className="text-xs text-zinc-400">
                  Send or forward episode video files to{' '}
                  <span className="text-zinc-200 font-semibold">@{tgStatus.bot.username}</span>{' '}
                  (or add the bot as an admin to your source Telegram channel), then scan updates below.
                  Standard Telegram Bot API downloads support files up to 20 MB per file.
                </p>
              ) : (
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {tgStatus?.error
                    ? tgStatus.error
                    : 'Add TELEGRAM_BOT_TOKEN (from @BotFather) to server environment secrets and restart the server to connect your Telegram bot.'}
                </p>
              )}
              {tgStatus?.webhookActive && (
                <p className="text-xs text-amber-300">
                  Note: An external webhook is active on this bot token, so getUpdates scanning may be paused. You can still import videos directly using their Telegram file_id below.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={tgStatusLoading}
                onClick={() => void loadTelegramStatus()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${tgStatusLoading ? 'animate-spin' : ''}`} />
                <span>Check Bot</span>
              </button>
              <button
                type="button"
                disabled={tgUpdatesLoading || !tgStatus?.configured}
                onClick={() => void handleScanTelegramUpdates(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F47521] hover:bg-[#FF8A3D] disabled:opacity-50 text-black text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${tgUpdatesLoading ? 'animate-spin' : ''}`} />
                <span>{tgUpdatesLoading ? 'Scanning...' : 'Scan Bot Updates'}</span>
              </button>
              {tgNextOffset && (
                <button
                  type="button"
                  disabled={tgUpdatesLoading || !tgStatus?.configured}
                  onClick={() => void handleScanTelegramUpdates(true)}
                  className="px-3.5 py-2 rounded-lg bg-[#0B0C10] hover:bg-white/5 border border-white/10 text-xs font-semibold text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Fetch Next Batch
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Scanned Video Feed + Imported Sources */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-[#14161D] border border-white/[0.08] rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-display font-bold text-white">
                    Recent Bot Video Posts
                  </h3>
                  <span className="text-xs font-mono text-zinc-400">
                    {tgCandidates.length}
                  </span>
                </div>

                {tgCandidates.length === 0 ? (
                  <p className="text-xs text-zinc-400 py-4 leading-relaxed">
                    Click <strong className="text-zinc-200">Scan Bot Updates</strong> to list videos sent to your bot or posted in channels where your bot is an admin. Or paste any Telegram <code className="text-zinc-200">file_id</code> directly on the right.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {tgCandidates.map((cand) => {
                      const sizeMb = (cand.fileSizeBytes / (1024 * 1024)).toFixed(1);
                      const isPicked = tgFileId === cand.fileId;
                      return (
                        <div
                          key={`${cand.updateId}-${cand.fileId}`}
                          className={`p-3 rounded-xl border transition-colors space-y-2.5 ${
                            isPicked
                              ? 'bg-[#F47521]/10 border-[#F47521]'
                              : 'bg-[#0B0C10] border-white/[0.08]'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            {cand.thumbnailFileId ? (
                              <img
                                src={`/api/telegram/thumb/${encodeURIComponent(cand.thumbnailFileId)}`}
                                alt={cand.fileName}
                                referrerPolicy="no-referrer"
                                className="w-20 aspect-video object-cover rounded-md bg-zinc-900 border border-white/10 shrink-0"
                              />
                            ) : (
                              <div className="w-20 aspect-video rounded-md bg-[#14161D] border border-white/10 flex items-center justify-center text-zinc-500 shrink-0">
                                <Video className="w-4 h-4" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-white truncate">
                                {cand.fileName || cand.caption || 'Telegram Video'}
                              </p>
                              <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                                {cand.chatTitle}
                                {cand.detectedEpisode
                                  ? ` · Detected S${cand.detectedSeason || 1} E${cand.detectedEpisode}`
                                  : ''}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] font-mono text-zinc-400">
                                <span>{sizeMb} MB</span>
                                {cand.durationSeconds > 0 && (
                                  <span>{Math.round(cand.durationSeconds / 60)}m</span>
                                )}
                                {cand.width > 0 && cand.height > 0 && (
                                  <span>{cand.width}x{cand.height}</span>
                                )}
                                {cand.overBotApiLimit && (
                                  <span className="text-amber-300 font-sans font-semibold">
                                    Over 20 MB limit
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          {cand.caption && (
                            <p className="text-[11px] text-zinc-300 line-clamp-2">
                              {cand.caption}
                            </p>
                          )}
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setTgPreviewFileId((cur) =>
                                  cur === cand.fileId ? null : cand.fileId
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-zinc-200 cursor-pointer"
                            >
                              <Play className="w-3 h-3" />
                              <span>Preview</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handlePickTelegramCandidate(cand)}
                              className="px-3 py-1 rounded bg-[#F47521] hover:bg-[#FF8A3D] text-black text-[11px] font-bold cursor-pointer"
                            >
                              Select for Import
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Saved Imported Sources */}
              <div className="bg-[#14161D] border border-white/[0.08] rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-display font-bold text-white">
                    Published Episode Sources
                  </h3>
                  <span className="text-xs font-mono text-zinc-400">
                    {studioEpisodeSources.length}
                  </span>
                </div>

                {studioEpisodeSources.length === 0 ? (
                  <p className="text-xs text-zinc-400 py-3">
                    No Telegram episode videos published yet.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
                    {studioEpisodeSources.map((src) => (
                      <div
                        key={src.sourceId}
                        className="p-3 rounded-lg bg-[#0B0C10] border border-white/[0.08] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">
                            {src.animeTitle} · S{src.seasonNumber} E{src.episodeNumber}
                          </p>
                          <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                            {src.episodeTitle} · {src.telegramChatTitle}
                            {src.fileSizeBytes > 0
                              ? ` · ${(src.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`
                              : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setTgPreviewFileId((cur) =>
                                cur === src.telegramFileId ? null : src.telegramFileId
                              )
                            }
                            aria-label={`Preview ${src.animeTitle} episode ${src.episodeNumber}`}
                            className="p-1.5 rounded bg-white/5 hover:bg-white/10 text-zinc-200 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteStudioEpisodeSource(src.sourceId);
                              showToast('ok', `Removed source for ${src.animeTitle} Ep ${src.episodeNumber}.`);
                            }}
                            aria-label={`Delete source ${src.sourceId}`}
                            className="p-1.5 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Map Video to Anime Episode & Publish */}
            <div className="lg:col-span-7 space-y-6">
              {tgPreviewFileId && /^[a-zA-Z0-9_-]{10,220}$/.test(tgPreviewFileId) && (
                <div className="bg-[#14161D] border border-[#F47521]/40 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F47521]">
                      Telegram Stream Preview
                    </span>
                    <button
                      type="button"
                      onClick={() => setTgPreviewFileId(null)}
                      aria-label="Close video preview"
                      className="p-1 rounded text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <video
                    key={tgPreviewFileId}
                    src={`/api/telegram/stream/${encodeURIComponent(tgPreviewFileId)}`}
                    controls
                    playsInline
                    className="w-full aspect-video rounded-lg bg-black"
                  />
                </div>
              )}

              <form
                onSubmit={handleSaveTelegramSource}
                className="bg-[#14161D] border border-white/[0.08] rounded-xl p-6 space-y-5"
              >
                <div className="border-b border-white/[0.08] pb-4">
                  <h3 className="text-lg font-display font-bold text-white">
                    Map Telegram Video to Episode
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Pick the target anime and episode, verify the Telegram file_id, and publish for streaming on WatchWorkspace.
                  </p>
                </div>

                {/* Step 1: Pick Target Anime */}
                <div className="space-y-2.5">
                  <label className="text-xs font-semibold text-zinc-300 block">
                    1. Target Anime Series
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={tgAnimeQuery}
                        onChange={(e) => setTgAnimeQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleTelegramAnimeSearch(e);
                          }
                        }}
                        placeholder="Search anime title (e.g. Solo Leveling, One Piece)..."
                        className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0C10] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F47521]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={tgSearchingAnime}
                      onClick={(e) => void handleTelegramAnimeSearch(e)}
                      className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {tgSearchingAnime ? 'Searching...' : 'Find Anime'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[180px] overflow-y-auto pr-1">
                    {tgFilteredAnimeChoices.map((anime) => {
                      const selected = tgSelectedAnimeId === anime.id;
                      return (
                        <button
                          key={anime.id}
                          type="button"
                          onClick={() => void handleSelectTelegramAnime(anime)}
                          className={`flex items-center gap-2.5 p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                            selected
                              ? 'bg-[#F47521]/15 border-[#F47521]'
                              : 'bg-[#0B0C10] border-white/[0.06] hover:border-white/20'
                          }`}
                        >
                          <img
                            src={anime.posterUrl}
                            alt={anime.title}
                            referrerPolicy="no-referrer"
                            className="w-8 h-11 object-cover rounded shrink-0 bg-zinc-900"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">
                              {anime.title}
                            </p>
                            <p className="text-[11px] text-zinc-400 truncate">
                              {anime.episodes.length} eps · {anime.format}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: Episode Selection */}
                {tgSelectedAnime && (
                  <div className="space-y-3 p-3.5 rounded-xl bg-[#0B0C10] border border-white/[0.08]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F47521]">
                        Selected: {tgSelectedAnime.title}
                      </span>
                      {tgEnrichingAnime && (
                        <span className="text-[11px] text-zinc-400">Loading episodes...</span>
                      )}
                    </div>

                    {tgSelectedAnime.episodes.length > 0 && (
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-zinc-400 block">
                          Pick Existing Episode (auto-fills season, episode #, and ID)
                        </label>
                        <select
                          value={tgEpisodeId}
                          onChange={(e) => {
                            const picked = tgSelectedAnime.episodes.find(
                              (ep) => ep.id === e.target.value
                            );
                            if (picked) {
                              setTgEpisodeId(picked.id);
                              setTgSeasonNumber(picked.seasonNumber);
                              setTgEpisodeNumber(picked.episodeNumber);
                              setTgEpisodeTitle(picked.title);
                            }
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-[#14161D] border border-white/10 text-xs text-white focus:outline-none focus:border-[#F47521]"
                        >
                          {tgSelectedAnime.episodes.slice(0, 300).map((ep) => (
                            <option key={ep.id} value={ep.id}>
                              S{ep.seasonNumber} E{ep.episodeNumber} — {ep.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] text-zinc-400 block">Season</label>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={tgSeasonNumber}
                          onChange={(e) => {
                            const s = Math.max(1, Number(e.target.value) || 1);
                            setTgSeasonNumber(s);
                            const match = tgSelectedAnime.episodes.find(
                              (ep) => ep.seasonNumber === s && ep.episodeNumber === tgEpisodeNumber
                            );
                            setTgEpisodeId(
                              match?.id ||
                                (s === 1
                                  ? `${tgSelectedAnime.id}-e${tgEpisodeNumber}`
                                  : `${tgSelectedAnime.id}-s${s}-e${tgEpisodeNumber}`)
                            );
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-[#14161D] border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-[#F47521]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] text-zinc-400 block">Episode #</label>
                        <input
                          type="number"
                          min={1}
                          max={2000}
                          value={tgEpisodeNumber}
                          onChange={(e) => {
                            const epNum = Math.max(1, Number(e.target.value) || 1);
                            setTgEpisodeNumber(epNum);
                            const match = tgSelectedAnime.episodes.find(
                              (ep) => ep.seasonNumber === tgSeasonNumber && ep.episodeNumber === epNum
                            );
                            setTgEpisodeId(
                              match?.id ||
                                (tgSeasonNumber === 1
                                  ? `${tgSelectedAnime.id}-e${epNum}`
                                  : `${tgSelectedAnime.id}-s${tgSeasonNumber}-e${epNum}`)
                            );
                            if (match) setTgEpisodeTitle(match.title);
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-[#14161D] border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-[#F47521]"
                        />
                      </div>
                      <div className="col-span-2 space-y-1">
                        <label className="text-[11px] text-zinc-400 block">Episode Title</label>
                        <input
                          type="text"
                          maxLength={140}
                          value={tgEpisodeTitle}
                          onChange={(e) => setTgEpisodeTitle(e.target.value)}
                          placeholder={`Episode ${tgEpisodeNumber}`}
                          className="w-full px-3 py-2 rounded-lg bg-[#14161D] border border-white/10 text-xs text-white focus:outline-none focus:border-[#F47521]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 3: Telegram file_id */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-zinc-300">
                      3. Telegram Video <code className="text-zinc-400">file_id</code>
                    </label>
                    {tgFileVerified && (
                      <span className="text-[11px] font-semibold text-emerald-300">
                        Verified
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      required
                      maxLength={220}
                      value={tgFileId}
                      onChange={(e) => {
                        setTgFileId(e.target.value);
                        setTgFileVerified(false);
                      }}
                      placeholder="Select a post on the left or paste a Telegram video file_id..."
                      className="flex-1 min-w-[220px] px-3.5 py-2.5 rounded-lg bg-[#0B0C10] border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-[#F47521]"
                    />
                    <button
                      type="button"
                      disabled={tgVerifyingFile || !tgFileId.trim() || !tgStatus?.configured}
                      onClick={() => void handleVerifyTelegramFile()}
                      className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {tgVerifyingFile ? 'Verifying...' : 'Verify file_id'}
                    </button>
                    <button
                      type="button"
                      disabled={!/^[a-zA-Z0-9_-]{10,220}$/.test(tgFileId.trim())}
                      onClick={() => setTgPreviewFileId(tgFileId.trim())}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#0B0C10] hover:bg-white/5 border border-white/10 disabled:opacity-40 text-xs font-semibold text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 text-[#F47521]" />
                      <span>Preview</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTgFileId('');
                      setTgFileUniqueId('');
                      setTgFileName('');
                      setTgFileVerified(false);
                      setTgPreviewFileId(null);
                    }}
                    className="px-4 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 cursor-pointer"
                  >
                    Reset Video
                  </button>
                  <button
                    type="submit"
                    disabled={tgSavingSource || !tgSelectedAnime || !tgFileId.trim()}
                    className="px-5 py-2.5 rounded-lg bg-[#F47521] hover:bg-[#FF8A3D] disabled:opacity-50 text-black text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {tgSavingSource ? 'Publishing...' : 'Save & Publish Episode Source'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Broadcast Banner */}
      {activeTab === 'banner' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveBanner}
            className="lg:col-span-7 bg-[#14161D] border border-white/[0.08] rounded-xl p-6 space-y-5"
          >
            <div>
              <h2 className="text-lg font-display font-bold text-white">
                Site-Wide Broadcast Banner
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Display seasonal announcements, simulcast alerts, or maintenance notices across Animex.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300 block">
                Headline
              </label>
              <input
                type="text"
                maxLength={100}
                required
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
                placeholder="e.g. Fall Simulcast Lineup Live"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C10] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F47521]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300 block">
                Message (optional)
              </label>
              <textarea
                rows={3}
                maxLength={300}
                value={bannerMessage}
                onChange={(e) => setBannerMessage(e.target.value)}
                placeholder="New episodes air hourly after Japanese broadcast with official platform links."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C10] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F47521]"
              />
            </div>

            <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#0B0C10] border border-white/[0.08] cursor-pointer">
              <div>
                <p className="text-sm font-semibold text-white">Show Banner on Public Site</p>
                <p className="text-xs text-zinc-400">Toggle visibility for all visitors</p>
              </div>
              <input
                type="checkbox"
                checked={bannerActive}
                onChange={(e) => setBannerActive(e.target.checked)}
                className="w-4 h-4 accent-[#F47521]"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={savingBanner}
                onClick={() => void handleClearBanner()}
                className="px-4 py-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-semibold text-rose-300 cursor-pointer"
              >
                Delete Banner
              </button>
              <button
                type="submit"
                disabled={savingBanner}
                className="px-5 py-2.5 rounded-lg bg-[#F47521] hover:bg-[#FF8A3D] disabled:opacity-50 text-black text-xs font-bold cursor-pointer"
              >
                {savingBanner ? 'Saving...' : 'Publish Banner'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-5 bg-[#14161D] border border-white/[0.08] rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-display font-bold text-white">Live Preview</h3>
            {bannerTitle.trim() ? (
              <div className="rounded-xl bg-[#F47521]/12 border border-[#F47521]/35 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#F47521]">
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>{bannerTitle}</span>
                </div>
                {bannerMessage.trim() && (
                  <p className="text-xs text-zinc-200 leading-relaxed">{bannerMessage}</p>
                )}
                <p className="text-[11px] text-zinc-400 pt-1">
                  Status: {bannerActive ? 'Visible to all users' : 'Saved as draft (hidden)'}
                </p>
              </div>
            ) : (
              <p className="text-xs text-zinc-400">
                Enter a headline to preview how the Studio announcement appears at the top of Animex.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Community Moderation */}
      {activeTab === 'moderation' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-display font-bold text-white">
                Community Moderation
              </h2>
              <p className="text-xs text-zinc-400">
                Review and remove rule-breaking episode discussion posts and series reviews.
              </p>
            </div>
            <button
              type="button"
              disabled={modLoading}
              onClick={() => void loadModeration()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${modLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#14161D] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-display font-bold text-white">
                Recent Episode Comments ({modComments.length})
              </h3>
              {modComments.length === 0 ? (
                <p className="text-xs text-zinc-400 py-4">
                  {modLoading ? 'Loading comments...' : 'No episode comments found.'}
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                  {modComments.map((c) => (
                    <div
                      key={c.id}
                      className="p-3.5 rounded-lg bg-[#0B0C10] border border-white/[0.08] flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-white">{c.authorName}</span>
                          <span className="text-zinc-500 font-mono">{c.animeId}</span>
                          {c.isSpoiler && (
                            <span className="text-amber-400 font-medium">Spoiler</span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-300 leading-relaxed break-words">
                          {c.body}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteComment(c.id);
                          setModComments((prev) => prev.filter((item) => item.id !== c.id));
                          showToast('ok', 'Comment deleted.');
                        }}
                        aria-label="Delete comment"
                        className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-[#14161D] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-display font-bold text-white">
                Recent Series Reviews ({modRatings.length})
              </h3>
              {modRatings.length === 0 ? (
                <p className="text-xs text-zinc-400 py-4">
                  {modLoading ? 'Loading reviews...' : 'No series reviews found.'}
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                  {modRatings.map((r) => (
                    <div
                      key={r.id}
                      className="p-3.5 rounded-lg bg-[#0B0C10] border border-white/[0.08] flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-white">{r.userName}</span>
                          <span className="text-[#F47521] font-mono">{r.score}/5</span>
                          <span className="text-zinc-500 font-mono">{r.animeId}</span>
                        </div>
                        <p className="text-xs text-zinc-300 leading-relaxed break-words">
                          {r.review || 'Star rating only (no written review)'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteAnimeRating(r.id);
                          setModRatings((prev) => prev.filter((item) => item.id !== r.id));
                          showToast('ok', 'Review deleted.');
                        }}
                        aria-label="Delete review"
                        className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Admin Access Roster */}
      {activeTab === 'admins' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-[#14161D] border border-white/[0.08] rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-display font-bold text-white">
              Authorized Studio Admins
            </h2>
            <div className="p-3.5 rounded-xl bg-[#0B0C10] border border-[#F47521]/30 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">
                  {BOOTSTRAPPED_ADMIN_EMAIL}
                </span>
                <span className="text-[11px] font-semibold text-[#F47521]">
                  Primary Owner
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Bootstrapped administrator verified by Google email and protected from removal.
              </p>
            </div>

            {isBootstrappedAdmin ? (
              adminUsers.length === 0 ? (
                <p className="text-xs text-zinc-400">
                  No additional Studio admins added yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {adminUsers.map((adm) => {
                    const isPrimary =
                      adm.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
                    return (
                      <div
                        key={adm.uid}
                        className="p-3.5 rounded-xl bg-[#0B0C10] border border-white/[0.08] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {adm.email}
                          </p>
                          <p className="text-[11px] font-mono text-zinc-400 truncate">
                            UID: {adm.uid}
                          </p>
                        </div>
                        {!isPrimary && (
                          <button
                            type="button"
                            onClick={() => void removeAdminUser(adm.uid)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-xs font-semibold text-rose-300 shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Revoke</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              <p className="text-xs text-zinc-400">
                Full admin roster listing is restricted to the primary administrator account.
              </p>
            )}
          </div>

          <form
            onSubmit={handleAddAdmin}
            className="lg:col-span-6 bg-[#14161D] border border-white/[0.08] rounded-xl p-6 space-y-4"
          >
            <div>
              <h2 className="text-lg font-display font-bold text-white">
                Grant Studio Admin Access
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Ask the user to sign in with Google and copy their Account UID from the Profile modal.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300 block">
                Google Account Email
              </label>
              <input
                type="email"
                required
                maxLength={120}
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="teammate@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C10] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F47521]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300 block">
                Firebase Account UID
              </label>
              <input
                type="text"
                required
                maxLength={128}
                value={newAdminUid}
                onChange={(e) => setNewAdminUid(e.target.value)}
                placeholder="Paste Firebase UID"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C10] border border-white/10 text-sm font-mono text-white focus:outline-none focus:border-[#F47521]"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingAdmin}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F47521] hover:bg-[#FF8A3D] disabled:opacity-50 text-black text-xs font-bold cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{savingAdmin ? 'Granting...' : 'Add Admin'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
