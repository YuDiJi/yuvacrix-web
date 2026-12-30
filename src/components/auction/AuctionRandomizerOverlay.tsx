"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Dices, Sparkles } from "lucide-react";

import { formatAuctionCurrency } from "@/lib/auction-format";
import type { AuctionPlayer } from "@/types/auction";

export interface AuctionRandomizerOverlayProps {
  /** Eligible candidate players to visually cycle through. */
  candidates: AuctionPlayer[];
  /** Final player selected by the server. */
  winner: AuctionPlayer;
  /** Unique trigger key (e.g. `lastDraw.drawnAt`). */
  triggerKey: string;
  /** Visual variant matching Console (light) vs Big Screen (dark). */
  variant?: "light" | "dark";
  onComplete?: () => void;
}

export function AuctionRandomizerOverlay({
  candidates,
  winner,
  triggerKey,
  variant = "light",
  onComplete,
}: AuctionRandomizerOverlayProps) {
  const poolNames = useMemo(() => {
    const names = candidates.map((p) => p.playerNameSnapshot).filter(Boolean);
    if (!names.includes(winner.playerNameSnapshot)) {
      names.push(winner.playerNameSnapshot);
    }
    return names.length > 0 ? names : [winner.playerNameSnapshot];
  }, [candidates, winner.playerNameSnapshot]);

  const [displayName, setDisplayName] = useState(poolNames[0]);
  const [phase, setPhase] = useState<"spinning" | "revealed">("spinning");

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || poolNames.length <= 1) {
      setDisplayName(winner.playerNameSnapshot);
      setPhase("revealed");
      const doneTimer = window.setTimeout(() => onComplete?.(), 900);
      return () => window.clearTimeout(doneTimer);
    }

    setPhase("spinning");
    let cancelled = false;
    let step = 0;
    const totalSteps = 16;
    let timeoutId: number | undefined;

    function tick() {
      if (cancelled) return;
      if (step >= totalSteps) {
        setDisplayName(winner.playerNameSnapshot);
        setPhase("revealed");
        timeoutId = window.setTimeout(() => {
          if (!cancelled) onComplete?.();
        }, 1100);
        return;
      }

      // Easing: fast shuffle early, noticeably slows toward final reveal
      const progress = step / totalSteps;
      const delay = 55 + Math.round(progress * progress * 220);
      const nextName = poolNames[Math.floor(Math.random() * poolNames.length)];
      setDisplayName(nextName);
      step += 1;
      timeoutId = window.setTimeout(tick, delay);
    }

    tick();

    return () => {
      cancelled = true;
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [triggerKey, winner.playerNameSnapshot, poolNames, onComplete]);

  const isDark = variant === "dark";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`relative overflow-hidden rounded-3xl border p-6 text-center transition-all sm:p-8 ${
        isDark
          ? phase === "revealed"
            ? "border-lime-400/60 bg-[#151E32] shadow-[0_0_50px_rgba(163,230,53,0.18)]"
            : "border-white/15 bg-[#151E32]"
          : phase === "revealed"
            ? "border-emerald-400 bg-emerald-50/70 shadow-md"
            : "border-(--color-brand)/40 bg-(--color-bg-card) shadow-(--shadow-card)"
      }`}
    >
      <div className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-widest bg-(--color-brand)/15 text-(--color-brand)">
        {phase === "spinning" ? (
          <>
            <Dices size={14} className="animate-spin" />
            Drawing Random Player...
          </>
        ) : (
          <>
            <Sparkles size={14} />
            Selected For Auction
          </>
        )}
      </div>

      <div className="mt-4 flex min-h-[72px] items-center justify-center">
        <p
          className={`text-3xl font-black tracking-tight transition-transform duration-150 sm:text-5xl ${
            phase === "spinning" ? "scale-95 opacity-80" : "scale-105 opacity-100"
          } ${isDark ? "text-white" : "text-(--color-text-primary)"}`}
        >
          {displayName}
        </p>
      </div>

      {phase === "revealed" ? (
        <div
          className={`mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-bold ${
            isDark ? "text-slate-300" : "text-(--color-text-secondary)"
          }`}
        >
          <span
            className={`rounded-full px-3 py-1 ${
              isDark ? "bg-white/10 text-lime-300" : "bg-(--color-bg-base)"
            }`}
          >
            Base {formatAuctionCurrency(winner.basePrice)}
          </span>
          {winner.category && (
            <span
              className={`rounded-full px-3 py-1 ${
                isDark
                  ? "bg-amber-500/20 text-amber-200"
                  : "bg-amber-500/15 text-amber-800"
              }`}
            >
              {winner.category}
            </span>
          )}
          {winner.badge && (
            <span
              className={`rounded-full px-3 py-1 ${
                isDark
                  ? "bg-lime-400/20 text-lime-300"
                  : "bg-(--color-brand)/15 text-(--color-brand)"
              }`}
            >
              {winner.badge}
            </span>
          )}
        </div>
      ) : (
        <p
          className={`mt-2 text-xs font-semibold ${
            isDark ? "text-slate-400" : "text-(--color-text-muted)"
          }`}
        >
          Choosing fairly from {poolNames.length} available player(s)
        </p>
      )}
    </div>
  );
}
