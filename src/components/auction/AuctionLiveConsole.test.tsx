import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SPORT_TYPES } from "@/types/sport";
import type {
  AuctionScreenPayload,
  AuctionStateResponse,
} from "@/types/auction";
import { AuctionLiveConsole } from "./AuctionLiveConsole";

const pushMock = vi.fn();
const nextLotMock = vi.fn();
const placeBidMock = vi.fn();
const sellLotMock = vi.fn();
const markUnsoldMock = vi.fn();
const parkLotMock = vi.fn();
const putBackMock = vi.fn();
const undoLastSaleMock = vi.fn();
const reopenUnsoldMock = vi.fn();
const pauseMock = vi.fn();
const resumeMock = vi.fn();
const screenControlMock = vi.fn();
const finalizeMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("@/hooks/useAuctionStream", () => ({
  useAuctionStream: () => ({ connectionState: "connected" }),
}));

vi.mock("@/store/api/auctionApi", () => ({
  useGetAuctionScreenSnapshotQuery: (
    _id: string,
    _opts?: unknown,
  ): { data?: AuctionScreenPayload; isLoading: boolean } => ({
    data: undefined,
    isLoading: false,
  }),
  useNextAuctionLotMutation: () => [nextLotMock, { isLoading: false }],
  usePlaceAuctionBidMutation: () => [placeBidMock, { isLoading: false }],
  useSellAuctionLotMutation: () => [sellLotMock, { isLoading: false }],
  useMarkAuctionPlayerUnsoldMutation: () => [
    markUnsoldMock,
    { isLoading: false },
  ],
  useParkAuctionPlayerMutation: () => [parkLotMock, { isLoading: false }],
  usePutBackAuctionPlayerMutation: () => [putBackMock, { isLoading: false }],
  useUndoLastAuctionSaleMutation: () => [
    undoLastSaleMock,
    { isLoading: false },
  ],
  useReopenUnsoldAuctionPlayersMutation: () => [
    reopenUnsoldMock,
    { isLoading: false },
  ],
  usePauseAuctionMutation: () => [pauseMock, { isLoading: false }],
  useResumeAuctionMutation: () => [resumeMock, { isLoading: false }],
  useUpdateAuctionScreenControlMutation: () => [
    screenControlMock,
    { isLoading: false },
  ],
  useFinalizeAuctionMutation: () => [finalizeMock, { isLoading: false }],
}));

function buildLiveState(
  overrides: {
    status?: AuctionStateResponse["auction"]["status"];
    withCurrentLot?: boolean;
    highestBidderTeamId?: string | null;
    currentBidAmount?: number;
    boughtCounts?: [number, number, number];
    hasUnsold?: boolean;
  } = {},
): { state: AuctionStateResponse; snapshot: AuctionScreenPayload } {
  const {
    status = "LIVE",
    withCurrentLot = true,
    highestBidderTeamId = null,
    currentBidAmount = 10000,
    boughtCounts = [0, 0, 10],
    hasUnsold = false,
  } = overrides;

  const teams = [
    {
      id: "t-c",
      auctionId: "auc-1",
      name: "Team C",
      nameLower: "team c",
      shortName: "TMC",
      logoUrl: null,
      primaryColor: "#0F8F5C",
      captainPlayerId: "cap-c",
      captainUserId: null,
      startingPurse: 500000,
      remainingPurse: 500000,
      boughtCount: boughtCounts[0],
      createdTeamId: status === "COMPLETED" ? "real-t-c" : null,
      maxBid: 450000,
      remainingMinSlots: Math.max(0, 6 - boughtCounts[0]),
      remainingMaxSlots: Math.max(0, 10 - boughtCounts[0]),
      createdAt: "2026-12-21T00:00:00.000Z",
      updatedAt: "2026-12-21T00:00:00.000Z",
    },
    {
      id: "t-short",
      auctionId: "auc-1",
      name: "Team Short",
      nameLower: "team short",
      shortName: "SHT",
      logoUrl: null,
      primaryColor: "#DC2626",
      captainPlayerId: "cap-short",
      captainUserId: null,
      startingPurse: 500000,
      remainingPurse: 65000,
      boughtCount: boughtCounts[1],
      createdTeamId: status === "COMPLETED" ? "real-t-short" : null,
      maxBid: 15000,
      remainingMinSlots: Math.max(0, 6 - boughtCounts[1]),
      remainingMaxSlots: Math.max(0, 10 - boughtCounts[1]),
      createdAt: "2026-12-21T00:00:00.000Z",
      updatedAt: "2026-12-21T00:00:00.000Z",
    },
    {
      id: "t-full",
      auctionId: "auc-1",
      name: "Team Full",
      nameLower: "team full",
      shortName: "FUL",
      logoUrl: null,
      primaryColor: "#1E40AF",
      captainPlayerId: "cap-full",
      captainUserId: null,
      startingPurse: 500000,
      remainingPurse: 120000,
      boughtCount: boughtCounts[2],
      createdTeamId: status === "COMPLETED" ? "real-t-full" : null,
      maxBid: 0,
      remainingMinSlots: 0,
      remainingMaxSlots: 0,
      createdAt: "2026-12-21T00:00:00.000Z",
      updatedAt: "2026-12-21T00:00:00.000Z",
    },
  ];

  const lotPlayer = {
    id: "ap-1",
    auctionId: "auc-1",
    playerId: "p-1",
    playerNameSnapshot: "Player A",
    playerImageSnapshot: null,
    sportSummarySnapshot: { playerRole: "ALL_ROUNDER" },
    basePrice: 10000,
    category: "Gold",
    badge: "STAR",
    jerseyName: "PLAYER A",
    jerseyNumber: 7,
    tshirtSize: "M",
    status: withCurrentLot ? ("IN_AUCTION" as const) : ("SOLD" as const),
    queueOrder: 1,
    roundNumber: 1,
    soldPrice: withCurrentLot ? null : 25000,
    soldToTeamId: withCurrentLot ? null : "t-c",
    createdAt: "2026-12-21T00:00:00.000Z",
    updatedAt: "2026-12-21T00:00:00.000Z",
  };

  const players = [
    lotPlayer,
    {
      ...lotPlayer,
      id: "ap-2",
      playerId: "p-2",
      playerNameSnapshot: "Player B",
      status: hasUnsold ? ("UNSOLD" as const) : ("AVAILABLE" as const),
      queueOrder: 2,
      soldPrice: null,
      soldToTeamId: null,
    },
  ];

  const currentLot = withCurrentLot
    ? {
        auctionPlayerId: "ap-1",
        currentBidAmount,
        highestBidderTeamId,
        lotVersion: 1,
        autoNext: true,
      }
    : null;

  const auction = {
    id: "auc-1",
    sportType: SPORT_TYPES.CRICKET,
    tournamentId: "tour-1",
    title: "YuvaCrix Premier Auction",
    status,
    config: {
      startingPurse: 500000,
      minAuctionPlayers: 6,
      maxAuctionPlayers: 10,
      defaultBasePrice: 10000,
      bidIncrements: [10000, 25000, 50000],
    },
    currentLot,
    screenState: {
      activeScene: "AUTO" as const,
      spotlightTeamId: null,
      showMaxBid: true,
      showBidHistory: true,
      pauseEndsAt: null,
    },
    version: 2,
    finalizedAt: status === "COMPLETED" ? "2026-12-21T01:00:00.000Z" : null,
    importedAt: status === "COMPLETED" ? "2026-12-21T01:00:00.000Z" : null,
    createdBy: "u-1",
    updatedBy: "u-1",
    createdAt: "2026-12-21T00:00:00.000Z",
    updatedAt: "2026-12-21T00:00:00.000Z",
  };

  return {
    state: {
      auction,
      teams,
      players,
      readiness: { ready: true, reasons: [] },
    },
    snapshot: {
      auction,
      currentLotPlayer: withCurrentLot ? lotPlayer : null,
      teams,
      topBuys: withCurrentLot ? [] : [lotPlayer],
      recentBids: [],
      poolSummary: {
        total: 2,
        available: hasUnsold ? 0 : withCurrentLot ? 1 : 1,
        sold: withCurrentLot ? 0 : 1,
        unsold: hasUnsold ? 1 : 0,
        parked: 0,
        inAuction: withCurrentLot ? 1 : 0,
      },
    },
  };
}

describe("AuctionLiveConsole", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    placeBidMock.mockReturnValue({ unwrap: async () => ({}) });
    sellLotMock.mockReturnValue({ unwrap: async () => ({}) });
    markUnsoldMock.mockReturnValue({ unwrap: async () => ({}) });
    parkLotMock.mockReturnValue({ unwrap: async () => ({}) });
    undoLastSaleMock.mockReturnValue({ unwrap: async () => ({}) });
    nextLotMock.mockReturnValue({ unwrap: async () => ({}) });
    reopenUnsoldMock.mockReturnValue({ unwrap: async () => ({}) });
    pauseMock.mockReturnValue({ unwrap: async () => ({}) });
    resumeMock.mockReturnValue({ unwrap: async () => ({}) });
    screenControlMock.mockReturnValue({ unwrap: async () => ({}) });
    finalizeMock.mockReturnValue({ unwrap: async () => ({ importedCount: 3 }) });
  });

  it("disables team bid buttons that exceed MaxBid or maxAuctionPlayers and submits valid bids", async () => {
    const { state, snapshot } = buildLiveState({
      withCurrentLot: true,
      highestBidderTeamId: "t-short",
      currentBidAmount: 10000,
    });

    render(<AuctionLiveConsole state={state} initialSnapshot={snapshot} />);

    // Default next bid with +10,000 increment from 10,000 = 20,000
    // Team Short has maxBid 15,000 -> disabled at 20,000
    // Team Full has boughtCount 10 === maxAuctionPlayers -> disabled
    // Team C has maxBid 450,000 -> enabled
    const teamCButton = screen.getByRole("button", { name: /team c/i });
    const teamShortButton = screen.getByRole("button", {
      name: /team short/i,
    });
    const teamFullButton = screen.getByRole("button", { name: /team full/i });

    expect((teamCButton as HTMLButtonElement).disabled).toBe(false);
    expect((teamShortButton as HTMLButtonElement).disabled).toBe(true);
    expect((teamFullButton as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(teamCButton);

    await waitFor(() => {
      expect(placeBidMock).toHaveBeenCalledWith({
        auctionId: "auc-1",
        body: {
          auctionTeamId: "t-c",
          amount: 20000,
          expectedLotVersion: 1,
        },
      });
    });
  });

  it("triggers Sell Player, Mark Unsold, Park, and Undo Last Sale actions cleanly", async () => {
    const { state, snapshot } = buildLiveState({
      withCurrentLot: true,
      highestBidderTeamId: "t-c",
      currentBidAmount: 25000,
    });

    render(<AuctionLiveConsole state={state} initialSnapshot={snapshot} />);

    fireEvent.click(screen.getByRole("button", { name: /sell player/i }));
    await waitFor(() => {
      expect(sellLotMock).toHaveBeenCalledWith({
        auctionId: "auc-1",
        body: { expectedLotVersion: 1 },
      });
    });

    fireEvent.click(screen.getByRole("button", { name: /mark unsold/i }));
    await waitFor(() => {
      expect(markUnsoldMock).toHaveBeenCalledWith({
        auctionId: "auc-1",
        body: { expectedLotVersion: 1 },
      });
    });

    fireEvent.click(screen.getByRole("button", { name: /^park$/i }));
    await waitFor(() => {
      expect(parkLotMock).toHaveBeenCalledWith({
        auctionId: "auc-1",
        body: { expectedLotVersion: 1 },
      });
    });

    fireEvent.click(screen.getByRole("button", { name: /undo last sale/i }));
    await waitFor(() => {
      expect(undoLastSaleMock).toHaveBeenCalledWith("auc-1");
    });
  });

  it("allows bringing next player, reopening unsold, and finalizing with short-squad override guard", async () => {
    const { state, snapshot } = buildLiveState({
      status: "AWAITING_FINALIZATION",
      withCurrentLot: false,
      boughtCounts: [4, 6, 10],
      hasUnsold: true,
    });

    render(<AuctionLiveConsole state={state} initialSnapshot={snapshot} />);

    fireEvent.click(
      screen.getByRole("button", { name: /re-open unsold/i }),
    );
    await waitFor(() => {
      expect(reopenUnsoldMock).toHaveBeenCalledWith("auc-1");
    });

    const finalizeBtn = screen.getByRole("button", {
      name: /finalize & import/i,
    });
    expect((finalizeBtn as HTMLButtonElement).disabled).toBe(true);

    const overrideCheckbox = screen.getByLabelText(/allow short squads/i);
    fireEvent.click(overrideCheckbox);
    expect((finalizeBtn as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(finalizeBtn);
    await waitFor(() => {
      expect(finalizeMock).toHaveBeenCalledWith({
        auctionId: "auc-1",
        body: { allowShortSquads: true },
      });
    });
  });

  it("renders tournament link after completion and delegates Big Screen scene switches", async () => {
    const { state, snapshot } = buildLiveState({
      status: "COMPLETED",
      withCurrentLot: false,
      boughtCounts: [6, 6, 10],
    });

    render(<AuctionLiveConsole state={state} initialSnapshot={snapshot} />);

    expect(screen.getByText(/squads imported into tournament/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /team purses/i }));
    await waitFor(() => {
      expect(screenControlMock).toHaveBeenCalledWith({
        auctionId: "auc-1",
        body: { scene: "TEAM_PURSES" },
      });
    });
  });
});
