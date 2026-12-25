"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  FastForward,
  Gavel,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SkipForward,
  Tv,
  Undo2,
  Users,
} from "lucide-react";

import { useAuctionStream } from "@/hooks/useAuctionStream";
import {
  formatAuctionCurrency,
  formatSportSummaryEntries,
  getApiErrorMessage,
  getTournamentBackPath,
} from "@/lib/auction-format";
import {
  useFinalizeAuctionMutation,
  useGetAuctionScreenSnapshotQuery,
  useMarkAuctionPlayerUnsoldMutation,
  useNextAuctionLotMutation,
  useParkAuctionPlayerMutation,
  usePauseAuctionMutation,
  usePlaceAuctionBidMutation,
  useReopenUnsoldAuctionPlayersMutation,
  useResumeAuctionMutation,
  useSellAuctionLotMutation,
  useUndoLastAuctionSaleMutation,
  useUpdateAuctionScreenControlMutation,
} from "@/store/api/auctionApi";
import {
  AUCTION_PLAYER_STATUSES,
  AUCTION_SCREEN_SCENES,
  AUCTION_STATUSES,
  type AuctionPlayerStatus,
  type AuctionScreenPayload,
  type AuctionScreenScene,
  type AuctionStateResponse,
} from "@/types/auction";

const SCENE_OPTIONS: Array<{ id: AuctionScreenScene; label: string }> = [
  { id: AUCTION_SCREEN_SCENES.AUTO, label: "Auto" },
  { id: AUCTION_SCREEN_SCENES.PLAYER_CARD, label: "Player card" },
  { id: AUCTION_SCREEN_SCENES.TEAM_PURSES, label: "Team purses" },
  { id: AUCTION_SCREEN_SCENES.TEAM_SQUAD, label: "Team squad" },
  { id: AUCTION_SCREEN_SCENES.TOP_BUYS, label: "Top buys" },
  { id: AUCTION_SCREEN_SCENES.RESULTS, label: "Results" },
];

const POOL_FILTERS: Array<{ id: "ALL" | AuctionPlayerStatus; label: string }> = [
  { id: "AVAILABLE", label: "Up Next" },
  { id: "UNSOLD", label: "Unsold" },
  { id: "PARKED", label: "Parked" },
  { id: "SOLD", label: "Sold" },
  { id: "ALL", label: "All" },
];

export interface AuctionLiveConsoleProps {
  state: AuctionStateResponse;
  initialSnapshot?: AuctionScreenPayload;
}

function buildFallbackSnapshot(state: AuctionStateResponse): AuctionScreenPayload {
  const currentLotPlayer = state.auction.currentLot
    ? state.players.find(
        (p) => p.id === state.auction.currentLot?.auctionPlayerId,
      ) ?? null
    : null;

  return {
    auction: state.auction,
    currentLotPlayer,
    teams: state.teams,
    topBuys: state.players
      .filter((p) => p.status === AUCTION_PLAYER_STATUSES.SOLD)
      .sort((a, b) => (b.soldPrice ?? 0) - (a.soldPrice ?? 0))
      .slice(0, 10),
    recentBids: [],
    poolSummary: {
      total: state.players.length,
      available: state.players.filter(
        (p) => p.status === AUCTION_PLAYER_STATUSES.AVAILABLE,
      ).length,
      sold: state.players.filter(
        (p) => p.status === AUCTION_PLAYER_STATUSES.SOLD,
      ).length,
      unsold: state.players.filter(
        (p) => p.status === AUCTION_PLAYER_STATUSES.UNSOLD,
      ).length,
      parked: state.players.filter(
        (p) => p.status === AUCTION_PLAYER_STATUSES.PARKED,
      ).length,
      inAuction: state.players.filter(
        (p) => p.status === AUCTION_PLAYER_STATUSES.IN_AUCTION,
      ).length,
    },
  };
}

export function AuctionLiveConsole({
  state,
  initialSnapshot,
}: AuctionLiveConsoleProps) {
  const router = useRouter();
  const auctionId = state.auction.id;

  const { data: queriedSnapshot } = useGetAuctionScreenSnapshotQuery(auctionId);
  const { connectionState } = useAuctionStream(auctionId);

  const snapshot = useMemo(
    () => queriedSnapshot ?? initialSnapshot ?? buildFallbackSnapshot(state),
    [queriedSnapshot, initialSnapshot, state],
  );

  const auction = snapshot.auction;
  const teams = snapshot.teams;
  const currentLot = auction.currentLot;
  const currentLotPlayer = snapshot.currentLotPlayer;
  const defaultIncrement = auction.config.bidIncrements[0] ?? 10000;

  const suggestedBid = useMemo(() => {
    if (!currentLot) return auction.config.defaultBasePrice;
    return currentLot.highestBidderTeamId
      ? currentLot.currentBidAmount + defaultIncrement
      : currentLot.currentBidAmount;
  }, [currentLot, defaultIncrement, auction.config.defaultBasePrice]);

  const [bidAmount, setBidAmount] = useState<number>(suggestedBid);
  const [autoNext, setAutoNext] = useState<boolean>(
    currentLot?.autoNext ?? true,
  );
  const [poolFilter, setPoolFilter] = useState<"ALL" | AuctionPlayerStatus>(
    "AVAILABLE",
  );
  const [poolSearch, setPoolSearch] = useState("");
  const [allowShortSquads, setAllowShortSquads] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [statusNotice, setStatusNotice] = useState("");

  useEffect(() => {
    setBidAmount(suggestedBid);
  }, [
    suggestedBid,
    currentLot?.auctionPlayerId,
    currentLot?.lotVersion,
  ]);

  const [nextLot, { isLoading: isLoadingNext }] = useNextAuctionLotMutation();
  const [placeBid, { isLoading: isPlacingBid }] = usePlaceAuctionBidMutation();
  const [sellLot, { isLoading: isSelling }] = useSellAuctionLotMutation();
  const [markUnsold, { isLoading: isMarkingUnsold }] =
    useMarkAuctionPlayerUnsoldMutation();
  const [parkLot, { isLoading: isParking }] = useParkAuctionPlayerMutation();
  const [undoLastSale, { isLoading: isUndoing }] =
    useUndoLastAuctionSaleMutation();
  const [reopenUnsold, { isLoading: isReopening }] =
    useReopenUnsoldAuctionPlayersMutation();
  const [pauseAuction, { isLoading: isPausing }] = usePauseAuctionMutation();
  const [resumeAuction, { isLoading: isResuming }] = useResumeAuctionMutation();
  const [updateScreenControl] = useUpdateAuctionScreenControlMutation();
  const [finalizeAuction, { isLoading: isFinalizing }] =
    useFinalizeAuctionMutation();

  const teamMap = useMemo(
    () => new Map(teams.map((t) => [t.id, t])),
    [teams],
  );

  const isLive = auction.status === AUCTION_STATUSES.LIVE;
  const isPaused = auction.status === AUCTION_STATUSES.PAUSED;
  const isCompleted = auction.status === AUCTION_STATUSES.COMPLETED;
  const isBusy =
    isPlacingBid || isSelling || isMarkingUnsold || isParking || isLoadingNext;

  const minValidBid = currentLot
    ? currentLot.highestBidderTeamId
      ? currentLot.currentBidAmount + 1
      : currentLot.currentBidAmount
    : 0;

  const shortTeams = useMemo(
    () => teams.filter((team) => team.remainingMinSlots > 0),
    [teams],
  );

  const filteredPool = useMemo(() => {
    const query = poolSearch.trim().toLowerCase();
    return state.players.filter((player) => {
      const matchesStatus =
        poolFilter === "ALL" || player.status === poolFilter;
      const matchesQuery =
        !query || player.playerNameSnapshot.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  }, [state.players, poolFilter, poolSearch]);

  async function runAction(
    fn: () => Promise<unknown>,
    fallbackError: string,
    notice?: string,
  ) {
    setErrorMessage("");
    setStatusNotice("");
    try {
      await fn();
      if (notice) setStatusNotice(notice);
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err, fallbackError));
    }
  }

  const canFinalize =
    !isCompleted &&
    !currentLot &&
    (shortTeams.length === 0 || allowShortSquads);

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4">
      {/* Top Bar */}
      <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-700">
                {auction.sportType} · {auction.status}
              </span>
              <span className="text-[11px] font-medium text-(--color-text-muted)">
                Stream: {connectionState}
              </span>
            </div>
            <h1 className="mt-1 text-xl font-black text-(--color-text-primary)">
              {auction.title}
            </h1>
            <p className="text-xs text-(--color-text-secondary)">
              {snapshot.poolSummary.sold} sold · {snapshot.poolSummary.available}{" "}
              available · {snapshot.poolSummary.unsold} unsold ·{" "}
              {snapshot.poolSummary.parked} parked
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isLive && (
              <>
                <button
                  type="button"
                  disabled={isPausing}
                  onClick={() =>
                    void runAction(
                      () =>
                        pauseAuction({
                          auctionId,
                          body: { breakMinutes: 5 },
                        }).unwrap(),
                      "Unable to pause auction.",
                      "Paused for a 5 minute break.",
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-(--color-bg-border) px-3 py-2 text-xs font-bold text-(--color-text-primary)"
                >
                  <Pause size={13} />
                  Pause 5m
                </button>
                <button
                  type="button"
                  disabled={isPausing}
                  onClick={() =>
                    void runAction(
                      () =>
                        pauseAuction({
                          auctionId,
                          body: { breakMinutes: 10 },
                        }).unwrap(),
                      "Unable to pause auction.",
                      "Paused for a 10 minute break.",
                    )
                  }
                  className="rounded-xl border border-(--color-bg-border) px-3 py-2 text-xs font-bold text-(--color-text-primary)"
                >
                  10m
                </button>
              </>
            )}

            {isPaused && (
              <button
                type="button"
                disabled={isResuming}
                onClick={() =>
                  void runAction(
                    () => resumeAuction(auctionId).unwrap(),
                    "Unable to resume auction.",
                    "Auction resumed.",
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-(--color-brand) px-3.5 py-2 text-xs font-bold text-white"
              >
                <Play size={13} />
                Resume Auction
              </button>
            )}

            {!isCompleted && (
              <button
                type="button"
                disabled={isUndoing}
                onClick={() =>
                  void runAction(
                    () => undoLastSale(auctionId).unwrap(),
                    "Unable to undo last sale.",
                    "Reverted the last sale.",
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-(--color-bg-border) px-3 py-2 text-xs font-bold text-(--color-text-secondary)"
              >
                <Undo2 size={13} />
                Undo Last Sale
              </button>
            )}

            <button
              type="button"
              onClick={() => router.push(`/auctions/${auctionId}/screen`)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-(--color-navy) px-3.5 py-2 text-xs font-bold text-white"
            >
              <Tv size={14} />
              Open Big Screen
            </button>
          </div>
        </div>

        {/* Scene Switcher */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-(--color-bg-border) pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-bold uppercase text-(--color-text-muted)">
              Big Screen Scene:
            </span>
            {SCENE_OPTIONS.map((sceneOpt) => {
              const active = auction.screenState.activeScene === sceneOpt.id;
              return (
                <button
                  key={sceneOpt.id}
                  type="button"
                  onClick={() =>
                    void runAction(
                      () =>
                        updateScreenControl({
                          auctionId,
                          body: { scene: sceneOpt.id },
                        }).unwrap(),
                      "Unable to update Big Screen scene.",
                    )
                  }
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    active
                      ? "bg-(--color-brand) text-white"
                      : "bg-(--color-bg-base) text-(--color-text-secondary)"
                  }`}
                >
                  {sceneOpt.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {auction.screenState.activeScene ===
              AUCTION_SCREEN_SCENES.TEAM_SQUAD &&
              teams.length > 0 && (
                <select
                  aria-label="Spotlight team"
                  value={auction.screenState.spotlightTeamId ?? teams[0].id}
                  onChange={(e) =>
                    void runAction(
                      () =>
                        updateScreenControl({
                          auctionId,
                          body: { spotlightTeamId: e.target.value },
                        }).unwrap(),
                      "Unable to switch spotlight team.",
                    )
                  }
                  className="rounded-lg border border-(--color-bg-border) bg-(--color-bg-base) px-2 py-1 text-xs text-(--color-text-primary)"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              )}

            <label className="inline-flex items-center gap-1.5 font-semibold text-(--color-text-secondary)">
              <input
                type="checkbox"
                checked={auction.screenState.showMaxBid}
                onChange={(e) =>
                  void runAction(
                    () =>
                      updateScreenControl({
                        auctionId,
                        body: { showMaxBid: e.target.checked },
                      }).unwrap(),
                    "Unable to toggle MaxBid display.",
                  )
                }
              />
              Show MaxBid
            </label>

            <label className="inline-flex items-center gap-1.5 font-semibold text-(--color-text-secondary)">
              <input
                type="checkbox"
                checked={auction.screenState.showBidHistory}
                onChange={(e) =>
                  void runAction(
                    () =>
                      updateScreenControl({
                        auctionId,
                        body: { showBidHistory: e.target.checked },
                      }).unwrap(),
                    "Unable to toggle bid history.",
                  )
                }
              />
              Show Bid History
            </label>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700"
        >
          {errorMessage}
        </div>
      )}

      {statusNotice && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700">
          {statusNotice}
        </div>
      )}

      {/* Main Console Grid */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Left 2 Columns: Current Lot & Player Queue */}
        <div className="space-y-4 lg:col-span-2">
          {currentLot && currentLotPlayer ? (
            <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-5 shadow-(--shadow-card)">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-(--color-brand)">
                    <Gavel size={13} />
                    Current Auction Player · Round {currentLotPlayer.roundNumber}
                  </span>
                  <h2 className="mt-1 text-2xl font-black text-(--color-text-primary)">
                    {currentLotPlayer.playerNameSnapshot}
                  </h2>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-(--color-bg-base) px-2.5 py-0.5 text-xs font-semibold text-(--color-text-secondary)">
                      Base {formatAuctionCurrency(currentLotPlayer.basePrice)}
                    </span>
                    {currentLotPlayer.category && (
                      <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        {currentLotPlayer.category}
                      </span>
                    )}
                    {currentLotPlayer.badge && (
                      <span className="rounded-full bg-(--color-brand)/15 px-2.5 py-0.5 text-xs font-bold text-(--color-brand)">
                        {currentLotPlayer.badge}
                      </span>
                    )}
                    {formatSportSummaryEntries(
                      currentLotPlayer.sportSummarySnapshot,
                    ).map((chip) => (
                      <span
                        key={chip}
                        className="rounded-full bg-(--color-navy)/10 px-2.5 py-0.5 text-xs font-semibold text-(--color-navy)"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Live Bid Display & Jump Controls */}
                <div className="min-w-[240px] rounded-2xl border border-(--color-bg-border) bg-(--color-bg-base) p-3.5 text-center">
                  <p className="text-[11px] font-bold uppercase text-(--color-text-muted)">
                    Live Bid
                  </p>
                  <p className="mt-0.5 text-3xl font-black text-(--color-text-primary)">
                    {formatAuctionCurrency(currentLot.currentBidAmount)}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-(--color-text-secondary)">
                    {currentLot.highestBidderTeamId
                      ? `${teamMap.get(currentLot.highestBidderTeamId)?.name ?? "Team"} holds the bid`
                      : `No bids yet — opens at ${formatAuctionCurrency(currentLotPlayer.basePrice)}`}
                  </p>

                  <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                    {auction.config.bidIncrements.map((inc) => (
                      <button
                        key={inc}
                        type="button"
                        onClick={() =>
                          setBidAmount(currentLot.currentBidAmount + inc)
                        }
                        className="rounded-lg border border-(--color-bg-border) bg-(--color-bg-card) px-2 py-1 text-xs font-bold text-(--color-text-primary)"
                      >
                        +{formatAuctionCurrency(inc)}
                      </button>
                    ))}
                  </div>

                  <label className="mt-2.5 block text-left text-[11px] font-semibold text-(--color-text-muted)">
                    Next Bid Amount
                    <input
                      type="number"
                      min={minValidBid}
                      value={bidAmount}
                      onChange={(e) => setBidAmount(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-card) px-3 py-1.5 text-sm font-bold text-(--color-text-primary)"
                    />
                  </label>
                </div>
              </div>

              {/* Tap Team to Bid */}
              <div className="mt-4 border-t border-(--color-bg-border) pt-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-(--color-text-muted)">
                  Tap Team For Bid ({formatAuctionCurrency(bidAmount)})
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {teams.map((team) => {
                    const isHolder =
                      currentLot.highestBidderTeamId === team.id;
                    const isFull =
                      team.boughtCount >= auction.config.maxAuctionPlayers;
                    const exceedsMaxBid = bidAmount > team.maxBid;
                    const sameHolderLowBid =
                      isHolder && bidAmount <= currentLot.currentBidAmount;
                    const disabled =
                      !isLive ||
                      isFull ||
                      exceedsMaxBid ||
                      sameHolderLowBid ||
                      bidAmount < minValidBid ||
                      isBusy;

                    return (
                      <button
                        key={team.id}
                        type="button"
                        disabled={disabled}
                        onClick={() =>
                          void runAction(
                            () =>
                              placeBid({
                                auctionId,
                                body: {
                                  auctionTeamId: team.id,
                                  amount: bidAmount,
                                  expectedLotVersion: currentLot.lotVersion,
                                },
                              }).unwrap(),
                            "Could not record bid.",
                          )
                        }
                        className="rounded-xl border-2 p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-45"
                        style={{
                          borderColor: isHolder
                            ? team.primaryColor
                            : "var(--color-bg-border)",
                          backgroundColor: isHolder
                            ? `${team.primaryColor}1A`
                            : "var(--color-bg-base)",
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-black text-(--color-text-primary)">
                            {team.name}
                          </span>
                          <span className="text-[11px] font-bold text-(--color-text-secondary)">
                            {team.boughtCount}/{auction.config.maxAuctionPlayers}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-semibold text-(--color-text-secondary)">
                          {isFull
                            ? "Squad Full"
                            : isHolder
                              ? `Holds bid · max ${formatAuctionCurrency(team.maxBid)}`
                              : `max ${formatAuctionCurrency(team.maxBid)}`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Lot Action Buttons */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-(--color-bg-border) pt-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={
                      !isLive || !currentLot.highestBidderTeamId || isBusy
                    }
                    onClick={() =>
                      void runAction(
                        () =>
                          sellLot({
                            auctionId,
                            body: { expectedLotVersion: currentLot.lotVersion },
                          }).unwrap(),
                        "Could not complete sale.",
                        "Player sold.",
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-(--color-brand) px-4 py-2 text-xs font-bold text-white disabled:opacity-45"
                  >
                    <Gavel size={14} />
                    Sell Player
                  </button>

                  <button
                    type="button"
                    disabled={!isLive || isBusy}
                    onClick={() =>
                      void runAction(
                        () =>
                          markUnsold({
                            auctionId,
                            body: { expectedLotVersion: currentLot.lotVersion },
                          }).unwrap(),
                        "Could not mark player unsold.",
                        "Marked player unsold.",
                      )
                    }
                    className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 disabled:opacity-45"
                  >
                    Mark Unsold
                  </button>

                  <button
                    type="button"
                    disabled={!isLive || isBusy}
                    onClick={() =>
                      void runAction(
                        () =>
                          parkLot({
                            auctionId,
                            body: { expectedLotVersion: currentLot.lotVersion },
                          }).unwrap(),
                        "Could not park player.",
                        "Player parked for later.",
                      )
                    }
                    className="rounded-xl border border-(--color-bg-border) px-3.5 py-2 text-xs font-bold text-(--color-text-secondary) disabled:opacity-45"
                  >
                    Park
                  </button>
                </div>

                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-(--color-text-secondary)">
                  <input
                    type="checkbox"
                    checked={autoNext}
                    onChange={(e) => setAutoNext(e.target.checked)}
                  />
                  Auto Next
                </label>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-6 shadow-(--shadow-card)">
              <h2 className="text-base font-black text-(--color-text-primary)">
                {isCompleted
                  ? "Auction Completed & Imported"
                  : "No Active Player on the Block"}
              </h2>
              <p className="mt-1 text-xs text-(--color-text-secondary)">
                {isCompleted
                  ? "Squads imported into tournament. Your teams and captains are ready for fixtures."
                  : "Bring up the next player sequentially or randomly, or re-open unsold/parked players."}
              </p>

              {!isCompleted && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={
                      !isLive ||
                      snapshot.poolSummary.available === 0 ||
                      isLoadingNext
                    }
                    onClick={() =>
                      void runAction(
                        () =>
                          nextLot({
                            auctionId,
                            body: { autoNext },
                          }).unwrap(),
                        "No available players remaining.",
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-(--color-brand) px-4 py-2 text-xs font-bold text-white disabled:opacity-45"
                  >
                    <SkipForward size={14} />
                    Next Player
                  </button>

                  <button
                    type="button"
                    disabled={
                      !isLive ||
                      snapshot.poolSummary.available === 0 ||
                      isLoadingNext
                    }
                    onClick={() =>
                      void runAction(
                        () =>
                          nextLot({
                            auctionId,
                            body: { randomize: true, autoNext },
                          }).unwrap(),
                        "No available players remaining.",
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-(--color-bg-border) px-3.5 py-2 text-xs font-bold text-(--color-text-primary) disabled:opacity-45"
                  >
                    <Shuffle size={14} />
                    Randomize
                  </button>

                  {snapshot.poolSummary.unsold + snapshot.poolSummary.parked >
                    0 && (
                    <button
                      type="button"
                      disabled={isReopening}
                      onClick={() =>
                        void runAction(
                          () => reopenUnsold(auctionId).unwrap(),
                          "Unable to re-open unsold players.",
                          "Unsold & parked players returned to pool.",
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-(--color-navy) px-3.5 py-2 text-xs font-bold text-white disabled:opacity-45"
                    >
                      <RotateCcw size={14} />
                      Re-open Unsold (
                      {snapshot.poolSummary.unsold + snapshot.poolSummary.parked}
                      )
                    </button>
                  )}
                </div>
              )}

              {isCompleted && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      router.push(
                        getTournamentBackPath(
                          auction.sportType,
                          auction.tournamentId,
                        ),
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-(--color-brand) px-4 py-2 text-xs font-bold text-white"
                  >
                    <CheckCircle2 size={14} />
                    View Tournament Teams
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Player Queue */}
          <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {POOL_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPoolFilter(f.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                      poolFilter === f.id
                        ? "bg-(--color-navy) text-white"
                        : "bg-(--color-bg-base) text-(--color-text-secondary)"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={poolSearch}
                onChange={(e) => setPoolSearch(e.target.value)}
                placeholder="Find player..."
                className="rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-1.5 text-xs text-(--color-text-primary)"
              />
            </div>

            <div className="mt-3 space-y-2">
              {filteredPool.map((p) => {
                const canBringToBlock =
                  !currentLot &&
                  isLive &&
                  (p.status === AUCTION_PLAYER_STATUSES.AVAILABLE ||
                    p.status === AUCTION_PLAYER_STATUSES.PARKED);
                const buyer = p.soldToTeamId
                  ? teamMap.get(p.soldToTeamId)
                  : null;
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2"
                  >
                    <div>
                      <p className="text-xs font-bold text-(--color-text-primary)">
                        {p.playerNameSnapshot}
                      </p>
                      <p className="text-[11px] text-(--color-text-secondary)">
                        {p.status} · Base {formatAuctionCurrency(p.basePrice)}
                        {buyer && p.soldPrice !== null
                          ? ` · Sold to ${buyer.name} (${formatAuctionCurrency(p.soldPrice)})`
                          : ""}
                      </p>
                    </div>
                    {canBringToBlock && (
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(
                            () =>
                              nextLot({
                                auctionId,
                                body: { auctionPlayerId: p.id, autoNext },
                              }).unwrap(),
                            "Unable to bring player to block.",
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-(--color-brand) px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        <FastForward size={12} />
                        Auction
                      </button>
                    )}
                  </div>
                );
              })}
              {filteredPool.length === 0 && (
                <p className="py-3 text-center text-xs text-(--color-text-muted)">
                  No players match this filter.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Team Balances, Bid Limits & Finalization */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)">
            <h3 className="flex items-center gap-1.5 text-sm font-black text-(--color-text-primary)">
              <Users size={15} />
              Team Balances & Bid Limits
            </h3>
            <p className="mt-1 text-[11px] text-(--color-text-muted)">
              Max Bid reserves base price for each remaining required pick.
            </p>

            <div className="mt-3 space-y-2.5">
              {teams.map((team) => (
                <div
                  key={team.id}
                  className="rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: team.primaryColor }}
                      />
                      <span className="text-xs font-bold text-(--color-text-primary)">
                        {team.name}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-(--color-text-secondary)">
                      {team.boughtCount} of {auction.config.maxAuctionPlayers} +
                      C
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-(--color-text-secondary)">
                      Remaining:{" "}
                      <strong className="text-(--color-text-primary)">
                        {formatAuctionCurrency(team.remainingPurse)}
                      </strong>
                    </span>
                    <span className="text-(--color-text-secondary)">
                      Max Bid:{" "}
                      <strong className="text-(--color-brand)">
                        {formatAuctionCurrency(team.maxBid)}
                      </strong>
                    </span>
                  </div>
                  {team.remainingMinSlots > 0 && (
                    <p className="mt-1 text-[11px] font-medium text-amber-700">
                      Needs {team.remainingMinSlots} more pick(s) for min squad
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Finalize & Import Card */}
          {!isCompleted && (
            <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)">
              <h3 className="text-sm font-black text-(--color-text-primary)">
                Complete & Import Squads
              </h3>
              <p className="mt-1 text-xs text-(--color-text-secondary)">
                Creates tournament teams, captain roles, and player memberships atomically.
              </p>

              {shortTeams.length > 0 && (
                <div className="mt-3 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3">
                  <p className="text-xs font-semibold text-amber-800">
                    {shortTeams.length} team(s) are below{" "}
                    {auction.config.minAuctionPlayers} minimum picks.
                  </p>
                  <label className="flex items-center gap-2 text-xs font-bold text-amber-900">
                    <input
                      type="checkbox"
                      checked={allowShortSquads}
                      onChange={(e) => setAllowShortSquads(e.target.checked)}
                    />
                    Allow short squads
                  </label>
                </div>
              )}

              <button
                type="button"
                disabled={!canFinalize || isFinalizing}
                onClick={() =>
                  void runAction(
                    () =>
                      finalizeAuction({
                        auctionId,
                        body: { allowShortSquads },
                      }).unwrap(),
                    "Unable to finalize auction.",
                    "Auction finalized and teams imported.",
                  )
                }
                className="mt-3 w-full rounded-xl bg-(--color-navy) px-4 py-2.5 text-xs font-bold text-white disabled:opacity-45"
              >
                {isFinalizing
                  ? "Importing Squads..."
                  : "Finalize & Import"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
