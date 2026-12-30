"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Plus, Search, UserPlus } from "lucide-react";

import { getApiErrorMessage, getApiErrorStatus } from "@/lib/auction-format";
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
  /**
   * "select" (default): click a result to select it (used for Step 1 captain).
   * "quick-add": keeps search results open and shows a 1-click "+ Add" button
   * per player for rapid bulk adding into the auction pool.
   */
  mode?: "select" | "quick-add";
  onQuickAdd?: (player: { id: string; fullName: string }) => Promise<void> | void;
  excludedPlayerIds?: Set<string>;
  placeholder?: string;
}

export function PlayerPicker({
  sportType,
  actorUserId = "000000000000000000000000",
  selectedPlayer,
  onSelect,
  mode = "select",
  onQuickAdd,
  excludedPlayerIds,
  placeholder = "Search player by name or mobile...",
}: PlayerPickerProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Player[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [notFoundMessage, setNotFoundMessage] = useState("");
  const [addingId, setAddingId] = useState<string | null>(null);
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
  const searchSeqRef = useRef(0);
  const runSearchRef = useRef<(raw: string) => Promise<void>>(async () => {});

  const runSearch = useCallback(
    async (rawQuery: string) => {
      const trimmed = rawQuery.trim();
      if (!trimmed) {
        setResults((prev) => (prev.length === 0 ? prev : []));
        setHasSearched(false);
        setNotFoundMessage("");
        setError("");
        return;
      }

      const currentSeq = ++searchSeqRef.current;
      setError("");
      setNotFoundMessage("");
      setHasSearched(true);

      try {
        if (/^\d{10}$/.test(trimmed)) {
          const res = await searchMobile(trimmed).unwrap();
          if (currentSeq !== searchSeqRef.current) return;
          const found = res?.player ? [res.player] : [];
          setResults(found);
          if (found.length === 0) {
            setNotFoundMessage(
              "User not found. Click Guest to add a new player.",
            );
          }
        } else {
          const res = await searchPlayers({ q: trimmed }).unwrap();
          if (currentSeq !== searchSeqRef.current) return;
          const list = Array.isArray(res)
            ? res
            : (res?.players ?? res?.data ?? []);
          setResults(list);
          if (list.length === 0) {
            setNotFoundMessage(
              "No matching players found. Click Guest to add a new player.",
            );
          }
        }
      } catch (err) {
        if (currentSeq !== searchSeqRef.current) return;
        setResults([]);
        const status = getApiErrorStatus(err);
        const msg = getApiErrorMessage(err, "Could not search players.");
        if (status === 400 && /user not found/i.test(msg)) {
          setNotFoundMessage(
            "User not found for this mobile. Click Guest to add a new player.",
          );
          return;
        }
        setError(msg);
      }
    },
    [searchMobile, searchPlayers],
  );

  useEffect(() => {
    runSearchRef.current = runSearch;
  }, [runSearch]);

  // Debounced live search — depends ONLY on query so unstable trigger mocks never loop
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults((prev) => (prev.length === 0 ? prev : []));
      setHasSearched(false);
      setNotFoundMessage("");
      return;
    }
    if (trimmed.length < 2) return;
    if (/^\d+$/.test(trimmed) && trimmed.length !== 10) return;

    const timer = window.setTimeout(() => {
      void runSearchRef.current(trimmed);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  function openGuestForm() {
    const trimmed = query.trim();
    if (/^\d{10}$/.test(trimmed) && !newPlayerMobile) {
      setNewPlayerMobile(trimmed);
    } else if (trimmed && !/^\d+$/.test(trimmed) && !newPlayerName) {
      setNewPlayerName(trimmed);
    }
    setShowCreate((prev) => !prev);
  }

  async function handleQuickAddClick(player: Player) {
    if (!onQuickAdd) {
      onSelect({ id: player.id, fullName: player.fullName });
      setResults([]);
      return;
    }
    setError("");
    setAddingId(player.id);
    try {
      await onQuickAdd({ id: player.id, fullName: player.fullName });
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not add player to pool."));
    } finally {
      setAddingId(null);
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
        if (mode === "quick-add" && onQuickAdd) {
          await onQuickAdd({ id: created.id, fullName: created.fullName });
        } else {
          onSelect({ id: created.id, fullName: created.fullName });
        }
        setNewPlayerName("");
        setNewPlayerMobile("");
        setShowCreate(false);
        setNotFoundMessage("");
        setQuery("");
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
    <div className="space-y-2.5">
      {mode === "select" && selectedPlayer && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700">
          <span className="truncate">Selected: {selectedPlayer.fullName}</span>
          <button
            type="button"
            onClick={() => onSelect({ id: "", fullName: "" })}
            className="shrink-0 underline"
          >
            Clear
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) px-3 py-2">
          <Search size={15} className="shrink-0 text-(--color-text-muted)" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void runSearch(query);
              }
            }}
            placeholder={placeholder}
            className="w-full min-w-0 bg-transparent text-sm text-(--color-text-primary) outline-none"
          />
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => void runSearch(query)}
            disabled={isSearching}
            className="flex-1 rounded-xl bg-(--color-navy) px-4 py-2 text-xs font-bold text-white disabled:opacity-60 sm:flex-none"
          >
            {isSearching ? "Finding..." : "Find"}
          </button>
          <button
            type="button"
            onClick={openGuestForm}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-(--color-bg-border) bg-(--color-bg-card) px-3.5 py-2 text-xs font-bold text-(--color-text-primary) sm:flex-none"
          >
            <UserPlus size={14} />
            Guest
          </button>
        </div>
      </div>

      {results.length > 0 && (
        <div className="max-h-60 space-y-1.5 overflow-y-auto rounded-xl border border-(--color-bg-border) bg-(--color-bg-card) p-2">
          {results.map((player) => {
            const isExcluded = Boolean(excludedPlayerIds?.has(player.id));
            const isAddingThis = addingId === player.id;

            if (mode === "quick-add") {
              return (
                <div
                  key={player.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-transparent px-2.5 py-2 hover:border-(--color-bg-border) hover:bg-(--color-bg-base)"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-(--color-text-primary)">
                      {player.fullName}
                    </p>
                    {player.city && (
                      <p className="truncate text-[11px] text-(--color-text-muted)">
                        {player.city}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={isExcluded || isAddingThis}
                    onClick={() => void handleQuickAddClick(player)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      isExcluded
                        ? "bg-emerald-500/15 text-emerald-700"
                        : "bg-(--color-brand) text-white hover:opacity-90 disabled:opacity-60"
                    }`}
                  >
                    {isExcluded ? (
                      <>
                        <Check size={13} />
                        Added
                      </>
                    ) : isAddingThis ? (
                      "Adding..."
                    ) : (
                      <>
                        <Plus size={13} />
                        Add
                      </>
                    )}
                  </button>
                </div>
              );
            }

            return (
              <button
                key={player.id}
                type="button"
                disabled={isExcluded}
                onClick={() => {
                  onSelect({ id: player.id, fullName: player.fullName });
                  setResults([]);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-(--color-bg-base) disabled:opacity-50"
              >
                <span className="truncate font-semibold text-(--color-text-primary)">
                  {player.fullName}
                </span>
                <span className="shrink-0 text-(--color-text-muted)">
                  {isExcluded ? "Already assigned" : player.city ?? "Select"}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {hasSearched &&
        results.length === 0 &&
        !isSearching &&
        !error &&
        notFoundMessage && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
            <span>{notFoundMessage}</span>
            <button
              type="button"
              onClick={() => {
                const trimmed = query.trim();
                if (/^\d{10}$/.test(trimmed)) setNewPlayerMobile(trimmed);
                else if (trimmed) setNewPlayerName(trimmed);
                setShowCreate(true);
              }}
              className="shrink-0 font-bold underline"
            >
              Add as Guest
            </button>
          </div>
        )}

      {showCreate && (
        <div className="grid grid-cols-1 gap-2 rounded-xl border border-(--color-bg-border) bg-(--color-bg-base) p-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
          <label className="flex flex-col gap-1 text-[11px] font-semibold text-(--color-text-secondary)">
            Full Name
            <input
              type="text"
              value={newPlayerName}
              onChange={(e) => setNewPlayerName(e.target.value)}
              placeholder="Guest player full name"
              className="w-full rounded-lg border border-(--color-bg-border) bg-(--color-bg-card) px-2.5 py-1.5 text-sm font-normal text-(--color-text-primary) outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-semibold text-(--color-text-secondary)">
            Mobile (optional)
            <input
              type="text"
              inputMode="numeric"
              maxLength={10}
              value={newPlayerMobile}
              onChange={(e) =>
                setNewPlayerMobile(e.target.value.replace(/\D/g, "").slice(0, 10))
              }
              placeholder="10-digit mobile"
              className="w-full rounded-lg border border-(--color-bg-border) bg-(--color-bg-card) px-2.5 py-1.5 text-sm font-normal text-(--color-text-primary) outline-none"
            />
          </label>
          <button
            type="button"
            disabled={isCreating}
            onClick={() => void handleQuickCreate()}
            className="rounded-lg bg-(--color-brand) px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
          >
            {isCreating ? "Saving..." : "Create"}
          </button>
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
