"use client";

import React, { useState } from "react";
import { Search, UserPlus } from "lucide-react";

import { getApiErrorMessage } from "@/lib/auction-format";
import {
  useCreatePlayerMutation,
  useLazySearchPlayerMobileQuery,
  useLazySearchPlayersQuery,
} from "@/store/api/playerApi";
import type { Player } from "@/types/player";
import type { SportType } from "@/types/sport";

export interface PlayerPickerProps {
  sportType: SportType;
  actorUserId?: string;
  selectedPlayer: { id: string; fullName: string } | null;
  onSelect: (player: { id: string; fullName: string }) => void;
  excludedPlayerIds?: Set<string>;
  placeholder?: string;
}

export function PlayerPicker({
  sportType,
  actorUserId = "000000000000000000000000",
  selectedPlayer,
  onSelect,
  excludedPlayerIds,
  placeholder = "Search player by name or mobile...",
}: PlayerPickerProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Player[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newPlayerMobile, setNewPlayerMobile] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState("");

  const [searchPlayers, { isFetching: isSearchingName }] =
    useLazySearchPlayersQuery();
  const [searchMobile, { isFetching: isSearchingMobile }] =
    useLazySearchPlayerMobileQuery();
  const [createPlayer, { isLoading: isCreating }] = useCreatePlayerMutation();

  const isSearching = isSearchingName || isSearchingMobile;

  async function handleSearch() {
    const trimmed = query.trim();
    if (!trimmed) return;
    setError("");
    setHasSearched(true);

    try {
      if (/^\d{10}$/.test(trimmed)) {
        const res = await searchMobile(trimmed).unwrap();
        const found = res?.player ? [res.player] : [];
        setResults(found);
      } else {
        const res = await searchPlayers({ q: trimmed }).unwrap();
        const list = Array.isArray(res)
          ? res
          : (res?.players ?? res?.data ?? []);
        setResults(list);
      }
    } catch (err) {
      setResults([]);
      setError(getApiErrorMessage(err, "Could not search players."));
    }
  }

  async function handleQuickCreate() {
    const fullName = newPlayerName.trim();
    const claimMobile = newPlayerMobile.trim();
    if (fullName.length < 2) {
      setError("Player name must be at least 2 characters.");
      return;
    }
    if (claimMobile && !/^\d{10}$/.test(claimMobile)) {
      setError("Optional mobile must be 10 digits.");
      return;
    }
    setError("");
    try {
      const res = await createPlayer({
        fullName,
        activeSport: sportType,
        createdSource: "TOURNAMENT_REGISTRATION",
        createdByActorType: "USER",
        createdByActorId: actorUserId,
        ...(claimMobile ? { claimMobile } : {}),
      }).unwrap();
      const created =
        (res as { player?: Player } | undefined)?.player ?? (res as Player);
      if (created?.id) {
        onSelect({ id: created.id, fullName: created.fullName });
        setNewPlayerName("");
        setNewPlayerMobile("");
        setShowCreate(false);
        setResults([]);
        setHasSearched(false);
      } else {
        setError("Player was created without an ID.");
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not create guest player."));
    }
  }

  return (
    <div className="space-y-2">
      {selectedPlayer && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700">
          <span>Selected: {selectedPlayer.fullName}</span>
          <button
            type="button"
            onClick={() => onSelect({ id: "", fullName: "" })}
            className="underline"
          >
            Clear
          </button>
        </div>
      )}

      <div className="flex gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2">
          <Search size={14} className="text-(--color-text-muted)" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            className="w-full bg-transparent text-sm text-(--color-text-primary) outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => void handleSearch()}
          disabled={isSearching}
          className="rounded-xl bg-(--color-navy) px-3 py-2 text-xs font-bold text-white"
        >
          {isSearching ? "..." : "Find"}
        </button>
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-xl border border-(--color-bg-border) bg-(--color-bg-card) px-3 py-2 text-xs font-bold text-(--color-text-primary)"
        >
          <UserPlus size={14} />
          Guest
        </button>
      </div>

      {results.length > 0 && (
        <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-(--color-bg-border) bg-(--color-bg-card) p-2">
          {results.map((player) => {
            const isExcluded = excludedPlayerIds?.has(player.id);
            return (
              <button
                key={player.id}
                type="button"
                disabled={isExcluded}
                onClick={() => {
                  onSelect({ id: player.id, fullName: player.fullName });
                  setResults([]);
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-(--color-bg-base) disabled:opacity-50"
              >
                <span className="font-semibold text-(--color-text-primary)">
                  {player.fullName}
                </span>
                <span className="text-(--color-text-muted)">
                  {isExcluded ? "Already assigned" : player.city ?? "Select"}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {hasSearched && results.length === 0 && !isSearching && !error && (
        <p className="text-xs text-(--color-text-muted)">
          No matching players found. Click Guest to add a new player.
        </p>
      )}

      {showCreate && (
        <div className="flex flex-wrap gap-2 rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) p-2">
          <input
            type="text"
            value={newPlayerName}
            onChange={(e) => setNewPlayerName(e.target.value)}
            placeholder="Guest player full name"
            className="min-w-[160px] flex-1 bg-transparent px-2 text-sm text-(--color-text-primary) outline-none"
          />
          <input
            type="text"
            value={newPlayerMobile}
            onChange={(e) => setNewPlayerMobile(e.target.value)}
            placeholder="Mobile (optional)"
            className="w-36 rounded-lg border border-(--color-bg-border) bg-(--color-bg-card) px-2 py-1 text-xs text-(--color-text-primary) outline-none"
          />
          <button
            type="button"
            disabled={isCreating}
            onClick={() => void handleQuickCreate()}
            className="rounded-lg bg-(--color-brand) px-3 py-1.5 text-xs font-bold text-white"
          >
            {isCreating ? "Saving..." : "Create"}
          </button>
        </div>
      )}

      {error && <p className="text-xs font-medium text-(--color-live)">{error}</p>}
    </div>
  );
}
