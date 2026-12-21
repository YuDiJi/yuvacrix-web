import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";

import { baseApi } from "@/store/api/baseApi";
import { auctionApi } from "@/store/api/auctionApi";
import { SPORT_TYPES } from "@/types/sport";
import type { AuctionScreenPayload } from "@/types/auction";
import { useAuctionStream } from "@/hooks/useAuctionStream";

class MockEventSource {
  static instances: MockEventSource[] = [];
  readonly url: string;
  readonly init?: EventSourceInit;
  onopen: ((ev: Event) => unknown) | null = null;
  onerror: ((ev: Event) => unknown) | null = null;
  onmessage: ((ev: MessageEvent) => unknown) | null = null;
  listeners = new Map<string, Array<(ev: MessageEvent) => void>>();
  closed = false;

  constructor(url: string, init?: EventSourceInit) {
    this.url = url;
    this.init = init;
    MockEventSource.instances.push(this);
  }

  addEventListener(type: string, cb: (ev: MessageEvent) => void) {
    const existing = this.listeners.get(type) ?? [];
    existing.push(cb);
    this.listeners.set(type, existing);
  }

  removeEventListener(type: string, cb: (ev: MessageEvent) => void) {
    const existing = this.listeners.get(type) ?? [];
    this.listeners.set(
      type,
      existing.filter((fn) => fn !== cb),
    );
  }

  dispatchCustom(type: string, data: unknown) {
    const event = { data: JSON.stringify(data) } as MessageEvent;
    for (const cb of this.listeners.get(type) ?? []) {
      cb(event);
    }
  }

  close() {
    this.closed = true;
  }
}

function buildPayload(currentBidAmount: number): AuctionScreenPayload {
  return {
    auction: {
      id: "auc-stream-1",
      sportType: SPORT_TYPES.CRICKET,
      tournamentId: "tour-1",
      title: "Live Stream Auction",
      status: "LIVE",
      config: {
        startingPurse: 500000,
        minAuctionPlayers: 6,
        maxAuctionPlayers: 10,
        defaultBasePrice: 10000,
        bidIncrements: [10000, 25000, 50000],
      },
      currentLot: {
        auctionPlayerId: "ap-1",
        currentBidAmount,
        highestBidderTeamId: "t-1",
        lotVersion: 2,
        autoNext: true,
      },
      screenState: {
        activeScene: "AUTO",
        spotlightTeamId: null,
        showMaxBid: true,
        showBidHistory: true,
        pauseEndsAt: null,
      },
      version: 3,
    },
    currentLotPlayer: null,
    teams: [],
    topBuys: [],
    recentBids: [],
    poolSummary: {
      total: 10,
      available: 9,
      sold: 0,
      unsold: 0,
      parked: 0,
      inAuction: 1,
    },
  };
}

describe("useAuctionStream", () => {
  const originalEventSource = globalThis.EventSource;
  const originalApiUrl = process.env.NEXT_PUBLIC_API_URL;

  beforeEach(() => {
    MockEventSource.instances = [];
    process.env.NEXT_PUBLIC_API_URL = "http://localhost:4000";
    vi.stubGlobal("EventSource", MockEventSource);
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_API_URL = originalApiUrl;
    if (originalEventSource) {
      vi.stubGlobal("EventSource", originalEventSource);
    } else {
      vi.unstubAllGlobals();
    }
  });

  it("connects with credentials, updates RTK Query snapshot cache on auction_state, and closes on unmount", async () => {
    const store = configureStore({
      reducer: {
        [baseApi.reducerPath]: baseApi.reducer,
      },
      middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware().concat(baseApi.middleware),
    });

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <Provider store={store}>{children}</Provider>
    );

    const { result, unmount } = renderHook(
      () => useAuctionStream("auc-stream-1"),
      { wrapper },
    );

    expect(MockEventSource.instances).toHaveLength(1);
    const source = MockEventSource.instances[0];
    expect(source.url).toBe(
      "http://localhost:4000/auctions/auc-stream-1/screen/stream",
    );
    expect(source.init).toEqual({ withCredentials: true });
    expect(result.current.connectionState).toBe("connecting");

    act(() => {
      source.onopen?.(new Event("open"));
    });
    expect(result.current.connectionState).toBe("connected");

    const updatedPayload = buildPayload(35000);
    act(() => {
      source.dispatchCustom("auction_state", updatedPayload);
    });

    await waitFor(() => {
      const cached = auctionApi.endpoints.getAuctionScreenSnapshot.select(
        "auc-stream-1",
      )(store.getState());
      expect(cached.data?.auction.currentLot?.currentBidAmount).toBe(35000);
    });

    act(() => {
      source.onerror?.(new Event("error"));
    });
    expect(result.current.connectionState).toBe("reconnecting");

    unmount();
    expect(source.closed).toBe(true);
  });
});
