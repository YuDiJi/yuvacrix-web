"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Play, Trash2, Users, AlertTriangle } from "lucide-react";

import {
  useAddAuctionPlayerMutation,
  useAddAuctionTeamMutation,
  useCancelAuctionMutation,
  useGoLiveAuctionMutation,
  useRemoveAuctionPlayerMutation,
  useRemoveAuctionTeamMutation,
} from "@/store/api/auctionApi";
import type { AuctionStateResponse } from "@/types/auction";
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

function formatCurrency(value: number): string {
  return value.toLocaleString("en-IN");
}

function formatSportSummary(summary: Record<string, unknown>): string[] {
  return Object.entries(summary)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `${k.replace(/([A-Z])/g, " $1").trim()}: ${String(v)}`);
}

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

  // Team form state
  const [teamName, setTeamName] = useState("");
  const [shortName, setShortName] = useState("");
  const [primaryColor, setPrimaryColor] = useState(COLOR_PRESETS[0]);
  const [selectedCaptain, setSelectedCaptain] = useState<{
    id: string;
    fullName: string;
  } | null>(null);

  // Player pool form state
  const [selectedPoolPlayer, setSelectedPoolPlayer] = useState<{
    id: string;
    fullName: string;
  } | null>(null);
  const [basePrice, setBasePrice] = useState(auction.config.defaultBasePrice);
  const [category, setCategory] = useState("");
  const [badge, setBadge] = useState("");

  const [addTeam, { isLoading: isAddingTeam }] = useAddAuctionTeamMutation();
  const [removeTeam] = useRemoveAuctionTeamMutation();
  const [addPlayer, { isLoading: isAddingPlayer }] =
    useAddAuctionPlayerMutation();
  const [removePlayer] = useRemoveAuctionPlayerMutation();
  const [goLive, { isLoading: isGoingLive }] = useGoLiveAuctionMutation();
  const [cancelAuction, { isLoading: isCancelling }] =
    useCancelAuctionMutation();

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
    try {
      await addTeam({
        auctionId: auction.id,
        body: {
          name: teamName.trim(),
          shortName: shortName.trim() || undefined,
          primaryColor,
          captainPlayerId: selectedCaptain.id,
        },
      }).unwrap();
      setTeamName("");
      setShortName("");
      setSelectedCaptain(null);
    } catch {
      setErrorMessage("Could not add team. Ensure name and captain are unique.");
    }
  }

  async function handleAddPlayer(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPoolPlayer?.id) {
      setErrorMessage("Please select or create a player to add to the pool.");
      return;
    }
    setErrorMessage("");
    try {
      await addPlayer({
        auctionId: auction.id,
        body: {
          playerId: selectedPoolPlayer.id,
          basePrice,
          category: category.trim() || undefined,
          badge: badge.trim() || undefined,
        },
      }).unwrap();
      setSelectedPoolPlayer(null);
      setCategory("");
      setBadge("");
      setBasePrice(auction.config.defaultBasePrice);
    } catch {
      setErrorMessage("Could not add player to pool.");
    }
  }

  async function handleGoLive() {
    setErrorMessage("");
    try {
      await goLive(auction.id).unwrap();
      onGoLiveSuccess?.();
    } catch {
      setErrorMessage("Auction failed readiness checks.");
    }
  }

  async function handleCancel() {
    setErrorMessage("");
    try {
      await cancelAuction(auction.id).unwrap();
      onCancelSuccess?.();
    } catch {
      setErrorMessage("Unable to cancel auction.");
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4">
      {/* Header & Readiness Bar */}
      <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-block rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-700">
              {auction.sportType} · {auction.status}
            </span>
            <h1 className="mt-1 text-xl font-black text-(--color-text-primary)">
              {auction.title}
            </h1>
            <p className="text-xs text-(--color-text-secondary)">
              Purse {formatCurrency(auction.config.startingPurse)} ·{" "}
              {auction.config.minAuctionPlayers}–{auction.config.maxAuctionPlayers} picks/team · Base{" "}
              {formatCurrency(auction.config.defaultBasePrice)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isCancelling}
              onClick={() => void handleCancel()}
              className="rounded-xl border border-(--color-bg-border) px-3 py-2 text-xs font-bold text-(--color-text-secondary)"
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

        <div className="mt-3 border-t border-(--color-bg-border) pt-3">
          {readiness.ready ? (
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 size={14} />
              Ready to go live ({teams.length} teams, {players.length} players in pool).
            </p>
          ) : (
            <ul className="space-y-1 text-xs font-medium text-amber-700">
              {readiness.reasons.map((reason) => (
                <li key={reason} className="flex items-center gap-1.5">
                  <AlertTriangle size={13} />
                  {READINESS_LABELS[reason] ?? reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-(--color-live)/30 bg-(--color-live)/10 px-3 py-2 text-xs font-semibold text-(--color-live)">
          {errorMessage}
        </div>
      )}

      {/* Setup Tabs */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("teams")}
          className={`rounded-xl px-4 py-2 text-xs font-bold ${
            activeTab === "teams"
              ? "bg-(--color-navy) text-white"
              : "border border-(--color-bg-border) bg-(--color-bg-card) text-(--color-text-secondary)"
          }`}
        >
          Teams &amp; Captains ({teams.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("players")}
          className={`rounded-xl px-4 py-2 text-xs font-bold ${
            activeTab === "players"
              ? "bg-(--color-navy) text-white"
              : "border border-(--color-bg-border) bg-(--color-bg-card) text-(--color-text-secondary)"
          }`}
        >
          Players ({players.length})
        </button>
      </div>

      {activeTab === "teams" ? (
        <div className="space-y-4">
          <form
            onSubmit={(e) => void handleAddTeam(e)}
            className="space-y-3 rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)"
          >
            <h2 className="text-sm font-bold text-(--color-text-primary)">
              Add Team &amp; Captain
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="Franchise / Team name"
                className="rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm text-(--color-text-primary)"
              />
              <input
                type="text"
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder="Short name (e.g. ALP)"
                maxLength={20}
                className="rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm text-(--color-text-primary)"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-(--color-text-secondary)">
                Color:
              </span>
              {COLOR_PRESETS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Select color ${color}`}
                  onClick={() => setPrimaryColor(color)}
                  className={`h-6 w-6 rounded-full border-2 ${
                    primaryColor === color ? "border-(--color-text-primary)" : "border-transparent"
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>

            <div>
              <p className="mb-1 text-xs font-semibold text-(--color-text-secondary)">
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
              className="rounded-xl bg-(--color-brand) px-4 py-2 text-xs font-bold text-white"
            >
              {isAddingTeam ? "Adding..." : "Add Team"}
            </button>
          </form>

          <div className="grid gap-3 sm:grid-cols-2">
            {teams.map((team) => (
              <div
                key={team.id}
                className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-black text-white"
                      style={{ backgroundColor: team.primaryColor }}
                    >
                      <Users size={15} />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-(--color-text-primary)">
                        {team.name}
                      </h3>
                      <p className="text-xs text-(--color-text-secondary)">
                        {team.boughtCount} of {auction.config.minAuctionPlayers} picks · Max Bid{" "}
                        {formatCurrency(team.maxBid)}
                      </p>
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
                    className="rounded-lg p-1.5 text-(--color-text-muted) hover:text-(--color-live)"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <form
            onSubmit={(e) => void handleAddPlayer(e)}
            className="space-y-3 rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)"
          >
            <h2 className="text-sm font-bold text-(--color-text-primary)">
              Add Player to Pool
            </h2>

            <PlayerPicker
              sportType={auction.sportType}
              actorUserId={actorUserId}
              selectedPlayer={selectedPoolPlayer?.id ? selectedPoolPlayer : null}
              onSelect={(p) => setSelectedPoolPlayer(p.id ? p : null)}
              excludedPlayerIds={excludedPoolIds}
            />

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-xs font-semibold text-(--color-text-secondary)">
                Base Price
                <input
                  type="number"
                  min={auction.config.defaultBasePrice}
                  value={basePrice}
                  onChange={(e) => setBasePrice(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm text-(--color-text-primary)"
                />
              </label>
              <label className="text-xs font-semibold text-(--color-text-secondary)">
                Category (optional)
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Marquee / Grade A"
                  className="mt-1 w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm text-(--color-text-primary)"
                />
              </label>
              <label className="text-xs font-semibold text-(--color-text-secondary)">
                Badge (optional)
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  placeholder="STAR"
                  className="mt-1 w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm text-(--color-text-primary)"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={isAddingPlayer}
              className="rounded-xl bg-(--color-brand) px-4 py-2 text-xs font-bold text-white"
            >
              {isAddingPlayer ? "Adding..." : "Add Player"}
            </button>
          </form>

          <div className="space-y-2">
            {players.map((player) => {
              const summaryChips = formatSportSummary(
                player.sportSummarySnapshot,
              );
              return (
                <div
                  key={player.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-3 shadow-(--shadow-card)"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-(--color-text-primary)">
                        {player.playerNameSnapshot}
                      </span>
                      <span className="rounded-full bg-(--color-bg-base) px-2 py-0.5 text-[11px] font-semibold text-(--color-text-secondary)">
                        Base {formatCurrency(player.basePrice)}
                      </span>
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

                  <button
                    type="button"
                    aria-label={`Remove ${player.playerNameSnapshot}`}
                    onClick={() =>
                      void removePlayer({
                        auctionId: auction.id,
                        auctionPlayerId: player.id,
                      })
                    }
                    className="rounded-lg p-1.5 text-(--color-text-muted) hover:text-(--color-live)"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
