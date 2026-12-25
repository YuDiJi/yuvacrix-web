import { configureStore } from "@reduxjs/toolkit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SPORT_TYPES } from "@/types/sport";

async function loadAuctionApi() {
  vi.resetModules();
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.test/api/v1";
  const { auctionApi } = await import("./auctionApi");
  const store = configureStore({
    reducer: { [auctionApi.reducerPath]: auctionApi.reducer },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(auctionApi.middleware),
  });
  return { auctionApi, store };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("YC-0002 auctionApi contracts", () => {
  it("posts POST /auctions with included credentials", async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit) =>
        jsonResponse({ id: "auc-1", status: "DRAFT" }, 201),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { auctionApi, store } = await loadAuctionApi();

    const endpoints = auctionApi.endpoints as Record<string, any>;
    expect(endpoints.createAuction).toBeDefined();

    const result = await store
      .dispatch(
        endpoints.createAuction.initiate({
          sportType: SPORT_TYPES.CRICKET,
          tournamentId: "tour-1",
          startingPurse: 500000,
          minAuctionPlayers: 6,
          maxAuctionPlayers: 10,
          defaultBasePrice: 10000,
        }),
      )
      .unwrap();

    expect(result.id).toBe("auc-1");
    const req = fetchMock.mock.calls[0][0] as Request;
    expect(req.url).toBe("https://api.example.test/api/v1/auctions");
    expect(req.method).toBe("POST");
    expect(req.credentials).toBe("include");
  });

  it("queries GET /auctions/by-tournament/:sportType/:tournamentId for both Cricket and Volleyball", async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit) =>
        jsonResponse({ auction: { id: "auc-vb", sportType: "VOLLEYBALL" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { auctionApi, store } = await loadAuctionApi();

    const endpoints = auctionApi.endpoints as Record<string, any>;
    expect(endpoints.getAuctionByTournament).toBeDefined();

    const found = await store
      .dispatch(
        endpoints.getAuctionByTournament.initiate({
          sportType: SPORT_TYPES.VOLLEYBALL,
          tournamentId: "tour-vb-1",
        }),
      )
      .unwrap();

    expect(found).toEqual({ id: "auc-vb", sportType: "VOLLEYBALL" });
    const req = fetchMock.mock.calls[0][0] as Request;
    expect(req.url).toBe(
      "https://api.example.test/api/v1/auctions/by-tournament/VOLLEYBALL/tour-vb-1",
    );
    expect(req.method).toBe("GET");

    fetchMock.mockResolvedValueOnce(jsonResponse({ auction: null }));
    const empty = await store
      .dispatch(
        endpoints.getAuctionByTournament.initiate({
          sportType: SPORT_TYPES.CRICKET,
          tournamentId: "tour-cr-empty",
        }),
      )
      .unwrap();
    expect(empty).toBeNull();
  });

  it("dispatches setup, live bid, and finalize mutations to canonical endpoints", async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit) =>
        jsonResponse({ ok: true }, 200),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { auctionApi, store } = await loadAuctionApi();
    const endpoints = auctionApi.endpoints as Record<string, any>;

    expect(endpoints.addAuctionTeam).toBeDefined();
    expect(endpoints.addAuctionPlayer).toBeDefined();
    expect(endpoints.placeAuctionBid).toBeDefined();
    expect(endpoints.finalizeAuction).toBeDefined();

    await store
      .dispatch(
        endpoints.addAuctionTeam.initiate({
          auctionId: "auc-1",
          body: { name: "Alpha", captainPlayerId: "cap-1" },
        }),
      )
      .unwrap();
    await store
      .dispatch(
        endpoints.placeAuctionBid.initiate({
          auctionId: "auc-1",
          body: {
            auctionTeamId: "team-1",
            amount: 20000,
            expectedLotVersion: 1,
          },
        }),
      )
      .unwrap();
    await store
      .dispatch(
        endpoints.finalizeAuction.initiate({
          auctionId: "auc-1",
          body: {},
        }),
      )
      .unwrap();

    expect((fetchMock.mock.calls[0][0] as Request).url).toBe(
      "https://api.example.test/api/v1/auctions/auc-1/teams",
    );
    expect((fetchMock.mock.calls[1][0] as Request).url).toBe(
      "https://api.example.test/api/v1/auctions/auc-1/lots/bid",
    );
    expect((fetchMock.mock.calls[2][0] as Request).url).toBe(
      "https://api.example.test/api/v1/auctions/auc-1/finalize",
    );
  });
});
