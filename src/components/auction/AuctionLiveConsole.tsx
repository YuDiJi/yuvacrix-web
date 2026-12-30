"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Coffee,
  Dices,
  FastForward,
  Gavel,
  History,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Share2,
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
  usePutBackAuctionPlayerMutation,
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
  type AuctionActivityItem,
  type AuctionPlayerStatus,
  type AuctionScreenPayload,
  type AuctionScreenScene,
  type AuctionStateResponse,
} from "@/types/auction";
import { AuctionRandomizerOverlay } from "./AuctionRandomizerOverlay";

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

function formatActivityText(item: AuctionActivityItem): string {
  switch (item.actionType) {
    case "PUT_UP":
      return `put up ${item.playerName}`;
    case "BID":
      return `${item.teamName ?? "Team"} bid ${formatAuctionCurrency(item.amount)} on ${item.playerName}`;
    case "SALE":
      return `sold ${item.playerName} to ${item.teamName ?? "Team"} for ${formatAuctionCurrency(item.amount)}`;
    case "UNDO":
      return `reversed sale of ${item.playerName} — refunded ${item.teamName ?? "Team"} ${formatAuctionCurrency(item.amount)}`;
    case "UNSOLD":
      return `passed on ${item.playerName}`;
    case "PARK":
      return `parked ${item.playerName}`;
    case "PUT_BACK":
      return `put ${item.playerName} back in the pool`;
    default:
      return `${item.actionType} · ${item.playerName}`;
  }
}

function formatActivityTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildFallbackSnapshot(
  state: AuctionStateResponse,
): AuctionScreenPayload {
  const currentLotPlayer = state.auction.currentLot
    ? (state.players.find(
        (p) => p.id === state.auction.currentLot?.auctionPlayerId,
      ) ?? null)
    : null;

  return {
    auction: state.auction,
    currentLotPlayer,
    teams: state.teams,
    players: state.players,
    topBuys: state.players
      .filter((p) => p.status === AUCTION_PLAYER_STATUSES.SOLD)
      .sort((a, b) => (b.soldPrice ?? 0) - (a.soldPrice ?? 0))
      .slice(0, 10),
    recentBids: [],
    recentlySold: [],
    recentActivity: [],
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
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const { data: queriedSnapshot } = useGetAuctionScreenSnapshotQuery(auctionId);
  const { connectionState } = useAuctionStream(auctionId);

  const snapshot = useMemo(
    () => queriedSnapshot ?? initialSnapshot ?? buildFallbackSnapshot(state),
    [queriedSnapshot, initialSnapshot, state],
  );

  const auction = snapshot.auction;
  const teams = snapshot.teams;
  const allPlayers = snapshot.players ?? state.players;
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
  const [autoNext, setAutoNext] = useState<boolean>(false);
  const [randomizeMode, setRandomizeMode] = useState<boolean>(true);
  const [poolFilter, setPoolFilter] = useState<"ALL" | AuctionPlayerStatus>(
    "AVAILABLE",
  );
  const [poolSearch, setPoolSearch] = useState("");
  const [allowShortSquads, setAllowShortSquads] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [statusNotice, setStatusNotice] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeDrawKey, setActiveDrawKey] = useState<string | null>(null);
  const seenDrawKeyRef = useRef<string | null>(
    auction.lastDraw?.drawnAt ?? null,
  );

  useEffect(() => {
    setBidAmount(suggestedBid);
  }, [suggestedBid, currentLot?.auctionPlayerId, currentLot?.lotVersion]);

  useEffect(() => {
    if (
      auction.status !== AUCTION_STATUSES.PAUSED ||
      !auction.screenState.pauseEndsAt
    ) {
      return;
    }
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [auction.status, auction.screenState.pauseEndsAt]);

  // Trigger animated reel when a RANDOM draw occurs
  useEffect(() => {
    const draw = auction.lastDraw;
    if (!draw || draw.mode !== "RANDOM") return;
    if (draw.drawnAt === seenDrawKeyRef.current) return;
    seenDrawKeyRef.current = draw.drawnAt;
    if (currentLotPlayer && currentLotPlayer.id === draw.auctionPlayerId) {
      setActiveDrawKey(draw.drawnAt);
    }
  }, [auction.lastDraw, currentLotPlayer]);

  const [nextLot, { isLoading: isLoadingNext }] = useNextAuctionLotMutation();
  const [placeBid, { isLoading: isPlacingBid }] = usePlaceAuctionBidMutation();
  const [sellLot, { isLoading: isSelling }] = useSellAuctionLotMutation();
  const [markUnsold, { isLoading: isMarkingUnsold }] =
    useMarkAuctionPlayerUnsoldMutation();
  const [parkLot, { isLoading: isParking }] = useParkAuctionPlayerMutation();
  const [putBack, { isLoading: isPuttingBack }] =
    usePutBackAuctionPlayerMutation();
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
    isPlacingBid ||
    isSelling ||
    isMarkingUnsold ||
    isParking ||
    isLoadingNext ||
    isPuttingBack;

  // Stepper floor: cannot decrement below base price (no bids) or current committed bid (team holds bid)
  const minValidBid = currentLot
    ? currentLot.highestBidderTeamId
      ? currentLot.currentBidAmount
      : currentLotPlayer?.basePrice ?? currentLot.currentBidAmount
    : 0;

  const canPlaceBidAtLeast = currentLot
    ? currentLot.highestBidderTeamId
      ? currentLot.currentBidAmount + 1
      : currentLot.currentBidAmount
    : 0;

  const isAmountRaisedWithoutTeam = Boolean(
    currentLot &&
      !currentLot.highestBidderTeamId &&
      bidAmount > (currentLotPlayer?.basePrice ?? currentLot.currentBidAmount),
  );

  const shortTeams = useMemo(
    () => teams.filter((team) => team.remainingMinSlots > 0),
    [teams],
  );

  const unsoldPlayers = useMemo(
    () =>
      allPlayers.filter((p) => p.status === AUCTION_PLAYER_STATUSES.UNSOLD),
    [allPlayers],
  );

  const parkedPlayers = useMemo(
    () =>
      allPlayers.filter((p) => p.status === AUCTION_PLAYER_STATUSES.PARKED),
    [allPlayers],
  );

  const availablePlayers = useMemo(
    () =>
      allPlayers.filter((p) => p.status === AUCTION_PLAYER_STATUSES.AVAILABLE),
    [allPlayers],
  );

  const recentlySold = useMemo(() => {
    if (snapshot.recentlySold && snapshot.recentlySold.length > 0) {
      return snapshot.recentlySold;
    }
    return allPlayers
      .filter(
        (p) => p.status === AUCTION_PLAYER_STATUSES.SOLD && p.soldPrice !== null,
      )
      .slice(-5)
      .reverse()
      .map((p, idx) => {
        const buyer = p.soldToTeamId ? teamMap.get(p.soldToTeamId) : null;
        return {
          player: p,
          teamName: buyer?.name ?? null,
          teamColor: buyer?.primaryColor ?? null,
          soldPrice: p.soldPrice ?? 0,
          soldAt: p.updatedAt,
          canUndo: idx === 0,
        };
      });
  }, [snapshot.recentlySold, allPlayers, teamMap]);

  const filteredPool = useMemo(() => {
    const query = poolSearch.trim().toLowerCase();
    return allPlayers.filter((player) => {
      const matchesStatus =
        poolFilter === "ALL" || player.status === poolFilter;
      const matchesQuery =
        !query || player.playerNameSnapshot.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  }, [allPlayers, poolFilter, poolSearch]);

  const runAction = useCallback(
    async (
      fn: () => Promise<unknown>,
      fallbackError: string,
      notice?: string,
    ) => {
      setErrorMessage("");
      setStatusNotice("");
      try {
        await fn();
        if (notice) setStatusNotice(notice);
      } catch (err) {
        setErrorMessage(getApiErrorMessage(err, fallbackError));
      }
    },
    [],
  );

  const handleDecrementBid = useCallback(() => {
    setBidAmount((prev) => Math.max(minValidBid, prev - defaultIncrement));
  }, [minValidBid, defaultIncrement]);

  const handleIncrementBid = useCallback(() => {
    setBidAmount((prev) => prev + defaultIncrement);
  }, [defaultIncrement]);

  const handleShareSale = useCallback(
    async (playerName: string, teamName: string | null, price: number) => {
      const text = `${playerName} sold${teamName ? ` to ${teamName}` : ""} for ${formatAuctionCurrency(price)} in ${auction.title}!`;
      try {
        if (typeof navigator !== "undefined" && navigator.share) {
          await navigator.share({ title: auction.title, text });
        } else if (typeof navigator !== "undefined" && navigator.clipboard) {
          await navigator.clipboard.writeText(text);
          setStatusNotice("Copied sale update to clipboard.");
        }
      } catch {
        // User cancelled share sheet
      }
    },
    [auction.title],
  );

  // Laptop Keyboard Shortcuts: ↑/↓ bid, S sell, N next, R randomize, U undo, F find
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === "f") {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (!isLive || isBusy) return;

      if (e.key === "ArrowUp" && currentLot) {
        e.preventDefault();
        handleIncrementBid();
      } else if (e.key === "ArrowDown" && currentLot) {
        e.preventDefault();
        handleDecrementBid();
      } else if (key === "s" && currentLot?.highestBidderTeamId) {
        e.preventDefault();
        void runAction(
          () =>
            sellLot({
              auctionId,
              body: {
                expectedLotVersion: currentLot.lotVersion,
                ...(autoNext && randomizeMode ? { randomizeNext: true } : {}),
              },
            }).unwrap(),
          "Could not complete sale.",
          "Player sold.",
        );
      } else if (key === "n" && !currentLot && availablePlayers.length > 0) {
        e.preventDefault();
        void runAction(
          () =>
            nextLot({
              auctionId,
              body: { autoNext, drawMode: "SEQUENTIAL" },
            }).unwrap(),
          "No available players remaining.",
        );
      } else if (key === "r" && !currentLot && availablePlayers.length > 0) {
        e.preventDefault();
        void runAction(
          () =>
            nextLot({
              auctionId,
              body: { randomize: true, drawMode: "RANDOM", autoNext },
            }).unwrap(),
          "No available players remaining.",
        );
      } else if (key === "u" && !isCompleted) {
        e.preventDefault();
        void runAction(
          () => undoLastSale(auctionId).unwrap(),
          "Unable to undo last sale.",
          "Reverted the last sale.",
        );
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isLive,
    isBusy,
    isCompleted,
    currentLot,
    availablePlayers.length,
    auctionId,
    autoNext,
    randomizeMode,
    handleIncrementBid,
    handleDecrementBid,
    runAction,
    sellLot,
    nextLot,
    undoLastSale,
  ]);

  const canFinalize =
    !isCompleted &&
    !currentLot &&
    (shortTeams.length === 0 || allowShortSquads);

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-4 p-4 sm:p-5 lg:p-6">
      {/* Top Bar */}
      <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-700">
                {auction.sportType} · {auction.status}
              </span>
              <span className="text-[11px] font-medium text-(--color-text-muted)">
                Stream: {connectionState}
              </span>
            </div>
            <h1 className="mt-1 truncate text-xl font-black text-(--color-text-primary) sm:text-2xl">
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
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-2 py-1">
                <span className="inline-flex items-center gap-1 px-1 text-[11px] font-semibold text-(--color-text-muted)">
                  <Coffee size={13} />
                  <span className="hidden sm:inline">Pause:</span>
                </span>
                {[5, 10, 15].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    disabled={isPausing}
                    onClick={() =>
                      void runAction(
                        () =>
                          pauseAuction({
                            auctionId,
                            body: { breakMinutes: mins },
                          }).unwrap(),
                        "Unable to pause auction.",
                        `Paused for a ${mins} minute break.`,
                      )
                    }
                    className="rounded-lg bg-(--color-bg-card) px-2.5 py-1 text-xs font-bold text-(--color-text-primary) hover:bg-(--color-navy) hover:text-white"
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            )}

            {isPaused && (
              <div className="inline-flex flex-wrap items-center gap-2">
                {auction.screenState.pauseEndsAt && (
                  <span className="inline-flex items-center gap-1 rounded-xl bg-amber-100 px-3 py-2 font-mono text-xs font-black text-amber-800">
                    <Clock size={13} />
                    {formatCountdown(auction.screenState.pauseEndsAt, nowMs)}
                  </span>
                )}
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
              </div>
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
                className="inline-flex items-center gap-1.5 rounded-xl border border-(--color-bg-border) px-3 py-2 text-xs font-bold text-(--color-text-secondary) hover:bg-(--color-bg-base)"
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
              Big Screen:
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

        {/* Desktop Keyboard Shortcuts Hint */}
        <div className="mt-2.5 hidden flex-wrap items-center gap-2 border-t border-(--color-bg-border) pt-2 text-[11px] text-(--color-text-muted) lg:flex">
          <span className="font-bold uppercase">Shortcuts:</span>
          <span>
            <kbd className="rounded bg-(--color-bg-base) px-1.5 py-0.5 font-mono font-bold">
              ↑/↓
            </kbd>{" "}
            bid
          </span>
          <span>
            <kbd className="rounded bg-(--color-bg-base) px-1.5 py-0.5 font-mono font-bold">
              S
            </kbd>{" "}
            sell
          </span>
          <span>
            <kbd className="rounded bg-(--color-bg-base) px-1.5 py-0.5 font-mono font-bold">
              N
            </kbd>{" "}
            next
          </span>
          <span>
            <kbd className="rounded bg-(--color-bg-base) px-1.5 py-0.5 font-mono font-bold">
              R
            </kbd>{" "}
            randomize
          </span>
          <span>
            <kbd className="rounded bg-(--color-bg-base) px-1.5 py-0.5 font-mono font-bold">
              U
            </kbd>{" "}
            undo last sale
          </span>
          <span>
            <kbd className="rounded bg-(--color-bg-base) px-1.5 py-0.5 font-mono font-bold">
              F
            </kbd>{" "}
            find player
          </span>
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

      {/* Main Responsive 12-Col Grid */}
      <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
        {/* Left 8 Columns: Active Lot / Randomizer, Queue, Unsold, Recently Sold */}
        <div className="space-y-4 lg:col-span-8">
          {activeDrawKey && currentLotPlayer ? (
            <AuctionRandomizerOverlay
              candidates={[...availablePlayers, currentLotPlayer]}
              winner={currentLotPlayer}
              triggerKey={activeDrawKey}
              variant="light"
              onComplete={() => setActiveDrawKey(null)}
            />
          ) : currentLot && currentLotPlayer ? (
            <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card) sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-(--color-brand)">
                  <Gavel size={13} />
                  Current Auction Player · Round {currentLotPlayer.roundNumber}
                </span>
                <span className="rounded-full bg-(--color-bg-base) px-2.5 py-0.5 text-[11px] font-semibold text-(--color-text-secondary)">
                  {snapshot.poolSummary.available} player(s) remaining
                </span>
              </div>

              <div className="mt-3 grid gap-4 md:grid-cols-[1fr_minmax(280px,340px)] md:items-center">
                {/* Player Info */}
                <div className="flex items-start gap-3.5">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-(--color-navy)/10 text-xl font-black text-(--color-navy) sm:h-20 sm:w-20 sm:text-2xl">
                    {currentLotPlayer.playerNameSnapshot
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-2xl font-black text-(--color-text-primary) sm:text-3xl">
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
                </div>

                {/* Live Bid Box with - / Amount / + Stepper */}
                <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-base) p-3.5 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-(--color-text-muted)">
                    Live Bid
                  </p>

                  <div className="mt-2 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease bid amount"
                      disabled={bidAmount <= minValidBid}
                      onClick={handleDecrementBid}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-(--color-bg-border) bg-(--color-bg-card) text-(--color-text-primary) transition hover:bg-(--color-navy) hover:text-white disabled:opacity-40"
                    >
                      <Minus size={18} />
                    </button>

                    <input
                      type="number"
                      aria-label="Next Bid Amount"
                      min={minValidBid}
                      value={bidAmount}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setBidAmount(Number.isFinite(val) ? val : minValidBid);
                      }}
                      className="h-11 w-full min-w-0 rounded-xl border border-(--color-bg-border) bg-(--color-bg-card) px-2 text-center text-2xl font-black tabular-nums text-(--color-brand) outline-none focus:border-(--color-brand)"
                    />

                    <button
                      type="button"
                      aria-label="Increase bid amount"
                      onClick={handleIncrementBid}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-(--color-bg-border) bg-(--color-bg-card) text-(--color-text-primary) transition hover:bg-(--color-navy) hover:text-white"
                    >
                      <Plus size={18} />
                    </button>
                  </div>

                  <p className="mt-2 text-xs font-semibold text-(--color-text-secondary)">
                    {currentLot.highestBidderTeamId
                      ? `${teamMap.get(currentLot.highestBidderTeamId)?.name ?? "Team"} holds the bid (${formatAuctionCurrency(currentLot.currentBidAmount)})`
                      : isAmountRaisedWithoutTeam
                        ? "Bid taken — no team named"
                        : `No bids yet — opens at ${formatAuctionCurrency(currentLotPlayer.basePrice)}`}
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase text-(--color-text-muted)">
                      Jump
                    </span>
                    {auction.config.bidIncrements.map((inc) => (
                      <button
                        key={inc}
                        type="button"
                        onClick={() =>
                          setBidAmount((prev) =>
                            Math.max(prev, currentLot.currentBidAmount) + inc,
                          )
                        }
                        className="rounded-lg border border-(--color-bg-border) bg-(--color-bg-card) px-2.5 py-1 text-xs font-bold tabular-nums text-(--color-text-primary) hover:border-(--color-brand)"
                      >
                        +{formatAuctionCurrency(inc)}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[10px] text-(--color-text-muted)">
                    base {formatAuctionCurrency(currentLotPlayer.basePrice)} · tap
                    the amount to type it
                  </p>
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
                      bidAmount < canPlaceBidAtLeast ||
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
                          borderLeftWidth: "5px",
                          borderLeftColor: team.primaryColor,
                          backgroundColor: isHolder
                            ? `${team.primaryColor}1A`
                            : "var(--color-bg-base)",
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-black text-(--color-text-primary)">
                            {team.name}
                          </span>
                          <span className="shrink-0 text-[11px] font-bold text-(--color-text-secondary)">
                            {team.boughtCount}/{auction.config.maxAuctionPlayers}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-semibold tabular-nums text-(--color-text-secondary)">
                          {isFull
                            ? "Squad Full"
                            : isHolder
                              ? `Holds bid · ${formatAuctionCurrency(currentLot.currentBidAmount)}`
                              : `max ${formatAuctionCurrency(team.maxBid)}`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Lot Action Buttons */}
              <div className="mt-4 flex flex-col gap-3 border-t border-(--color-bg-border) pt-4 sm:flex-row sm:items-center sm:justify-between">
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
                            body: {
                              expectedLotVersion: currentLot.lotVersion,
                              ...(autoNext && randomizeMode
                                ? { randomizeNext: true }
                                : {}),
                            },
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
                            body: {
                              expectedLotVersion: currentLot.lotVersion,
                              ...(autoNext && randomizeMode
                                ? { randomizeNext: true }
                                : {}),
                            },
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
                            body: {
                              expectedLotVersion: currentLot.lotVersion,
                              ...(autoNext && randomizeMode
                                ? { randomizeNext: true }
                                : {}),
                            },
                          }).unwrap(),
                        "Could not park player.",
                        "Player parked for later.",
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-(--color-bg-border) px-3.5 py-2 text-xs font-bold text-(--color-text-secondary) disabled:opacity-45"
                  >
                    <Pause size={13} />
                    Park
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-(--color-text-secondary)">
                    <input
                      type="checkbox"
                      checked={autoNext}
                      onChange={(e) => setAutoNext(e.target.checked)}
                    />
                    Auto Next
                  </label>
                  {autoNext && (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-(--color-text-secondary)">
                      <input
                        type="checkbox"
                        checked={randomizeMode}
                        onChange={(e) => setRandomizeMode(e.target.checked)}
                      />
                      Random draw
                    </label>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-6 shadow-(--shadow-card)">
              <h2 className="text-lg font-black text-(--color-text-primary)">
                {isCompleted
                  ? "Auction Completed & Imported"
                  : "No Active Player on the Block"}
              </h2>
              <p className="mt-1 text-xs text-(--color-text-secondary)">
                {isCompleted
                  ? "Squads imported into tournament. Your teams and captains are ready for fixtures."
                  : "Pick the next player sequentially, spin the animated Randomizer, or choose anyone from Up Next below."}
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
                            body: { autoNext, drawMode: "SEQUENTIAL" },
                          }).unwrap(),
                        "No available players remaining.",
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-(--color-brand) px-4 py-2.5 text-xs font-bold text-white disabled:opacity-45"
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
                            body: {
                              randomize: true,
                              drawMode: "RANDOM",
                              autoNext,
                            },
                          }).unwrap(),
                        "No available players remaining.",
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-(--color-brand) bg-(--color-brand)/10 px-4 py-2.5 text-xs font-bold text-(--color-brand) disabled:opacity-45"
                  >
                    <Dices size={14} />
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
                      className="inline-flex items-center gap-1.5 rounded-xl bg-(--color-navy) px-3.5 py-2.5 text-xs font-bold text-white disabled:opacity-45"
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

          {/* Player Queue + Unsold Put Back */}
          <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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
              <div className="flex items-center gap-2 rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-2.5 py-1.5">
                <Search size={13} className="text-(--color-text-muted)" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={poolSearch}
                  onChange={(e) => setPoolSearch(e.target.value)}
                  placeholder="Find player... (F)"
                  className="w-full min-w-0 bg-transparent text-xs text-(--color-text-primary) outline-none sm:w-44"
                />
              </div>
            </div>

            <div className="mt-3 max-h-80 space-y-2 overflow-y-auto">
              {filteredPool.map((p) => {
                const canBringToBlock =
                  !currentLot &&
                  isLive &&
                  (p.status === AUCTION_PLAYER_STATUSES.AVAILABLE ||
                    p.status === AUCTION_PLAYER_STATUSES.PARKED);
                const canPutBack =
                  (isLive || isPaused) &&
                  (p.status === AUCTION_PLAYER_STATUSES.UNSOLD ||
                    p.status === AUCTION_PLAYER_STATUSES.PARKED);
                const buyer = p.soldToTeamId
                  ? teamMap.get(p.soldToTeamId)
                  : null;
                return (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-(--color-text-primary)">
                        {p.playerNameSnapshot}
                      </p>
                      <p className="text-[11px] text-(--color-text-secondary)">
                        {p.status} · Base {formatAuctionCurrency(p.basePrice)}
                        {buyer && p.soldPrice !== null
                          ? ` · Sold to ${buyer.name} (${formatAuctionCurrency(p.soldPrice)})`
                          : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {canPutBack && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void runAction(
                              () =>
                                putBack({
                                  auctionId,
                                  auctionPlayerId: p.id,
                                }).unwrap(),
                              "Unable to put player back.",
                              `${p.playerNameSnapshot} returned to Up Next.`,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-(--color-bg-border) bg-(--color-bg-card) px-2.5 py-1 text-[11px] font-bold text-(--color-text-primary) hover:border-(--color-brand)"
                        >
                          <RotateCcw size={11} />
                          Put back
                        </button>
                      )}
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
                  </div>
                );
              })}
              {filteredPool.length === 0 && (
                <p className="py-4 text-center text-xs text-(--color-text-muted)">
                  No players match this filter.
                </p>
              )}
            </div>

            {/* Unsold quick strip when viewing Up Next */}
            {poolFilter === "AVAILABLE" && unsoldPlayers.length > 0 && (
              <div className="mt-4 border-t border-(--color-bg-border) pt-3">
                <p className="mb-2 text-[11px] font-bold uppercase text-(--color-text-muted)">
                  Sitting out this round ({unsoldPlayers.length})
                </p>
                <div className="space-y-1.5">
                  {unsoldPlayers.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-amber-50/80 px-3 py-2 text-xs"
                    >
                      <span className="truncate font-semibold text-amber-900">
                        {p.playerNameSnapshot}
                      </span>
                      <button
                        type="button"
                        disabled={isBusy || isCompleted}
                        onClick={() =>
                          void runAction(
                            () =>
                              putBack({
                                auctionId,
                                auctionPlayerId: p.id,
                              }).unwrap(),
                            "Unable to put player back.",
                            `${p.playerNameSnapshot} returned to Up Next.`,
                          )
                        }
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-900"
                      >
                        <RotateCcw size={11} />
                        Put back
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Recently Sold */}
          {recentlySold.length > 0 && (
            <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)">
              <h3 className="flex items-center gap-1.5 text-sm font-black text-(--color-text-primary)">
                <CheckCircle2 size={15} className="text-emerald-600" />
                Recently Sold
              </h3>
              <div className="mt-3 space-y-2">
                {recentlySold.slice(0, 5).map((item) => (
                  <div
                    key={item.player.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-(--color-text-primary)">
                        {item.player.playerNameSnapshot}
                      </p>
                      <p className="text-[11px] font-semibold text-(--color-text-secondary)">
                        {item.teamName ?? "Team"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-xs font-black text-emerald-700">
                        {formatAuctionCurrency(item.soldPrice)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void handleShareSale(
                            item.player.playerNameSnapshot,
                            item.teamName,
                            item.soldPrice,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-(--color-bg-border) bg-(--color-bg-card) px-2 py-1 text-[11px] font-bold text-(--color-text-secondary)"
                      >
                        <Share2 size={11} />
                        Share
                      </button>
                      {item.canUndo && !isCompleted && (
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
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-900"
                        >
                          <Undo2 size={11} />
                          Undo
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right 4 Columns (Sticky on Desktop): Team Balances, Parked, Activity, Finalize */}
        <div className="space-y-4 lg:sticky lg:top-4 lg:col-span-4">
          <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)">
            <h3 className="flex items-center gap-1.5 text-sm font-black text-(--color-text-primary)">
              <Users size={15} />
              Team Balances &amp; Bid Limits
            </h3>
            <p className="mt-1 text-[11px] text-(--color-text-muted)">
              Max Bid reserves base price for each remaining required pick.
            </p>

            <div className="mt-3 space-y-2.5">
              {teams.map((team) => (
                <div
                  key={team.id}
                  className="rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) p-3"
                  style={{ borderLeft: `4px solid ${team.primaryColor}` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-black text-(--color-text-primary)">
                      {team.name}
                    </span>
                    <span className="shrink-0 text-[11px] font-semibold text-(--color-text-secondary)">
                      {team.boughtCount} in squad
                      {team.remainingMinSlots > 0 && (
                        <span className="ml-1 font-bold text-amber-700">
                          · needs {team.remainingMinSlots}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-(--color-text-muted)">
                        Remaining
                      </p>
                      <p className="font-black tabular-nums text-(--color-text-primary)">
                        {formatAuctionCurrency(team.remainingPurse)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold uppercase text-(--color-text-muted)">
                        Max Bid
                      </p>
                      <p className="font-black tabular-nums text-(--color-brand)">
                        {formatAuctionCurrency(team.maxBid)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Parked Panel */}
          <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)">
            <h3 className="flex items-center gap-1.5 text-sm font-black text-(--color-text-primary)">
              <Pause size={14} />
              Parked ({parkedPlayers.length})
            </h3>
            {parkedPlayers.length === 0 ? (
              <p className="mt-2 text-xs text-(--color-text-muted)">
                No players parked. Park a player on the block to bring them back
                later.
              </p>
            ) : (
              <div className="mt-2.5 space-y-2">
                {parkedPlayers.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-(--color-bg-base) px-3 py-2 text-xs"
                  >
                    <span className="truncate font-bold text-(--color-text-primary)">
                      {p.playerNameSnapshot}
                    </span>
                    <button
                      type="button"
                      disabled={isBusy || isCompleted}
                      onClick={() =>
                        void runAction(
                          () =>
                            putBack({
                              auctionId,
                              auctionPlayerId: p.id,
                            }).unwrap(),
                          "Unable to put player back.",
                        )
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-(--color-bg-border) bg-(--color-bg-card) px-2 py-1 text-[11px] font-bold"
                    >
                      <RotateCcw size={11} />
                      Put back
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Activity Feed */}
          {snapshot.recentActivity && snapshot.recentActivity.length > 0 && (
            <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)">
              <h3 className="flex items-center gap-1.5 text-sm font-black text-(--color-text-primary)">
                <History size={14} />
                Recent Activity
              </h3>
              <ul className="mt-2.5 max-h-60 space-y-2 overflow-y-auto text-xs">
                {snapshot.recentActivity.slice(0, 12).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-2 border-b border-(--color-bg-border) pb-1.5 last:border-b-0 last:pb-0"
                  >
                    <span className="text-(--color-text-secondary)">
                      {formatActivityText(item)}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-(--color-text-muted)">
                      {formatActivityTime(item.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Finalize & Import Card */}
          {!isCompleted && (
            <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)">
              <h3 className="text-sm font-black text-(--color-text-primary)">
                Complete &amp; Import Squads
              </h3>
              <p className="mt-1 text-xs text-(--color-text-secondary)">
                Creates tournament teams, captain roles, and player memberships
                atomically.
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
                {isFinalizing ? "Importing Squads..." : "Finalize & Import"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
