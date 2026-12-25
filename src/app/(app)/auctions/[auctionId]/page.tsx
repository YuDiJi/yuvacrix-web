"use client";

import React from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";

import { AuctionLiveConsole } from "@/components/auction/AuctionLiveConsole";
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
    const actorUserId =
      user?.id ?? (user as { userId?: string } | null)?.userId;
    return (
      <AuctionSetupWorkspace
        state={data}
        actorUserId={actorUserId}
        onGoLiveSuccess={() => void refetch()}
        onCancelSuccess={() => router.back()}
      />
    );
  }

  if (data.auction.status === AUCTION_STATUSES.CANCELLED) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <div className="max-w-sm rounded-2xl border border-(--color-bg-border) bg-(--color-bg-card) p-6 text-center shadow-(--shadow-card)">
          <AlertCircle className="mx-auto mb-3 text-(--color-text-muted)" />
          <h2 className="text-base font-bold text-(--color-text-primary)">
            Auction Cancelled
          </h2>
          <p className="mt-1 text-xs text-(--color-text-secondary)">
            {data.auction.title} was cancelled before completion.
          </p>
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

  return <AuctionLiveConsole state={data} />;
}
