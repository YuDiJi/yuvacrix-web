"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Award, Clock, Radio, Trophy, Users } from "lucide-react";

import type { AuctionStreamStatus } from "@/hooks/useAuctionStream";
import {
  formatAuctionCurrency,
  formatSportSummaryEntries,
} from "@/lib/auction-format";
import {
  AUCTION_SCREEN_SCENES,
  AUCTION_STATUSES,
  type AuctionScreenPayload,
  type AuctionScreenScene,
} from "@/types/auction";

export interface AuctionBigScreenProps {
  payload: AuctionScreenPayload;
  connectionState?: AuctionStreamStatus | "completed";
}

function resolveEffectiveScene(payload: AuctionScreenPayload): AuctionScreenScene {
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
    teams,
    topBuys,
    recentBids,
    poolSummary,
  } = payload;
  const { screenState, currentLot } = auction;
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (auction.status !== AUCTION_STATUSES.PAUSED || !screenState.pauseEndsAt) {
      return;
    }
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [auction.status, screenState.pauseEndsAt]);

  const teamMap = useMemo(
    () => new Map(teams.map((t) => [t.id, t])),
    [teams],
  );
  const effectiveScene = resolveEffectiveScene(payload);
  const leadingTeam = currentLot?.highestBidderTeamId
    ? teamMap.get(currentLot.highestBidderTeamId) ?? null
    : null;
  const spotlightTeam =
    (screenState.spotlightTeamId
      ? teamMap.get(screenState.spotlightTeamId)
      : null) ??
    teams[0] ??
    null;

  const totalSpent = useMemo(
    () =>
      teams.reduce(
        (sum, t) => sum + Math.max(0, t.startingPurse - t.remainingPurse),
        0,
      ),
    [teams],
  );

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100">
      {/* Top Broadcast Header */}
      <header className="border-b border-white/10 bg-[#111827]/90 px-6 py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                <Radio size={12} />
                ON AIR · {effectiveScene.replace(/_/g, " ")}
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold uppercase text-slate-300">
                {auction.sportType}
              </span>
              <span className="text-xs text-slate-400">
                {connectionState === "connected" ? "Live SSE" : connectionState}
              </span>
            </div>
            <h1 className="mt-1 text-2xl font-black tracking-tight text-white">
              {auction.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-300">
            <div className="rounded-xl bg-white/5 px-3 py-2">
              Sold:{" "}
              <strong className="text-white">
                {poolSummary.sold} / {poolSummary.total}
              </strong>
            </div>
            <div className="rounded-xl bg-white/5 px-3 py-2">
              Available:{" "}
              <strong className="text-white">{poolSummary.available}</strong>
            </div>
            <div className="rounded-xl bg-white/5 px-3 py-2">
              Unsold:{" "}
              <strong className="text-white">
                {poolSummary.unsold + poolSummary.parked}
              </strong>
            </div>
          </div>
        </div>
      </header>

      {/* Pause Banner */}
      {auction.status === AUCTION_STATUSES.PAUSED && (
        <div className="border-b border-amber-400/30 bg-amber-500/15 px-6 py-3">
          <div className="mx-auto flex max-w-7xl items-center justify-center gap-3 text-sm font-bold text-amber-200">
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

      {/* Scene Stage */}
      <main className="mx-auto max-w-7xl px-6 py-8">
        {effectiveScene === AUCTION_SCREEN_SCENES.PLAYER_CARD &&
          currentLot &&
          currentLotPlayer && (
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="rounded-3xl border border-white/10 bg-[#151E32] p-8 lg:col-span-2">
                <div className="flex flex-wrap items-start justify-between gap-6">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-lime-400">
                      On The Block · Round {currentLotPlayer.roundNumber}
                    </p>
                    <h2 className="mt-2 text-4xl font-black text-white">
                      {currentLotPlayer.playerNameSnapshot}
                    </h2>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-200">
                        Base {formatAuctionCurrency(currentLotPlayer.basePrice)}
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

                  <div className="min-w-[260px] rounded-2xl border border-white/10 bg-[#0B1120] p-6 text-center">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Current Bid
                    </p>
                    <p className="mt-2 text-5xl font-black text-lime-400">
                      {formatAuctionCurrency(currentLot.currentBidAmount)}
                    </p>
                    {leadingTeam ? (
                      <div
                        className="mt-4 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-black text-white"
                        style={{ backgroundColor: leadingTeam.primaryColor }}
                      >
                        {leadingTeam.name} holds the bid
                      </div>
                    ) : (
                      <p className="mt-4 text-xs font-semibold text-slate-400">
                        Awaiting opening bid
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {screenState.showBidHistory && (
                <div className="rounded-3xl border border-white/10 bg-[#151E32] p-6">
                  <h3 className="text-sm font-black uppercase tracking-wider text-slate-300">
                    Recent Bids
                  </h3>
                  <div className="mt-4 space-y-2.5">
                    {recentBids.slice(0, 8).map((bid) => {
                      const bidTeam = bid.auctionTeamId
                        ? teamMap.get(bid.auctionTeamId)
                        : null;
                      return (
                        <div
                          key={bid.id}
                          className="flex items-center justify-between rounded-xl bg-white/5 px-3.5 py-2.5 text-xs"
                        >
                          <span className="font-bold text-white">
                            {bidTeam?.name ?? bid.actionType}
                          </span>
                          <span className="font-mono font-bold text-lime-300">
                            {formatAuctionCurrency(bid.amount)}
                          </span>
                        </div>
                      );
                    })}
                    {recentBids.length === 0 && (
                      <p className="text-xs text-slate-400">
                        No bid events recorded yet.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

        {effectiveScene === AUCTION_SCREEN_SCENES.TEAM_PURSES && (
          <div className="rounded-3xl border border-white/10 bg-[#151E32] p-8">
            <h2 className="text-xl font-black uppercase tracking-wider text-white">
              Team Purses
            </h2>
            <div className="mt-6 space-y-5">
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
                return (
                  <div key={team.id} className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: team.primaryColor }}
                        />
                        <span className="font-black text-white">
                          {team.name}
                        </span>
                        <span className="text-xs text-slate-400">
                          {team.boughtCount} of{" "}
                          {auction.config.maxAuctionPlayers} + C
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-xs">
                        {screenState.showMaxBid && (
                          <span className="text-slate-300">
                            Max Bid{" "}
                            <strong className="text-lime-300">
                              {formatAuctionCurrency(team.maxBid)}
                            </strong>
                          </span>
                        )}
                        <span className="font-mono text-base font-black text-white">
                          {formatAuctionCurrency(team.remainingPurse)}
                        </span>
                      </div>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${ratio}%`,
                          backgroundColor: team.primaryColor,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {effectiveScene === AUCTION_SCREEN_SCENES.TEAM_SQUAD && spotlightTeam && (
          <div className="rounded-3xl border border-white/10 bg-[#151E32] p-8">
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
                  {auction.config.maxAuctionPlayers} auction picks (+1 Captain)
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase text-slate-400">Purse Left</p>
                <p className="text-2xl font-black text-lime-400">
                  {formatAuctionCurrency(spotlightTeam.remainingPurse)}
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {topBuys
                .filter((p) => p.soldToTeamId === spotlightTeam.id)
                .map((player) => (
                  <div
                    key={player.id}
                    className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3"
                  >
                    <span className="font-bold text-white">
                      {player.playerNameSnapshot}
                    </span>
                    <span className="font-mono text-sm font-bold text-lime-300">
                      {formatAuctionCurrency(player.soldPrice ?? 0)}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        )}

        {effectiveScene === AUCTION_SCREEN_SCENES.TOP_BUYS && (
          <div className="rounded-3xl border border-white/10 bg-[#151E32] p-8">
            <h2 className="flex items-center gap-2 text-xl font-black uppercase tracking-wider text-white">
              <Award size={20} className="text-lime-400" />
              Top Buys
            </h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {topBuys.map((player, index) => {
                const winner = player.soldToTeamId
                  ? teamMap.get(player.soldToTeamId)
                  : null;
                return (
                  <div
                    key={player.id}
                    className="flex items-center justify-between rounded-2xl bg-white/5 px-5 py-4"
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
                  </div>
                );
              })}
              {topBuys.length === 0 && (
                <p className="text-sm text-slate-400">
                  No players sold yet.
                </p>
              )}
            </div>
          </div>
        )}

        {effectiveScene === AUCTION_SCREEN_SCENES.RESULTS && (
          <div className="space-y-6 rounded-3xl border border-white/10 bg-[#151E32] p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="flex items-center gap-2 text-2xl font-black uppercase tracking-wider text-white">
                <Trophy size={22} className="text-lime-400" />
                Final Results
              </h2>
              <div className="flex flex-wrap gap-3 text-xs">
                <div className="rounded-xl bg-white/5 px-4 py-2">
                  Players Sold:{" "}
                  <strong className="text-white">{poolSummary.sold}</strong>
                </div>
                <div className="rounded-xl bg-white/5 px-4 py-2">
                  Total Spend:{" "}
                  <strong className="text-lime-300">
                    {formatAuctionCurrency(totalSpent)}
                  </strong>
                </div>
                <div className="rounded-xl bg-white/5 px-4 py-2">
                  Teams: <strong className="text-white">{teams.length}</strong>
                </div>
              </div>
            </div>

            {topBuys[0] && (
              <div className="rounded-2xl border border-lime-400/30 bg-lime-400/10 p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-lime-300">
                  Most Valuable Buy
                </p>
                <div className="mt-1 flex items-center justify-between">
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
                <div
                  key={team.id}
                  className="rounded-2xl bg-white/5 p-4 text-sm"
                >
                  <div className="flex items-center gap-2 font-black text-white">
                    <Users size={15} style={{ color: team.primaryColor }} />
                    {team.name}
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    {team.boughtCount} bought + 1 Captain · Purse Left{" "}
                    {formatAuctionCurrency(team.remainingPurse)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
