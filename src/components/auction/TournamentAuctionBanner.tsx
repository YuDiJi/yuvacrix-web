"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Gavel, Tv } from "lucide-react";

import {
  useCreateAuctionMutation,
  useGetAuctionByTournamentQuery,
} from "@/store/api/auctionApi";
import type { SportType } from "@/types/sport";

export interface TournamentAuctionBannerProps {
  sportType: SportType;
  tournamentId: string;
  tournamentStatus: string;
  teamCount: number;
  fixtureCount: number;
  canManage: boolean;
}

export function TournamentAuctionBanner({
  sportType,
  tournamentId,
  tournamentStatus,
  teamCount,
  fixtureCount,
  canManage,
}: TournamentAuctionBannerProps) {
  const router = useRouter();
  const [showSetupForm, setShowSetupForm] = useState(false);
  const [startingPurse, setStartingPurse] = useState(500000);
  const [minAuctionPlayers, setMinAuctionPlayers] = useState(6);
  const [maxAuctionPlayers, setMaxAuctionPlayers] = useState(10);
  const [defaultBasePrice, setDefaultBasePrice] = useState(10000);
  const [formError, setFormError] = useState("");

  const { data: auction, isLoading } = useGetAuctionByTournamentQuery(
    { sportType, tournamentId },
    { skip: !tournamentId },
  );
  const [createAuction, { isLoading: isCreating }] = useCreateAuctionMutation();

  if (isLoading) {
    return null;
  }

  if (auction) {
    return (
      <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-(--color-brand)/15 text-(--color-brand)">
              <Gavel size={20} />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-(--color-text-muted)">
                Player Auction · {auction.status}
              </p>
              <h3 className="text-sm font-bold text-(--color-text-primary)">
                {auction.title}
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManage && (
              <button
                type="button"
                onClick={() => router.push(`/auctions/${auction.id}`)}
                className="rounded-xl bg-(--color-brand) px-3.5 py-2 text-xs font-bold text-white"
              >
                Open Auction Console
              </button>
            )}
            <button
              type="button"
              onClick={() => router.push(`/auctions/${auction.id}/screen`)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3.5 py-2 text-xs font-bold text-(--color-text-primary)"
            >
              <Tv size={14} />
              Watch Live Screen
            </button>
          </div>
        </div>
      </div>
    );
  }

  const eligibleForNewAuction =
    canManage &&
    tournamentStatus === "DRAFT" &&
    teamCount === 0 &&
    fixtureCount === 0;

  if (!eligibleForNewAuction) {
    return null;
  }

  async function handleCreateAuction(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (minAuctionPlayers > maxAuctionPlayers) {
      setFormError("Min players per team cannot exceed max players.");
      return;
    }

    try {
      const created = await createAuction({
        sportType,
        tournamentId,
        startingPurse,
        minAuctionPlayers,
        maxAuctionPlayers,
        defaultBasePrice,
        bidIncrements: [10000, 25000, 50000],
      }).unwrap();
      router.push(`/auctions/${created.id}`);
    } catch {
      setFormError("Unable to create auction for this tournament.");
    }
  }

  return (
    <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-4 shadow-(--shadow-card)">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-(--color-navy)/10 text-(--color-navy)">
            <Gavel size={20} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-(--color-text-primary)">
              Draft Teams via Live Player Auction
            </h3>
            <p className="text-xs text-(--color-text-secondary)">
              Pick captains, build your player pool, run live bidding, and auto-import squads into this tournament.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowSetupForm((prev) => !prev)}
          className="rounded-xl bg-(--color-navy) px-4 py-2 text-xs font-bold text-white"
        >
          Setup Player Auction
        </button>
      </div>

      {showSetupForm && (
        <form
          onSubmit={(e) => void handleCreateAuction(e)}
          className="mt-4 grid grid-cols-1 gap-3 border-t border-(--color-bg-border) pt-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
        >
          <label className="flex flex-col gap-1 text-xs font-semibold text-(--color-text-secondary)">
            <span className="leading-snug">Starting Purse</span>
            <input
              type="number"
              min={0}
              value={startingPurse}
              onChange={(e) => setStartingPurse(Number(e.target.value))}
              className="w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm text-(--color-text-primary)"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-(--color-text-secondary)">
            <span className="leading-snug">Min Picks / Team</span>
            <input
              type="number"
              min={1}
              value={minAuctionPlayers}
              onChange={(e) => setMinAuctionPlayers(Number(e.target.value))}
              className="w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm text-(--color-text-primary)"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-(--color-text-secondary)">
            <span className="leading-snug">Max Picks / Team</span>
            <input
              type="number"
              min={1}
              value={maxAuctionPlayers}
              onChange={(e) => setMaxAuctionPlayers(Number(e.target.value))}
              className="w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm text-(--color-text-primary)"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-(--color-text-secondary)">
            <span className="leading-snug">Base Price</span>
            <input
              type="number"
              min={0}
              value={defaultBasePrice}
              onChange={(e) => setDefaultBasePrice(Number(e.target.value))}
              className="w-full rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2 text-sm text-(--color-text-primary)"
            />
          </label>

          {formError && (
            <p className="col-span-full text-xs font-semibold text-(--color-live)">
              {formError}
            </p>
          )}

          <div className="col-span-full flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowSetupForm(false)}
              className="rounded-xl border border-(--color-bg-border) px-4 py-2 text-xs font-bold text-(--color-text-secondary)"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="rounded-xl bg-(--color-brand) px-4 py-2 text-xs font-bold text-white"
            >
              {isCreating ? "Creating..." : "Create Auction"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
