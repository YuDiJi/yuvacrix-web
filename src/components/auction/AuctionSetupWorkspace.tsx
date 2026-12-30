"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Play,
  Trash2,
  Users,
  AlertTriangle,
  ArrowRight,
  Lock,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

import {
  useAddAuctionPlayerMutation,
  useAddAuctionTeamMutation,
  useCancelAuctionMutation,
  useGoLiveAuctionMutation,
  useRemoveAuctionPlayerMutation,
  useRemoveAuctionTeamMutation,
  useUpdateAuctionPlayerMutation,
} from "@/store/api/auctionApi";
import type { AuctionPlayer, AuctionStateResponse } from "@/types/auction";
import {
  formatAuctionCurrency,
  formatSportSummaryEntries,
  getApiErrorMessage,
} from "@/lib/auction-format";
import { PlayerPicker } from "./PlayerPicker";

const COLOR_PRESETS = [
  "#1E40AF",
  "#DC2626",
  "#0F8F5C",
  "#D97706",
  "#7C3AED",
  "#0891B2",
];

const READINESS_LABELS: Record<string, string> = {
  AT_LEAST_TWO_TEAMS_REQUIRED: "Add at least 2 teams with captains to go live.",
  INSUFFICIENT_PLAYER_POOL_FOR_MIN_SQUADS:
    "Add more players to cover minimum picks across all teams.",
  TEAM_PURSE_BELOW_MIN_SQUAD_COST:
    "One or more teams lack enough purse for minimum picks at base price.",
};

export interface AuctionSetupWorkspaceProps {
  state: AuctionStateResponse;
  actorUserId?: string;
  onGoLiveSuccess?: () => void;
  onCancelSuccess?: () => void;
}

export function AuctionSetupWorkspace({
  state,
  actorUserId,
  onGoLiveSuccess,
  onCancelSuccess,
}: AuctionSetupWorkspaceProps) {
  const { auction, teams, players, readiness } = state;
  const [activeTab, setActiveTab] = useState<"teams" | "players">("teams");
  const [errorMessage, setErrorMessage] = useState("");
  const [statusNotice, setStatusNotice] = useState("");

  // Team form state
  const [teamName, setTeamName] = useState("");
  const [shortName, setShortName] = useState("");
  const [startingPurse, setStartingPurse] = useState(
    auction.config.startingPurse,
  );
  const [primaryColor, setPrimaryColor] = useState(COLOR_PRESETS[0]);
  const [selectedCaptain, setSelectedCaptain] = useState<{
    id: string;
    fullName: string;
  } | null>(null);

  // Default optional metadata for quick-adding players
  const [showDefaultMeta, setShowDefaultMeta] = useState(false);
  const [basePrice, setBasePrice] = useState(auction.config.defaultBasePrice);
  const [category, setCategory] = useState("");
  const [badge, setBadge] = useState("");
  const [jerseyName, setJerseyName] = useState("");
  const [jerseyNumber, setJerseyNumber] = useState("");
  const [tshirtSize, setTshirtSize] = useState("");

  // Inline edit state for already-added players
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editBasePrice, setEditBasePrice] = useState(
    auction.config.defaultBasePrice,
  );
  const [editCategory, setEditCategory] = useState("");
  const [editBadge, setEditBadge] = useState("");
  const [editJerseyName, setEditJerseyName] = useState("");
  const [editJerseyNumber, setEditJerseyNumber] = useState("");
  const [editTshirtSize, setEditTshirtSize] = useState("");

  const [addTeam, { isLoading: isAddingTeam }] = useAddAuctionTeamMutation();
  const [removeTeam] = useRemoveAuctionTeamMutation();
  const [addPlayer] = useAddAuctionPlayerMutation();
  const [updatePlayer, { isLoading: isUpdatingPlayer }] =
    useUpdateAuctionPlayerMutation();
  const [removePlayer] = useRemoveAuctionPlayerMutation();
  const [goLive, { isLoading: isGoingLive }] = useGoLiveAuctionMutation();
  const [cancelAuction, { isLoading: isCancelling }] =
    useCancelAuctionMutation();

  const playersUnlocked = teams.length >= 2 || readiness.ready;
  const minPlayersNeeded = teams.length * auction.config.minAuctionPlayers;
  const budgetsValid =
    teams.length > 0 &&
    !readiness.reasons.includes("TEAM_PURSE_BELOW_MIN_SQUAD_COST");

  const excludedCaptainIds = useMemo(
    () => new Set(players.map((p) => p.playerId)),
    [players],
  );
  const excludedPoolIds = useMemo(() => {
    const ids = new Set(players.map((p) => p.playerId));
    teams.forEach((t) => ids.add(t.captainPlayerId));
    return ids;
  }, [players, teams]);

  async function handleAddTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCaptain?.id) {
      setErrorMessage("Please select or create a captain for this team.");
      return;
    }
    setErrorMessage("");
    setStatusNotice("");
    try {
      await addTeam({
        auctionId: auction.id,
        body: {
          name: teamName.trim(),
          shortName: shortName.trim() || undefined,
          primaryColor,
          captainPlayerId: selectedCaptain.id,
          ...(startingPurse !== auction.config.startingPurse
            ? { startingPurse }
            : {}),
        },
      }).unwrap();
      setTeamName("");
      setShortName("");
      setStartingPurse(auction.config.startingPurse);
      setSelectedCaptain(null);
      setStatusNotice(`Added team "${teamName.trim()}".`);
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(
          err,
          "Could not add team. Ensure team name and captain are unique.",
        ),
      );
    }
  }

  async function handleQuickAddPlayer(player: {
    id: string;
    fullName: string;
  }) {
    setErrorMessage("");
    const parsedJersey = jerseyNumber.trim() ? Number(jerseyNumber) : undefined;
    await addPlayer({
      auctionId: auction.id,
      body: {
        playerId: player.id,
        basePrice,
        category: category.trim() || undefined,
        badge: badge.trim() || undefined,
        jerseyName: jerseyName.trim() || undefined,
        jerseyNumber: Number.isFinite(parsedJersey) ? parsedJersey : undefined,
        tshirtSize: tshirtSize || undefined,
      },
    }).unwrap();
    setStatusNotice(`Added ${player.fullName} to the pool.`);
  }

  function startEditPlayer(player: AuctionPlayer) {
    setEditingPlayerId(player.id);
    setEditBasePrice(player.basePrice);
    setEditCategory(player.category ?? "");
    setEditBadge(player.badge ?? "");
    setEditJerseyName(player.jerseyName ?? "");
    setEditJerseyNumber(
      player.jerseyNumber !== null ? String(player.jerseyNumber) : "",
    );
    setEditTshirtSize(player.tshirtSize ?? "");
  }

  async function handleSavePlayerEdit(auctionPlayerId: string) {
    setErrorMessage("");
    const parsedJersey = editJerseyNumber.trim()
      ? Number(editJerseyNumber)
      : undefined;
    try {
      await updatePlayer({
        auctionId: auction.id,
        auctionPlayerId,
        body: {
          basePrice: editBasePrice,
          category: editCategory.trim() || undefined,
          badge: editBadge.trim() || undefined,
          jerseyName: editJerseyName.trim() || undefined,
          jerseyNumber: Number.isFinite(parsedJersey)
            ? parsedJersey
            : undefined,
          tshirtSize: editTshirtSize || undefined,
        },
      }).unwrap();
      setEditingPlayerId(null);
      setStatusNotice("Updated player details.");
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, "Could not update player details."),
      );
    }
  }

  async function handleGoLive() {
    setErrorMessage("");
    try {
      await goLive(auction.id).unwrap();
      onGoLiveSuccess?.();
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, "Auction failed readiness checks."),
      );
    }
  }

  async function handleCancel() {
    setErrorMessage("");
    try {
      await cancelAuction(auction.id).unwrap();
      onCancelSuccess?.();
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err, "Unable to cancel auction."));
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 p-4 sm:p-6">
      {/* Header & Readiness Bar */}
      <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card) sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <span className="inline-block rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-700">
              {auction.sportType} · {auction.status}
            </span>
            <h1 className="mt-1 truncate text-xl font-black text-(--color-text-primary) sm:text-2xl">
              {auction.title}
            </h1>
            <p className="mt-0.5 text-xs text-(--color-text-secondary)">
              Purse {formatAuctionCurrency(auction.config.startingPurse)} ·{" "}
              {auction.config.minAuctionPlayers}–
              {auction.config.maxAuctionPlayers} picks/team · Base{" "}
              {formatAuctionCurrency(auction.config.defaultBasePrice)}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isCancelling}
              onClick={() => void handleCancel()}
              className="rounded-xl border border-(--color-bg-border) px-3.5 py-2 text-xs font-bold text-(--color-text-secondary)"
            >
              Cancel Auction
            </button>
            <button
              type="button"
              disabled={!readiness.ready || isGoingLive}
              onClick={() => void handleGoLive()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-(--color-brand) px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              <Play size={14} />
              {isGoingLive ? "Starting..." : "Go Live"}
            </button>
          </div>
        </div>

        {/* Fixed inline readiness checklist */}
        <div className="mt-3.5 space-y-2 border-t border-(--color-bg-border) pt-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold">
            <span className="text-(--color-text-secondary)">
              Get ready to go live:
            </span>
            <span
              className={`inline-flex items-center gap-1 whitespace-nowrap ${
                teams.length >= 2
                  ? "text-emerald-700"
                  : "text-(--color-text-muted)"
              }`}
            >
              <CheckCircle2 size={14} className="shrink-0" />
              Teams ({teams.length})
            </span>
            <span
              className={`inline-flex items-center gap-1 whitespace-nowrap ${
                playersUnlocked && players.length >= minPlayersNeeded
                  ? "text-emerald-700"
                  : "text-(--color-text-muted)"
              }`}
            >
              <CheckCircle2 size={14} className="shrink-0" />
              Players ({players.length})
            </span>
            <span
              className={`inline-flex items-center gap-1 whitespace-nowrap ${
                budgetsValid ? "text-emerald-700" : "text-(--color-text-muted)"
              }`}
            >
              <CheckCircle2 size={14} className="shrink-0" />
              Budgets
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap text-emerald-700">
              <CheckCircle2 size={14} className="shrink-0" />
              Rules
            </span>
          </div>

          {readiness.ready ? (
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 size={14} className="shrink-0" />
              Ready to go live ({teams.length} teams, {players.length} players in
              pool).
            </p>
          ) : (
            <ul className="space-y-1 text-xs font-medium text-amber-700">
              {readiness.reasons.map((reason) => (
                <li key={reason} className="flex items-start gap-1.5">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                  <span>{READINESS_LABELS[reason] ?? reason}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700"
        >
          {errorMessage}
        </div>
      )}

      {statusNotice && !errorMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700">
          {statusNotice}
        </div>
      )}

      {/* Guided Stepper Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("teams")}
          className={`rounded-xl px-4 py-2 text-xs font-bold ${
            activeTab === "teams"
              ? "bg-(--color-navy) text-white"
              : "border border-(--color-bg-border) bg-(--color-bg-card) text-(--color-text-secondary)"
          }`}
        >
          1. Teams &amp; Captains ({teams.length})
        </button>
        <button
          type="button"
          disabled={!playersUnlocked}
          onClick={() => setActiveTab("players")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50 ${
            activeTab === "players"
              ? "bg-(--color-navy) text-white"
              : "border border-(--color-bg-border) bg-(--color-bg-card) text-(--color-text-secondary)"
          }`}
        >
          {!playersUnlocked && <Lock size={12} />}
          2. Players ({players.length})
        </button>
      </div>

      {activeTab === "teams" ? (
        <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
          {/* Step 1 Form */}
          <form
            onSubmit={(e) => void handleAddTeam(e)}
            className="space-y-4 rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card) sm:p-5 lg:col-span-6"
          >
            <div>
              <h2 className="text-sm font-black text-(--color-text-primary)">
                Step 1 · Add Team &amp; Captain
              </h2>
              <p className="mt-1 text-xs text-(--color-text-secondary)">
                Add at least 2 captains and teams first. Captains start on each
                squad at 0 cost and sit outside the auction pick pool.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
              <label className="flex flex-col gap-1 text-xs font-semibold text-(--color-text-secondary)">
                <span>Team Name</span>
                <input
                  type="text"
                  required
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="Franchise / Team name"
                  className="w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm font-normal text-(--color-text-primary)"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-(--color-text-secondary)">
                <span>Short Name</span>
                <input
                  type="text"
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value)}
                  placeholder="e.g. ALP"
                  maxLength={20}
                  className="w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm font-normal text-(--color-text-primary)"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-(--color-text-secondary)">
                <span>Starting Balance</span>
                <input
                  type="number"
                  min={0}
                  value={startingPurse}
                  onChange={(e) => setStartingPurse(Number(e.target.value))}
                  aria-label="Starting Balance"
                  className="w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm font-normal text-(--color-text-primary)"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-(--color-text-secondary)">
                Color:
              </span>
              {COLOR_PRESETS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Select color ${color}`}
                  onClick={() => setPrimaryColor(color)}
                  className={`h-7 w-7 rounded-full border-2 transition ${
                    primaryColor === color
                      ? "scale-105 border-(--color-text-primary)"
                      : "border-transparent"
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-(--color-text-secondary)">
                Captain (excluded from auction pool)
              </p>
              <PlayerPicker
                sportType={auction.sportType}
                actorUserId={actorUserId}
                selectedPlayer={selectedCaptain?.id ? selectedCaptain : null}
                onSelect={(p) => setSelectedCaptain(p.id ? p : null)}
                excludedPlayerIds={excludedCaptainIds}
                placeholder="Find captain by name or 10-digit mobile..."
              />
            </div>

            <button
              type="submit"
              disabled={isAddingTeam}
              className="w-full rounded-xl bg-(--color-brand) px-4 py-2.5 text-xs font-bold text-white disabled:opacity-60 sm:w-auto"
            >
              {isAddingTeam ? "Adding..." : "Add Team"}
            </button>
          </form>

          {/* Added Teams & Captains List */}
          <div className="space-y-3 lg:col-span-6">
            <div className="flex items-center justify-between px-0.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-(--color-text-muted)">
                Added Teams &amp; Captains ({teams.length})
              </h3>
            </div>

            {teams.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-(--color-bg-border) bg-(--color-bg-card) p-6 text-center text-xs text-(--color-text-muted)">
                No teams added yet. Add at least 2 teams with captains to unlock
                the player pool.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {teams.map((team) => (
                  <div
                    key={team.id}
                    className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)"
                    style={{ borderLeft: `4px solid ${team.primaryColor}` }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black text-white"
                          style={{ backgroundColor: team.primaryColor }}
                        >
                          <Users size={16} />
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-black text-(--color-text-primary)">
                            {team.name}
                          </h3>
                          {team.shortName && (
                            <p className="text-[11px] font-semibold uppercase text-(--color-text-muted)">
                              {team.shortName}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${team.name}`}
                        onClick={() =>
                          void removeTeam({
                            auctionId: auction.id,
                            auctionTeamId: team.id,
                          })
                        }
                        className="shrink-0 rounded-lg p-1.5 text-(--color-text-muted) hover:bg-red-50 hover:text-(--color-live)"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-(--color-bg-border) pt-2.5 text-xs">
                      <div>
                        <p className="text-[10px] font-semibold uppercase text-(--color-text-muted)">
                          Purse
                        </p>
                        <p className="font-bold tabular-nums text-(--color-text-primary)">
                          {formatAuctionCurrency(team.remainingPurse)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase text-(--color-text-muted)">
                          Max Bid
                        </p>
                        <p className="font-bold tabular-nums text-(--color-brand)">
                          {formatAuctionCurrency(team.maxBid)}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] text-(--color-text-muted)">
                      {team.boughtCount} of {auction.config.minAuctionPlayers}{" "}
                      picks (+1 Captain)
                    </p>
                  </div>
                ))}
              </div>
            )}

            {playersUnlocked && (
              <div className="flex flex-col gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-semibold text-emerald-800">
                  Captains &amp; teams added ({teams.length}). Continue to build
                  your player pool.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("players")}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-(--color-navy) px-4 py-2 text-xs font-bold text-white"
                >
                  Continue to Step 2
                  <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
          {/* Left: Direct Search & 1-Click Quick-Add */}
          <div className="space-y-4 rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card) sm:p-5 lg:sticky lg:top-4 lg:col-span-5">
            <div>
              <h2 className="text-sm font-black text-(--color-text-primary)">
                Step 2 · Quick-Add Players to Pool
              </h2>
              <p className="mt-1 text-xs text-(--color-text-secondary)">
                Search by name or 10-digit mobile and tap{" "}
                <strong>+ Add</strong> directly on any result to add multiple
                players rapidly.
              </p>
            </div>

            <PlayerPicker
              mode="quick-add"
              sportType={auction.sportType}
              actorUserId={actorUserId}
              selectedPlayer={null}
              onSelect={() => undefined}
              onQuickAdd={handleQuickAddPlayer}
              excludedPlayerIds={excludedPoolIds}
              placeholder="Type name or 10-digit mobile to quick-add..."
            />

            {/* Collapsible Default Optional Fields */}
            <div className="border-t border-(--color-bg-border) pt-3">
              <button
                type="button"
                onClick={() => setShowDefaultMeta((prev) => !prev)}
                className="flex w-full items-center justify-between text-xs font-bold text-(--color-text-secondary)"
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal size={13} />
                  Default details for next added player (Base{" "}
                  {formatAuctionCurrency(basePrice)})
                </span>
                {showDefaultMeta ? (
                  <ChevronUp size={15} />
                ) : (
                  <ChevronDown size={15} />
                )}
              </button>

              {showDefaultMeta && (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-(--color-text-secondary)">
                    <span>Base Price</span>
                    <input
                      type="number"
                      min={auction.config.defaultBasePrice}
                      value={basePrice}
                      onChange={(e) => setBasePrice(Number(e.target.value))}
                      className="w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm font-normal text-(--color-text-primary)"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-(--color-text-secondary)">
                    <span>Category (optional)</span>
                    <input
                      type="text"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      placeholder="Marquee / Grade A"
                      className="w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm font-normal text-(--color-text-primary)"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-(--color-text-secondary)">
                    <span>Badge (optional)</span>
                    <input
                      type="text"
                      value={badge}
                      onChange={(e) => setBadge(e.target.value)}
                      placeholder="STAR"
                      className="w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm font-normal text-(--color-text-primary)"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-(--color-text-secondary)">
                    <span>Jersey Name (optional)</span>
                    <input
                      type="text"
                      value={jerseyName}
                      onChange={(e) => setJerseyName(e.target.value)}
                      placeholder="e.g. SHAH"
                      maxLength={20}
                      className="w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm font-normal text-(--color-text-primary)"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-(--color-text-secondary)">
                    <span>Jersey # (optional)</span>
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={jerseyNumber}
                      onChange={(e) => setJerseyNumber(e.target.value)}
                      placeholder="e.g. 18"
                      className="w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm font-normal text-(--color-text-primary)"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-(--color-text-secondary)">
                    <span>T-shirt Size (optional)</span>
                    <select
                      value={tshirtSize}
                      onChange={(e) => setTshirtSize(e.target.value)}
                      className="w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm font-normal text-(--color-text-primary)"
                    >
                      <option value="">Not set</option>
                      <option value="S">S</option>
                      <option value="M">M</option>
                      <option value="L">L</option>
                      <option value="XL">XL</option>
                      <option value="XXL">XXL</option>
                    </select>
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Right: Player Pool List */}
          <div className="space-y-2.5 lg:col-span-7">
            <div className="flex items-center justify-between px-0.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-(--color-text-muted)">
                Auction Pool ({players.length} / {minPlayersNeeded} min needed)
              </h3>
            </div>

            {players.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-(--color-bg-border) bg-(--color-bg-card) p-6 text-center text-xs text-(--color-text-muted)">
                No players in pool yet. Use the search box to add players with
                one click.
              </div>
            ) : (
              players.map((player) => {
                const summaryChips = formatSportSummaryEntries(
                  player.sportSummarySnapshot,
                );
                const isEditing = editingPlayerId === player.id;

                return (
                  <div
                    key={player.id}
                    className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-3.5 shadow-(--shadow-card)"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-(--color-text-primary)">
                            {player.playerNameSnapshot}
                          </span>
                          <span className="rounded-full bg-(--color-bg-base) px-2 py-0.5 text-[11px] font-semibold tabular-nums text-(--color-text-secondary)">
                            Base {formatAuctionCurrency(player.basePrice)}
                          </span>
                          {player.category && (
                            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                              {player.category}
                            </span>
                          )}
                          {player.badge && (
                            <span className="rounded-full bg-(--color-brand)/15 px-2 py-0.5 text-[11px] font-bold text-(--color-brand)">
                              {player.badge}
                            </span>
                          )}
                          {summaryChips.map((chip) => (
                            <span
                              key={chip}
                              className="rounded-full bg-(--color-navy)/10 px-2 py-0.5 text-[11px] font-semibold text-(--color-navy)"
                            >
                              {chip}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            isEditing
                              ? setEditingPlayerId(null)
                              : startEditPlayer(player)
                          }
                          className="rounded-lg border border-(--color-bg-border) px-2.5 py-1 text-[11px] font-bold text-(--color-text-secondary) hover:bg-(--color-bg-base)"
                        >
                          {isEditing ? "Close" : "Edit"}
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${player.playerNameSnapshot}`}
                          onClick={() =>
                            void removePlayer({
                              auctionId: auction.id,
                              auctionPlayerId: player.id,
                            })
                          }
                          className="rounded-lg p-1.5 text-(--color-text-muted) hover:bg-red-50 hover:text-(--color-live)"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-(--color-bg-border) pt-3 sm:grid-cols-3 sm:items-end">
                        <label className="flex flex-col gap-1 text-[11px] font-semibold text-(--color-text-secondary)">
                          <span>Base Price</span>
                          <input
                            type="number"
                            min={auction.config.defaultBasePrice}
                            value={editBasePrice}
                            onChange={(e) =>
                              setEditBasePrice(Number(e.target.value))
                            }
                            className="w-full rounded-lg border border-(--color-bg-border) bg-(--color-bg-base) px-2.5 py-1.5 text-xs text-(--color-text-primary)"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] font-semibold text-(--color-text-secondary)">
                          <span>Category</span>
                          <input
                            type="text"
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            placeholder="Marquee / Grade A"
                            className="w-full rounded-lg border border-(--color-bg-border) bg-(--color-bg-base) px-2.5 py-1.5 text-xs text-(--color-text-primary)"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] font-semibold text-(--color-text-secondary)">
                          <span>Badge</span>
                          <input
                            type="text"
                            value={editBadge}
                            onChange={(e) => setEditBadge(e.target.value)}
                            placeholder="STAR"
                            className="w-full rounded-lg border border-(--color-bg-border) bg-(--color-bg-base) px-2.5 py-1.5 text-xs text-(--color-text-primary)"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] font-semibold text-(--color-text-secondary)">
                          <span>Jersey Name</span>
                          <input
                            type="text"
                            value={editJerseyName}
                            onChange={(e) => setEditJerseyName(e.target.value)}
                            placeholder="e.g. SHAH"
                            maxLength={20}
                            className="w-full rounded-lg border border-(--color-bg-border) bg-(--color-bg-base) px-2.5 py-1.5 text-xs text-(--color-text-primary)"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] font-semibold text-(--color-text-secondary)">
                          <span>Jersey #</span>
                          <input
                            type="number"
                            min={0}
                            max={999}
                            value={editJerseyNumber}
                            onChange={(e) =>
                              setEditJerseyNumber(e.target.value)
                            }
                            placeholder="e.g. 18"
                            className="w-full rounded-lg border border-(--color-bg-border) bg-(--color-bg-base) px-2.5 py-1.5 text-xs text-(--color-text-primary)"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] font-semibold text-(--color-text-secondary)">
                          <span>T-shirt Size</span>
                          <select
                            value={editTshirtSize}
                            onChange={(e) => setEditTshirtSize(e.target.value)}
                            className="w-full rounded-lg border border-(--color-bg-border) bg-(--color-bg-base) px-2.5 py-1.5 text-xs text-(--color-text-primary)"
                          >
                            <option value="">Not set</option>
                            <option value="S">S</option>
                            <option value="M">M</option>
                            <option value="L">L</option>
                            <option value="XL">XL</option>
                            <option value="XXL">XXL</option>
                          </select>
                        </label>
                        <div className="sm:col-span-3 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingPlayerId(null)}
                            className="rounded-lg border border-(--color-bg-border) px-3 py-1.5 text-xs font-bold text-(--color-text-secondary)"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={isUpdatingPlayer}
                            onClick={() => void handleSavePlayerEdit(player.id)}
                            className="rounded-lg bg-(--color-brand) px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-60"
                          >
                            {isUpdatingPlayer ? "Saving..." : "Save"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
