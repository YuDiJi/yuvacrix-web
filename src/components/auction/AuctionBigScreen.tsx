"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  Clock,
  Gavel,
  Radio,
  Search,
  TrendingUp,
  Trophy,
  Users,
  X,
} from "lucide-react";

import type { AuctionStreamStatus } from "@/hooks/useAuctionStream";
import {
  formatAuctionCurrency,
  formatSportSummaryEntries,
} from "@/lib/auction-format";
import { useLazyGetAuctionPlayerBidsQuery } from "@/store/api/auctionApi";
import {
  AUCTION_PLAYER_STATUSES,
  AUCTION_SCREEN_SCENES,
  AUCTION_STATUSES,
  type AuctionPlayer,
  type AuctionPlayerStatus,
  type AuctionScreenPayload,
  type AuctionScreenScene,
} from "@/types/auction";
import { AuctionRandomizerOverlay } from "./AuctionRandomizerOverlay";

export interface AuctionBigScreenProps {
  payload: AuctionScreenPayload;
  connectionState?: AuctionStreamStatus | "completed";
}

type ViewerTab = "LIVE" | "PLAYERS" | "TEAMS" | "TOP_BUYS" | "RESULTS";

const PLAYER_FILTERS: Array<{ id: "ALL" | AuctionPlayerStatus; label: string }> = [
  { id: "SOLD", label: "Sold" },
  { id: "UNSOLD", label: "Unsold" },
  { id: "PARKED", label: "Parked" },
  { id: "AVAILABLE", label: "Upcoming" },
  { id: "ALL", label: "All" },
];

function resolveEffectiveScene(
  payload: AuctionScreenPayload,
): AuctionScreenScene {
  const active = payload.auction.screenState.activeScene;
  if (active !== AUCTION_SCREEN_SCENES.AUTO) {
    return active;
  }
  if (payload.auction.currentLot && payload.currentLotPlayer) {
    return AUCTION_SCREEN_SCENES.PLAYER_CARD;
  }
  if (payload.auction.status === AUCTION_STATUSES.COMPLETED) {
    return AUCTION_SCREEN_SCENES.RESULTS;
  }
  return AUCTION_SCREEN_SCENES.TEAM_PURSES;
}

function sceneToTab(scene: AuctionScreenScene): ViewerTab {
  switch (scene) {
    case AUCTION_SCREEN_SCENES.TEAM_PURSES:
    case AUCTION_SCREEN_SCENES.TEAM_SQUAD:
      return "TEAMS";
    case AUCTION_SCREEN_SCENES.TOP_BUYS:
      return "TOP_BUYS";
    case AUCTION_SCREEN_SCENES.RESULTS:
      return "RESULTS";
    case AUCTION_SCREEN_SCENES.PLAYER_CARD:
    default:
      return "LIVE";
  }
}

function formatCountdown(pauseEndsAt: string | null, nowMs: number): string {
  if (!pauseEndsAt) return "";
  const diffSec = Math.max(
    0,
    Math.floor((new Date(pauseEndsAt).getTime() - nowMs) / 1000),
  );
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function AuctionBigScreen({
  payload,
  connectionState = "connected",
}: AuctionBigScreenProps) {
  const {
    auction,
    currentLotPlayer,
    currentLotStats,
    teams,
    topBuys,
    recentBids,
    poolSummary,
    playerBidSummaries,
  } = payload;
  const { screenState, currentLot } = auction;
  const allPlayers = useMemo(
    () => payload.players ?? topBuys,
    [payload.players, topBuys],
  );

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [followLive, setFollowLive] = useState(true);
  const [localTab, setLocalTab] = useState<ViewerTab>("LIVE");
  const [playerFilter, setPlayerFilter] = useState<"ALL" | AuctionPlayerStatus>(
    "SOLD",
  );
  const [playerSearch, setPlayerSearch] = useState("");
  const [inspectedTeamId, setInspectedTeamId] = useState<string | null>(null);
  const [inspectedPlayer, setInspectedPlayer] = useState<AuctionPlayer | null>(
    null,
  );
  const [activeDrawKey, setActiveDrawKey] = useState<string | null>(null);
  const seenDrawKeyRef = useRef<string | null>(
    auction.lastDraw?.drawnAt ?? null,
  );

  const [fetchPlayerBids, { data: playerBidsDetail, isFetching: isLoadingBids }] =
    useLazyGetAuctionPlayerBidsQuery();

  useEffect(() => {
    if (
      auction.status !== AUCTION_STATUSES.PAUSED ||
      !screenState.pauseEndsAt
    ) {
      return;
    }
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [auction.status, screenState.pauseEndsAt]);

  // Synchronized Randomizer animation on Big Screen
  useEffect(() => {
    const draw = auction.lastDraw;
    if (!draw || draw.mode !== "RANDOM") return;
    if (draw.drawnAt === seenDrawKeyRef.current) return;
    seenDrawKeyRef.current = draw.drawnAt;
    if (currentLotPlayer && currentLotPlayer.id === draw.auctionPlayerId) {
      setActiveDrawKey(draw.drawnAt);
    }
  }, [auction.lastDraw, currentLotPlayer]);

  const teamMap = useMemo(
    () => new Map(teams.map((t) => [t.id, t])),
    [teams],
  );

  const soldByTeam = useMemo(() => {
    const map = new Map<string, AuctionPlayer[]>();
    for (const p of allPlayers) {
      if (p.status === AUCTION_PLAYER_STATUSES.SOLD && p.soldToTeamId) {
        const list = map.get(p.soldToTeamId) ?? [];
        list.push(p);
        map.set(p.soldToTeamId, list);
      }
    }
    return map;
  }, [allPlayers]);

  const effectiveScene = resolveEffectiveScene(payload);
  const activeTab: ViewerTab = followLive ? sceneToTab(effectiveScene) : localTab;

  const leadingTeam = currentLot?.highestBidderTeamId
    ? (teamMap.get(currentLot.highestBidderTeamId) ?? null)
    : null;
  const spotlightTeam =
    (screenState.spotlightTeamId
      ? teamMap.get(screenState.spotlightTeamId)
      : null) ??
    teams[0] ??
    null;

  const inspectedTeam = inspectedTeamId
    ? (teamMap.get(inspectedTeamId) ?? null)
    : null;

  const totalSpent = useMemo(
    () =>
      teams.reduce(
        (sum, t) => sum + Math.max(0, t.startingPurse - t.remainingPurse),
        0,
      ),
    [teams],
  );

  const filteredPlayers = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    return allPlayers.filter((p) => {
      const matchesStatus = playerFilter === "ALL" || p.status === playerFilter;
      const matchesQuery =
        !q || p.playerNameSnapshot.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [allPlayers, playerFilter, playerSearch]);

  const availableCandidates = useMemo(
    () =>
      allPlayers.filter((p) => p.status === AUCTION_PLAYER_STATUSES.AVAILABLE),
    [allPlayers],
  );

  // Derive current lot bidding insights (fallback to recentBids if stats absent)
  const liveInsights = useMemo(() => {
    if (currentLotStats) {
      return {
        totalBids: currentLotStats.totalBids,
        uniqueBiddingTeamCount: currentLotStats.uniqueBiddingTeamCount,
        biddingTeamIds: currentLotStats.biddingTeamIds,
        priceMultiplier: currentLotStats.priceMultiplier,
        lotBids: currentLotStats.lotBids,
      };
    }
    const playerBids = currentLotPlayer
      ? recentBids.filter(
          (b) =>
            b.auctionPlayerId === currentLotPlayer.id &&
            b.actionType === "BID" &&
            b.auctionTeamId,
        )
      : [];
    const uniqueTeamIds = Array.from(
      new Set(
        playerBids
          .map((b) => b.auctionTeamId)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    const mult =
      currentLotPlayer &&
      currentLot &&
      currentLotPlayer.basePrice > 0 &&
      currentLot.currentBidAmount > 0
        ? Math.round(
            (currentLot.currentBidAmount / currentLotPlayer.basePrice) * 10,
          ) / 10
        : 0;
    return {
      totalBids: playerBids.length,
      uniqueBiddingTeamCount: uniqueTeamIds.length,
      biddingTeamIds: uniqueTeamIds,
      priceMultiplier: mult,
      lotBids: playerBids,
    };
  }, [currentLotStats, currentLotPlayer, currentLot, recentBids]);

  function openTab(tab: ViewerTab) {
    setFollowLive(false);
    setLocalTab(tab);
  }

  function returnToLive() {
    setFollowLive(true);
  }

  function openPlayerDetail(player: AuctionPlayer) {
    setInspectedPlayer(player);
    void fetchPlayerBids({ auctionId: auction.id, auctionPlayerId: player.id });
  }

  const inspectedSummary = inspectedPlayer
    ? (playerBidsDetail?.player.id === inspectedPlayer.id
        ? playerBidsDetail.summary
        : playerBidSummaries?.[inspectedPlayer.id] ?? null)
    : null;

  const inspectedBids =
    inspectedPlayer && playerBidsDetail?.player.id === inspectedPlayer.id
      ? playerBidsDetail.bids.filter((b) => b.actionType === "BID")
      : [];

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100">
      {/* Top Broadcast Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#111827]/95 backdrop-blur">
        <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  <Radio size={11} />
                  {followLive
                    ? `ON AIR · ${effectiveScene.replace(/_/g, " ")}`
                    : "Browsing View"}
                </span>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold uppercase text-slate-300">
                  {auction.sportType}
                </span>
                <span className="text-[11px] text-slate-400">
                  {connectionState === "connected" ? "Live SSE" : connectionState}
                </span>
              </div>
              <h1 className="mt-1 truncate text-lg font-black tracking-tight text-white sm:text-2xl">
                {auction.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-300">
              <div className="rounded-xl bg-white/5 px-3 py-1.5">
                Sold:{" "}
                <strong className="text-white">
                  {poolSummary.sold}/{poolSummary.total}
                </strong>
              </div>
              <div className="rounded-xl bg-white/5 px-3 py-1.5">
                Left:{" "}
                <strong className="text-white">{poolSummary.available}</strong>
              </div>
              <div className="rounded-xl bg-white/5 px-3 py-1.5">
                Unsold:{" "}
                <strong className="text-white">
                  {poolSummary.unsold + poolSummary.parked}
                </strong>
              </div>
            </div>
          </div>

          {/* Interactive Viewer Navigation Bar */}
          <nav
            aria-label="Big screen views"
            className="mt-3 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide"
          >
            {(
              [
                { id: "LIVE", label: "Live Auction" },
                { id: "PLAYERS", label: `Players (${poolSummary.total})` },
                { id: "TEAMS", label: `Teams & Squads (${teams.length})` },
                { id: "TOP_BUYS", label: "Top Buys" },
                { id: "RESULTS", label: "Results" },
              ] as Array<{ id: ViewerTab; label: string }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => openTab(tab.id)}
                  className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-lime-400 text-[#0B1120]"
                      : "bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}

            {!followLive && (
              <button
                type="button"
                onClick={returnToLive}
                className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                {currentLotPlayer
                  ? `Live: ${currentLotPlayer.playerNameSnapshot} — Return`
                  : "Follow Live"}
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Pause Banner */}
      {auction.status === AUCTION_STATUSES.PAUSED && (
        <div className="border-b border-amber-400/30 bg-amber-500/15 px-4 py-2.5 sm:px-6">
          <div className="mx-auto flex max-w-[1440px] items-center justify-center gap-3 text-sm font-bold text-amber-200">
            <Clock size={16} />
            <span>Auction Paused</span>
            {screenState.pauseEndsAt && (
              <span className="rounded-lg bg-amber-400/20 px-2.5 py-0.5 font-mono text-amber-100">
                Resumes in {formatCountdown(screenState.pauseEndsAt, nowMs)}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-6">
        {/* LIVE PLAYER-CENTRIC DASHBOARD */}
        {activeTab === "LIVE" && (
          <div className="grid gap-4 xl:grid-cols-12 xl:items-start">
            {/* Center Hero (Shown first on mobile, center 6 cols on laptop/TV) */}
            <div className="order-1 space-y-4 xl:order-2 xl:col-span-6">
              {activeDrawKey && currentLotPlayer ? (
                <AuctionRandomizerOverlay
                  candidates={[...availableCandidates, currentLotPlayer]}
                  winner={currentLotPlayer}
                  triggerKey={activeDrawKey}
                  variant="dark"
                  onComplete={() => setActiveDrawKey(null)}
                />
              ) : currentLot && currentLotPlayer ? (
                <div className="rounded-3xl border border-white/10 bg-gradient-to-b from-[#1A2540] to-[#131C30] p-5 shadow-2xl sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-400/15 px-3 py-1 text-xs font-black uppercase tracking-widest text-lime-300">
                      <Gavel size={13} />
                      On The Block · Round {currentLotPlayer.roundNumber}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">
                      {poolSummary.available} remaining in pool
                    </span>
                  </div>

                  {/* Player Avatar + Name + Badges */}
                  <div className="mt-5 flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
                    <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl border border-white/15 bg-white/10 text-3xl font-black text-lime-300 sm:h-28 sm:w-28">
                      {currentLotPlayer.playerNameSnapshot
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
                        {currentLotPlayer.playerNameSnapshot}
                      </h2>
                      <div className="mt-2.5 flex flex-wrap justify-center gap-1.5 sm:justify-start">
                        <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-200">
                          Base{" "}
                          {formatAuctionCurrency(currentLotPlayer.basePrice)}
                        </span>
                        {currentLotPlayer.category && (
                          <span className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-200">
                            {currentLotPlayer.category}
                          </span>
                        )}
                        {currentLotPlayer.badge && (
                          <span className="rounded-full bg-lime-400/20 px-3 py-1 text-xs font-bold text-lime-300">
                            {currentLotPlayer.badge}
                          </span>
                        )}
                        {formatSportSummaryEntries(
                          currentLotPlayer.sportSummarySnapshot,
                        ).map((chip) => (
                          <span
                            key={chip}
                            className="rounded-full bg-sky-500/20 px-3 py-1 text-xs font-semibold text-sky-200"
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Hero Live Bid */}
                  <div className="mt-6 rounded-2xl border border-white/10 bg-[#0B1120]/90 p-5 text-center sm:p-6">
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                      Current Live Bid
                    </p>
                    <p className="mt-1.5 font-mono text-4xl font-black tracking-tight text-lime-400 sm:text-6xl">
                      {formatAuctionCurrency(currentLot.currentBidAmount)}
                    </p>
                    {leadingTeam ? (
                      <div
                        className="mt-4 inline-flex items-center gap-2 rounded-full px-5 py-1.5 text-sm font-black text-white shadow-lg"
                        style={{ backgroundColor: leadingTeam.primaryColor }}
                      >
                        {leadingTeam.name} holds the bid
                      </div>
                    ) : (
                      <p className="mt-3 text-xs font-semibold text-slate-400">
                        Awaiting opening bid
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-3xl border border-white/10 bg-[#151E32] p-8 text-center">
                  <p className="text-xs font-bold uppercase tracking-widest text-lime-400">
                    {auction.status === AUCTION_STATUSES.COMPLETED
                      ? "Auction Complete"
                      : "Waiting For Next Player"}
                  </p>
                  <h2 className="mt-2 text-2xl font-black text-white">
                    {auction.status === AUCTION_STATUSES.COMPLETED
                      ? "Check Results & Final Squads"
                      : "Next player will appear here shortly"}
                  </h2>
                  <p className="mt-2 text-xs text-slate-400">
                    Browse sold players, unsold players, and team wallets using
                    the tabs above.
                  </p>
                </div>
              )}

              {/* Quick Preview of Recently Sold */}
              {payload.recentlySold && payload.recentlySold.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-[#151E32] p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">
                      Latest Sales
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setPlayerFilter("SOLD");
                        openTab("PLAYERS");
                      }}
                      className="text-xs font-bold text-lime-300 hover:underline"
                    >
                      View all sold →
                    </button>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {payload.recentlySold.slice(0, 4).map((item) => (
                      <button
                        key={item.player.id}
                        type="button"
                        onClick={() => openPlayerDetail(item.player)}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2 text-left transition hover:bg-white/10"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">
                            {item.player.playerNameSnapshot}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">
                            {item.teamName ?? "Team"}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-black text-lime-300">
                          {formatAuctionCurrency(item.soldPrice)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Left Rail: Surrounding Team Wallets & Players Won */}
            <aside className="order-3 space-y-3 xl:order-1 xl:col-span-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-300">
                  <Users size={14} className="text-lime-400" />
                  Team Wallets
                </h3>
                <span className="text-[11px] text-slate-400">
                  Tap for squad
                </span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-1">
                {teams.map((team) => {
                  const ratio =
                    team.startingPurse > 0
                      ? Math.max(
                          4,
                          Math.round(
                            (team.remainingPurse / team.startingPurse) * 100,
                          ),
                        )
                      : 0;
                  const won = soldByTeam.get(team.id) ?? [];
                  const isLeading = leadingTeam?.id === team.id;

                  return (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => setInspectedTeamId(team.id)}
                      className={`w-full rounded-2xl border p-3.5 text-left transition hover:bg-[#1D2842] ${
                        isLeading
                          ? "border-lime-400/70 bg-[#1B2640]"
                          : "border-white/10 bg-[#151E32]"
                      }`}
                      style={{ borderLeft: `4px solid ${team.primaryColor}` }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-black text-white">
                          {team.name}
                        </span>
                        <span className="shrink-0 text-[11px] font-semibold text-slate-400">
                          {team.boughtCount}/{auction.config.maxAuctionPlayers}
                          +C
                        </span>
                      </div>

                      <div className="mt-2 flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-mono text-base font-black text-white">
                          {formatAuctionCurrency(team.remainingPurse)}
                        </span>
                        {screenState.showMaxBid && (
                          <span className="text-[11px] text-slate-300">
                            Max{" "}
                            <strong className="text-lime-300">
                              {formatAuctionCurrency(team.maxBid)}
                            </strong>
                          </span>
                        )}
                      </div>

                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${ratio}%`,
                            backgroundColor: team.primaryColor,
                          }}
                        />
                      </div>

                      {won.length > 0 && (
                        <p className="mt-2 truncate text-[11px] text-slate-400">
                          Won: {won.map((w) => w.playerNameSnapshot).join(", ")}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right Rail: Player-Specific Auction Insights & Bid Trail */}
            <aside className="order-2 space-y-3 xl:order-3 xl:col-span-3">
              <div className="rounded-2xl border border-white/10 bg-[#151E32] p-4">
                <h3 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-300">
                  <TrendingUp size={14} className="text-lime-400" />
                  Player Auction Insights
                </h3>

                {currentLotPlayer ? (
                  <div className="mt-3 space-y-3">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-white/5 p-2.5">
                        <p className="text-[10px] font-bold uppercase text-slate-400">
                          Teams Bid
                        </p>
                        <p className="mt-0.5 font-mono text-lg font-black text-white">
                          {liveInsights.uniqueBiddingTeamCount}
                          <span className="text-xs text-slate-400">
                            /{teams.length}
                          </span>
                        </p>
                      </div>
                      <div className="rounded-xl bg-white/5 p-2.5">
                        <p className="text-[10px] font-bold uppercase text-slate-400">
                          Total Bids
                        </p>
                        <p className="mt-0.5 font-mono text-lg font-black text-white">
                          {liveInsights.totalBids}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white/5 p-2.5">
                        <p className="text-[10px] font-bold uppercase text-slate-400">
                          Price Lift
                        </p>
                        <p className="mt-0.5 font-mono text-lg font-black text-lime-300">
                          {liveInsights.priceMultiplier > 0
                            ? `${liveInsights.priceMultiplier}×`
                            : "—"}
                        </p>
                      </div>
                    </div>

                    {/* Visual chips of captains/teams who bid */}
                    {liveInsights.biddingTeamIds.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-[10px] font-bold uppercase text-slate-400">
                          Captains / Teams Participated
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {liveInsights.biddingTeamIds.map((teamId) => {
                            const t = teamMap.get(teamId);
                            if (!t) return null;
                            return (
                              <span
                                key={teamId}
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                                style={{ backgroundColor: t.primaryColor }}
                              >
                                {t.shortName ?? t.name}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Bid Trail */}
                    {screenState.showBidHistory && (
                      <div className="border-t border-white/10 pt-3">
                        <p className="mb-2 text-[10px] font-bold uppercase text-slate-400">
                          Live Bid Trail
                        </p>
                        <div className="max-h-60 space-y-1.5 overflow-y-auto">
                          {liveInsights.lotBids.slice(0, 12).map((bid) => {
                            const bidTeam = bid.auctionTeamId
                              ? teamMap.get(bid.auctionTeamId)
                              : null;
                            return (
                              <div
                                key={bid.id}
                                className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-xs"
                              >
                                <span className="truncate font-bold text-white">
                                  {bidTeam?.name ?? bid.actionType}
                                </span>
                                <span className="shrink-0 font-mono font-bold text-lime-300">
                                  {formatAuctionCurrency(bid.amount)}
                                </span>
                              </div>
                            );
                          })}
                          {liveInsights.lotBids.length === 0 && (
                            <p className="text-xs text-slate-400">
                              No bids placed on this player yet.
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-slate-400">
                    Stats appear here when a player is on the block. Tap any
                    player in the Players tab to inspect past bidding.
                  </p>
                )}
              </div>
            </aside>
          </div>
        )}

        {/* INTERACTIVE PLAYERS DIRECTORY (Sold / Unsold / Parked / Upcoming / All) */}
        {activeTab === "PLAYERS" && (
          <div className="rounded-3xl border border-white/10 bg-[#151E32] p-4 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-1.5">
                {PLAYER_FILTERS.map((f) => {
                  const count =
                    f.id === "ALL"
                      ? allPlayers.length
                      : allPlayers.filter((p) => p.status === f.id).length;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setPlayerFilter(f.id)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        playerFilter === f.id
                          ? "bg-lime-400 text-[#0B1120]"
                          : "bg-white/5 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      {f.label} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B1120] px-3 py-2">
                <Search size={14} className="text-slate-400" />
                <input
                  type="search"
                  value={playerSearch}
                  onChange={(e) => setPlayerSearch(e.target.value)}
                  placeholder="Search players..."
                  className="w-full min-w-0 bg-transparent text-xs text-white outline-none sm:w-52"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredPlayers.map((player) => {
                const buyer = player.soldToTeamId
                  ? teamMap.get(player.soldToTeamId)
                  : null;
                const summary = playerBidSummaries?.[player.id];
                return (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => openPlayerDetail(player)}
                    className="rounded-2xl border border-white/10 bg-white/5 p-4 text-left transition hover:border-lime-400/50 hover:bg-white/10"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-black text-white">
                          {player.playerNameSnapshot}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Base {formatAuctionCurrency(player.basePrice)}
                          {player.category ? ` · ${player.category}` : ""}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          player.status === "SOLD"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : player.status === "UNSOLD"
                              ? "bg-red-500/20 text-red-300"
                              : player.status === "IN_AUCTION"
                                ? "bg-lime-400/20 text-lime-300"
                                : "bg-white/10 text-slate-300"
                        }`}
                      >
                        {player.status}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
                      <span className="truncate text-slate-300">
                        {player.status === AUCTION_PLAYER_STATUSES.SOLD && buyer
                          ? `Sold to ${buyer.name}`
                          : summary && summary.uniqueBiddingTeamCount > 0
                            ? `${summary.uniqueBiddingTeamCount} team(s) bid`
                            : "Tap for details"}
                      </span>
                      <span className="shrink-0 font-mono font-black text-lime-300">
                        {player.status === AUCTION_PLAYER_STATUSES.SOLD &&
                        player.soldPrice !== null
                          ? formatAuctionCurrency(player.soldPrice)
                          : summary && summary.totalBids > 0
                            ? `${summary.totalBids} bids`
                            : "—"}
                      </span>
                    </div>
                  </button>
                );
              })}
              {filteredPlayers.length === 0 && (
                <p className="col-span-full py-8 text-center text-sm text-slate-400">
                  No players found in this category.
                </p>
              )}
            </div>
          </div>
        )}

        {/* TEAMS & SQUADS VIEW */}
        {activeTab === "TEAMS" && (
          <div className="space-y-4">
            {spotlightTeam && followLive && effectiveScene === AUCTION_SCREEN_SCENES.TEAM_SQUAD ? (
              <div className="rounded-3xl border border-white/10 bg-[#151E32] p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-lime-400">
                      Team Squad Spotlight
                    </p>
                    <h2 className="mt-1 text-3xl font-black text-white">
                      {spotlightTeam.name}
                    </h2>
                    <p className="mt-1 text-sm text-slate-300">
                      {spotlightTeam.boughtCount} of{" "}
                      {auction.config.maxAuctionPlayers} auction picks (+1
                      Captain)
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs uppercase text-slate-400">
                      Purse Left
                    </p>
                    <p className="font-mono text-2xl font-black text-lime-400">
                      {formatAuctionCurrency(spotlightTeam.remainingPurse)}
                    </p>
                  </div>
                </div>

                <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(soldByTeam.get(spotlightTeam.id) ?? []).map((player) => (
                    <button
                      key={player.id}
                      type="button"
                      onClick={() => openPlayerDetail(player)}
                      className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3 text-left hover:bg-white/10"
                    >
                      <span className="font-bold text-white">
                        {player.playerNameSnapshot}
                      </span>
                      <span className="font-mono text-sm font-bold text-lime-300">
                        {formatAuctionCurrency(player.soldPrice ?? 0)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {teams.map((team) => {
                  const spent = Math.max(
                    0,
                    team.startingPurse - team.remainingPurse,
                  );
                  const ratio =
                    team.startingPurse > 0
                      ? Math.max(
                          4,
                          Math.round(
                            (team.remainingPurse / team.startingPurse) * 100,
                          ),
                        )
                      : 0;
                  const squad = soldByTeam.get(team.id) ?? [];

                  return (
                    <div
                      key={team.id}
                      className="rounded-3xl border border-white/10 bg-[#151E32] p-5"
                      style={{ borderTop: `4px solid ${team.primaryColor}` }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-xl font-black text-white">
                            {team.name}
                          </h3>
                          <p className="text-xs text-slate-400">
                            {team.boughtCount} bought + 1 Captain ·{" "}
                            {team.remainingMinSlots > 0
                              ? `needs ${team.remainingMinSlots} min`
                              : "min squad met"}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-bold uppercase text-slate-400">
                            Remaining Wallet
                          </p>
                          <p className="font-mono text-xl font-black text-lime-400">
                            {formatAuctionCurrency(team.remainingPurse)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${ratio}%`,
                            backgroundColor: team.primaryColor,
                          }}
                        />
                      </div>

                      <div className="mt-2.5 flex flex-wrap justify-between gap-2 text-xs text-slate-300">
                        <span>Spent: {formatAuctionCurrency(spent)}</span>
                        {screenState.showMaxBid && (
                          <span>
                            Max Bid:{" "}
                            <strong className="text-lime-300">
                              {formatAuctionCurrency(team.maxBid)}
                            </strong>
                          </span>
                        )}
                      </div>

                      <div className="mt-4 border-t border-white/10 pt-3">
                        <p className="mb-2 text-[11px] font-bold uppercase text-slate-400">
                          Players Won ({squad.length})
                        </p>
                        {squad.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            No auction picks won yet.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {squad.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => openPlayerDetail(p)}
                                className="flex w-full items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-left text-xs hover:bg-white/10"
                              >
                                <span className="truncate font-bold text-white">
                                  {p.playerNameSnapshot}
                                </span>
                                <span className="shrink-0 font-mono font-bold text-lime-300">
                                  {formatAuctionCurrency(p.soldPrice ?? 0)}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TOP BUYS */}
        {activeTab === "TOP_BUYS" && (
          <div className="rounded-3xl border border-white/10 bg-[#151E32] p-5 sm:p-8">
            <h2 className="flex items-center gap-2 text-xl font-black uppercase tracking-wider text-white">
              <Award size={20} className="text-lime-400" />
              Top Buys
            </h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {topBuys.map((player, index) => {
                const winner = player.soldToTeamId
                  ? teamMap.get(player.soldToTeamId)
                  : null;
                return (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => openPlayerDetail(player)}
                    className="flex items-center justify-between rounded-2xl bg-white/5 px-5 py-4 text-left transition hover:bg-white/10"
                  >
                    <div>
                      <span className="text-xs font-bold text-lime-400">
                        NO. {index + 1}
                      </span>
                      <p className="text-lg font-black text-white">
                        {player.playerNameSnapshot}
                      </p>
                      <p className="text-xs text-slate-300">
                        {winner?.name ?? "Sold"}
                      </p>
                    </div>
                    <span className="font-mono text-xl font-black text-lime-300">
                      {formatAuctionCurrency(player.soldPrice ?? 0)}
                    </span>
                  </button>
                );
              })}
              {topBuys.length === 0 && (
                <p className="text-sm text-slate-400">No players sold yet.</p>
              )}
            </div>
          </div>
        )}

        {/* RESULTS */}
        {activeTab === "RESULTS" && (
          <div className="space-y-6 rounded-3xl border border-white/10 bg-[#151E32] p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="flex items-center gap-2 text-2xl font-black uppercase tracking-wider text-white">
                <Trophy size={22} className="text-lime-400" />
                Final Results
              </h2>
              <div className="flex flex-wrap gap-2 text-xs">
                <div className="rounded-xl bg-white/5 px-3.5 py-2">
                  Players Sold:{" "}
                  <strong className="text-white">{poolSummary.sold}</strong>
                </div>
                <div className="rounded-xl bg-white/5 px-3.5 py-2">
                  Total Spend:{" "}
                  <strong className="text-lime-300">
                    {formatAuctionCurrency(totalSpent)}
                  </strong>
                </div>
                <div className="rounded-xl bg-white/5 px-3.5 py-2">
                  Teams: <strong className="text-white">{teams.length}</strong>
                </div>
              </div>
            </div>

            {topBuys[0] && (
              <div className="rounded-2xl border border-lime-400/30 bg-lime-400/10 p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-lime-300">
                  Most Valuable Buy
                </p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-2xl font-black text-white">
                    {topBuys[0].playerNameSnapshot}
                  </span>
                  <span className="font-mono text-2xl font-black text-lime-300">
                    {formatAuctionCurrency(topBuys[0].soldPrice ?? 0)}
                  </span>
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {teams.map((team) => (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => setInspectedTeamId(team.id)}
                  className="rounded-2xl bg-white/5 p-4 text-left text-sm transition hover:bg-white/10"
                >
                  <div className="flex items-center gap-2 font-black text-white">
                    <Users size={15} style={{ color: team.primaryColor }} />
                    {team.name}
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    {team.boughtCount} bought + 1 Captain · Purse Left{" "}
                    {formatAuctionCurrency(team.remainingPurse)}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Team Squad Drawer / Modal */}
      {inspectedTeam && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${inspectedTeam.name} squad`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
          onClick={() => setInspectedTeamId(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-white/15 bg-[#151E32] p-5 sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-lime-400">
                  Team Squad &amp; Wallet
                </p>
                <h3 className="mt-0.5 text-2xl font-black text-white">
                  {inspectedTeam.name}
                </h3>
                <p className="mt-1 text-xs text-slate-300">
                  Wallet {formatAuctionCurrency(inspectedTeam.remainingPurse)} /{" "}
                  {formatAuctionCurrency(inspectedTeam.startingPurse)} · Max Bid{" "}
                  <strong className="text-lime-300">
                    {formatAuctionCurrency(inspectedTeam.maxBid)}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                aria-label="Close squad drawer"
                onClick={() => setInspectedTeamId(null)}
                className="rounded-xl bg-white/10 p-2 text-slate-300 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {(soldByTeam.get(inspectedTeam.id) ?? []).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setInspectedTeamId(null);
                    openPlayerDetail(p);
                  }}
                  className="flex w-full items-center justify-between rounded-xl bg-white/5 px-3.5 py-2.5 text-left text-xs hover:bg-white/10"
                >
                  <span className="font-bold text-white">
                    {p.playerNameSnapshot}
                  </span>
                  <span className="font-mono font-bold text-lime-300">
                    {formatAuctionCurrency(p.soldPrice ?? 0)}
                  </span>
                </button>
              ))}
              {(soldByTeam.get(inspectedTeam.id) ?? []).length === 0 && (
                <p className="py-4 text-center text-xs text-slate-400">
                  No players won yet.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Player Auction Detail Drawer / Modal */}
      {inspectedPlayer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${inspectedPlayer.playerNameSnapshot} auction details`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
          onClick={() => setInspectedPlayer(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-white/15 bg-[#151E32] p-5 sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-block rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-lime-300">
                  {inspectedPlayer.status} · Round {inspectedPlayer.roundNumber}
                </span>
                <h3 className="mt-1 text-2xl font-black text-white">
                  {inspectedPlayer.playerNameSnapshot}
                </h3>
                <p className="mt-0.5 text-xs text-slate-300">
                  Base Price {formatAuctionCurrency(inspectedPlayer.basePrice)}
                  {inspectedPlayer.soldPrice !== null &&
                  inspectedPlayer.soldToTeamId
                    ? ` · Sold to ${teamMap.get(inspectedPlayer.soldToTeamId)?.name ?? "Team"} for ${formatAuctionCurrency(inspectedPlayer.soldPrice)}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close player details"
                onClick={() => setInspectedPlayer(null)}
                className="rounded-xl bg-white/10 p-2 text-slate-300 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            {/* Summary KPIs */}
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-white/5 p-3">
                <p className="text-[10px] font-bold uppercase text-slate-400">
                  Teams Bid
                </p>
                <p className="mt-0.5 font-mono text-lg font-black text-white">
                  {inspectedSummary?.uniqueBiddingTeamCount ?? 0}
                </p>
              </div>
              <div className="rounded-xl bg-white/5 p-3">
                <p className="text-[10px] font-bold uppercase text-slate-400">
                  Total Bids
                </p>
                <p className="mt-0.5 font-mono text-lg font-black text-white">
                  {inspectedSummary?.totalBids ?? 0}
                </p>
              </div>
              <div className="rounded-xl bg-white/5 p-3">
                <p className="text-[10px] font-bold uppercase text-slate-400">
                  Multiplier
                </p>
                <p className="mt-0.5 font-mono text-lg font-black text-lime-300">
                  {inspectedSummary && inspectedSummary.priceMultiplier > 0
                    ? `${inspectedSummary.priceMultiplier}×`
                    : "—"}
                </p>
              </div>
            </div>

            <div className="mt-4 border-t border-white/10 pt-3">
              <p className="mb-2 text-[11px] font-bold uppercase text-slate-400">
                Bid History
              </p>
              {isLoadingBids ? (
                <p className="py-3 text-center text-xs text-slate-400">
                  Loading bid history...
                </p>
              ) : inspectedBids.length > 0 ? (
                <div className="space-y-1.5">
                  {inspectedBids.map((bid) => {
                    const t = bid.auctionTeamId
                      ? teamMap.get(bid.auctionTeamId)
                      : null;
                    return (
                      <div
                        key={bid.id}
                        className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-xs"
                      >
                        <span className="font-bold text-white">
                          {t?.name ?? "Team"}
                        </span>
                        <span className="font-mono font-bold text-lime-300">
                          {formatAuctionCurrency(bid.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="py-3 text-center text-xs text-slate-400">
                  No bids recorded for this player.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
