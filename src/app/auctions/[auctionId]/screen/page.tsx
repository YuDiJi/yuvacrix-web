"use client";

import React from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";

import { AuctionBigScreen } from "@/components/auction/AuctionBigScreen";
import { useAuctionStream } from "@/hooks/useAuctionStream";
import { useGetAuctionScreenSnapshotQuery } from "@/store/api/auctionApi";

export default function AuctionBigScreenPage() {
  const params = useParams();
  const router = useRouter();
  const auctionId = typeof params.auctionId === "string" ? params.auctionId : "";

  const { data, isLoading, isError } = useGetAuctionScreenSnapshotQuery(
    auctionId,
    { skip: !auctionId },
  );
  const { connectionState } = useAuctionStream(auctionId, {
    enabled: Boolean(auctionId && data),
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0B1120] p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="h-24 animate-pulse rounded-3xl bg-white/10" />
          <div className="h-80 animate-pulse rounded-3xl bg-white/10" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B1120] p-6 text-slate-100">
        <div className="max-w-sm rounded-3xl border border-white/10 bg-[#151E32] p-6 text-center">
          <AlertCircle className="mx-auto mb-3 text-amber-400" />
          <h1 className="text-base font-bold text-white">
            Big Screen Unavailable
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            This auction screen could not be loaded or is restricted to the tournament organizer.
          </p>
          <button
            type="button"
            onClick={() => router.back()}
            className="mt-4 rounded-xl bg-lime-400 px-4 py-2 text-xs font-bold text-slate-950"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  return <AuctionBigScreen payload={data} connectionState={connectionState} />;
}
