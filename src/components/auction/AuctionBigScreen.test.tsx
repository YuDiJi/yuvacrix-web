import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const fetchPlayerBidsMock = vi.fn();

vi.mock("@/store/api/auctionApi", () => ({
  useLazyGetAuctionPlayerBidsQuery: () => [
    fetchPlayerBidsMock,
    { data: undefined, isFetching: false },
  ],
}));

import { SPORT_TYPES } from "@/types/sport";
import type { AuctionScreenPayload, AuctionScreenScene } from "@/types/auction";
import { AuctionBigScreen } from "./AuctionBigScreen";

function buildScreenPayload(
  scene: AuctionScreenScene = "AUTO",
  options: {
    status?: "LIVE" | "PAUSED" | "COMPLETED";
    showBidHistory?: boolean;
    showMaxBid?: boolean;
    withCurrentLot?: boolean;
  } = {},
): AuctionScreenPayload {
  const {
    status = "LIVE",
    showBidHistory = true,
    showMaxBid = true,
    withCurrentLot = true,
  } = options;

  const teamC = {
    id: "t-c",
    auctionId: "auc-1",
    name: "TEAM C",
    nameLower: "team c",
    shortName: "TMC",
    logoUrl: null,
    primaryColor: "#84cc16",
    captainPlayerId: "cap-c",
    captainUserId: null,
    startingPurse: 500000,
    remainingPurse: 475000,
    boughtCount: 1,
    createdTeamId: null,
    maxBid: 435000,
    remainingMinSlots: 5,
    remainingMaxSlots: 9,
    createdAt: "2026-12-21T00:00:00.000Z",
    updatedAt: "2026-12-21T00:00:00.000Z",
  };

  const lotPlayer = {
    id: "ap-1",
    auctionId: "auc-1",
    playerId: "p-1",
    playerNameSnapshot: "Aarav Sharma",
    playerImageSnapshot: null,
    sportSummarySnapshot: { primaryPosition: "SETTER", playerRole: "BATTER" },
    basePrice: 10000,
    category: "Marquee",
    badge: "MVP",
    jerseyName: "AARAV",
    jerseyNumber: 9,
    tshirtSize: "L",
    status: withCurrentLot ? ("IN_AUCTION" as const) : ("SOLD" as const),
    queueOrder: 1,
    roundNumber: 1,
    soldPrice: 25000,
    soldToTeamId: "t-c",
    createdAt: "2026-12-21T00:00:00.000Z",
    updatedAt: "2026-12-21T00:00:00.000Z",
  };

  return {
    auction: {
      id: "auc-1",
      sportType: SPORT_TYPES.VOLLEYBALL,
      tournamentId: "tour-vb-1",
      title: "Volleyball Premier Auction 2026",
      status,
      config: {
        startingPurse: 500000,
        minAuctionPlayers: 6,
        maxAuctionPlayers: 10,
        defaultBasePrice: 10000,
        bidIncrements: [10000, 25000, 50000],
      },
      currentLot: withCurrentLot
        ? {
            auctionPlayerId: "ap-1",
            currentBidAmount: 25000,
            highestBidderTeamId: "t-c",
            lotVersion: 3,
            autoNext: true,
          }
        : null,
      screenState: {
        activeScene: scene,
        spotlightTeamId: "t-c",
        showMaxBid,
        showBidHistory,
        pauseEndsAt:
          status === "PAUSED" ? "2026-12-21T12:15:00.000Z" : null,
      },
      version: 5,
    },
    currentLotPlayer: withCurrentLot ? lotPlayer : null,
    teams: [teamC],
    topBuys: [lotPlayer],
    recentBids: [
      {
        id: "bid-1",
        auctionId: "auc-1",
        auctionPlayerId: "ap-1",
        auctionTeamId: "t-c",
        roundNumber: 1,
        sequence: 1,
        actionType: "BID",
        amount: 25000,
        revertedByActionId: null,
        actorUserId: "u-1",
        createdAt: "2026-12-21T00:00:00.000Z",
      },
    ],
    poolSummary: {
      total: 4,
      available: 2,
      sold: 1,
      unsold: 0,
      parked: 0,
      inAuction: withCurrentLot ? 1 : 0,
    },
  };
}

describe("AuctionBigScreen", () => {
  it("renders read-only live player card without organizer mutation controls", () => {
    render(
      <AuctionBigScreen
        payload={buildScreenPayload("AUTO", { showBidHistory: true })}
        connectionState="connected"
      />,
    );

    expect(screen.getByText(/volleyball premier auction 2026/i)).toBeTruthy();
    expect(screen.getByText(/aarav sharma/i)).toBeTruthy();
    expect(screen.getAllByText(/25,000/).length).toBeGreaterThan(0);
    expect(screen.getByText(/live bid trail/i)).toBeTruthy();
    expect(screen.getByText(/teams bid/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /sell player/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /mark unsold/i })).toBeNull();
  });

  it("hides bid history overlay when showBidHistory is false and renders TEAM_PURSES with MaxBid", () => {
    render(
      <AuctionBigScreen
        payload={buildScreenPayload("TEAM_PURSES", {
          showBidHistory: false,
          showMaxBid: true,
        })}
        connectionState="connected"
      />,
    );

    expect(screen.getByText(/remaining wallet/i)).toBeTruthy();
    expect(screen.getByText(/4,75,000/)).toBeTruthy();
    expect(screen.getByText(/4,35,000/)).toBeTruthy();
    expect(screen.queryByText(/live bid trail/i)).toBeNull();
  });

  it("supports interactive viewer tabs for Players directory without affecting live stream", () => {
    render(
      <AuctionBigScreen
        payload={buildScreenPayload("AUTO")}
        connectionState="connected"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /players \(4\)/i }));
    expect(screen.getByRole("button", { name: /^sold \(/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^unsold \(/i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^all \(/i }));
    expect(screen.getAllByText(/aarav sharma/i).length).toBeGreaterThanOrEqual(
      2,
    );
    expect(screen.getByRole("button", { name: /return/i })).toBeTruthy();
  });

  it("switches scenes cleanly for TOP_BUYS, TEAM_SQUAD, RESULTS, and PAUSED state", () => {
    const { rerender } = render(
      <AuctionBigScreen
        payload={buildScreenPayload("TOP_BUYS")}
        connectionState="connected"
      />,
    );
    expect(screen.getByRole("heading", { name: /top buys/i })).toBeTruthy();
    expect(screen.getByText(/aarav sharma/i)).toBeTruthy();

    rerender(
      <AuctionBigScreen
        payload={buildScreenPayload("TEAM_SQUAD")}
        connectionState="connected"
      />,
    );
    expect(screen.getByText(/team squad spotlight/i)).toBeTruthy();
    expect(screen.getByText(/1 of 10/i)).toBeTruthy();

    rerender(
      <AuctionBigScreen
        payload={buildScreenPayload("RESULTS", {
          status: "COMPLETED",
          withCurrentLot: false,
        })}
        connectionState="completed"
      />,
    );
    expect(
      screen.getByRole("heading", { name: /final results/i }),
    ).toBeTruthy();

    rerender(
      <AuctionBigScreen
        payload={buildScreenPayload("AUTO", { status: "PAUSED" })}
        connectionState="connected"
      />,
    );
    expect(screen.getByText(/auction paused/i)).toBeTruthy();
  });
});
