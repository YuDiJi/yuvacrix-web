"use client";

import { useEffect, useRef, useState } from "react";

import { auctionApi } from "@/store/api/auctionApi";
import { useAppDispatch } from "@/store/hooks";
import type { AuctionScreenPayload } from "@/types/auction";

export type AuctionStreamStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "unsupported";

export function useAuctionStream(
  auctionId: string,
  options: {
    enabled?: boolean;
    onStateUpdate?: (payload: AuctionScreenPayload) => void;
  } = {},
) {
  const { enabled = true, onStateUpdate } = options;
  const dispatch = useAppDispatch();
  const [connectionState, setConnectionState] =
    useState<AuctionStreamStatus>("idle");
  const onStateUpdateRef = useRef(onStateUpdate);

  useEffect(() => {
    onStateUpdateRef.current = onStateUpdate;
  }, [onStateUpdate]);

  useEffect(() => {
    if (!enabled || !auctionId) {
      setConnectionState("idle");
      return;
    }

    if (typeof EventSource === "undefined") {
      setConnectionState("unsupported");
      return;
    }

    const baseUrl = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
    const streamUrl = `${baseUrl}/auctions/${auctionId}/screen/stream`;
    setConnectionState("connecting");

    const source = new EventSource(streamUrl, { withCredentials: true });

    const handlePayload = (event: MessageEvent) => {
      try {
        const payload = JSON.parse(event.data) as AuctionScreenPayload;
        dispatch(
          auctionApi.util.upsertQueryData(
            "getAuctionScreenSnapshot",
            auctionId,
            payload,
          ),
        );
        onStateUpdateRef.current?.(payload);
      } catch {
        // Ignore malformed heartbeat or non-JSON SSE frames
      }
    };

    source.onopen = () => {
      setConnectionState("connected");
    };

    source.onerror = () => {
      setConnectionState("reconnecting");
    };

    source.addEventListener("auction_state", handlePayload as EventListener);
    source.onmessage = handlePayload;

    return () => {
      source.removeEventListener(
        "auction_state",
        handlePayload as EventListener,
      );
      source.close();
    };
  }, [auctionId, dispatch, enabled]);

  return { connectionState };
}
