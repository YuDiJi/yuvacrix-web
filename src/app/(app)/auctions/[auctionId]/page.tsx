"use client";

import React from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertCircle, Tv } from "lucide-react";

import { AuctionSetupWorkspace } from "@/components/auction/AuctionSetupWorkspace";
import { useGetAuctionStateQuery } from "@/store/api/auctionApi";
import { selectUser } from "@/store/auth/authSelectors";
import { useAppSelector } from "@/store/hooks";
import { AUCTION_STATUSES } from "@/types/auction";

export default function AuctionConsolePage() {
  const params = useParams();
  const router = useRouter();
  const auctionId = typeof params.auctionId === "string" ? params.auctionId : "";
  const user = useAppSelector(selectUser);

  const { data, isLoading, isError, refetch } = useGetAuctionStateQuery(
    auctionId,
    { skip: !auctionId },
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-4">
        <div className="h-32 animate-pulse rounded-2xl bg-(--color-bg-card)" />
        <div className="h-48 animate-pulse rounded-2xl bg-(--color-bg-card)" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <div className="max-w-sm rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-6 text-center shadow-(--shadow-card)">
          <AlertCircle className="mx-auto mb-3 text-(--color-live)" />
          <h2 className="text-base font-bold text-(--color-text-primary)">
            Auction not found
          </h2>
          <button
            type="button"
            onClick={() => router.back()}
            className="mt-4 rounded-xl bg-(--color-brand) px-4 py-2 text-xs font-bold text-white"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  if (data.auction.status === AUCTION_STATUSES.DRAFT) {
    return (
      <AuctionSetupWorkspace
        state={data}
        actorUserId={user?.id}
        onGoLiveSuccess={() => void refetch()}
        onCancelSuccess={() => router.back()}
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4">
      <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-6 shadow-(--shadow-card)">
        <span className="inline-block rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-700">
          {data.auction.sportType} · {data.auction.status}
        </span>
        <h1 className="mt-2 text-xl font-black text-(--color-text-primary)">
          {data.auction.title}
        </h1>
        <p className="mt-1 text-xs text-(--color-text-secondary)">
          {data.teams.length} teams · {data.players.length} players in auction pool.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => router.push(`/auctions/${data.auction.id}/screen`)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-(--color-navy) px-4 py-2 text-xs font-bold text-white"
          >
            <Tv size={14} />
            Open Big Screen
          </button>
        </div>
      </div>
    </div>
  );
}
