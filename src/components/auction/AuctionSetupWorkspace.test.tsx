import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { SPORT_TYPES } from "@/types/sport";
import { AuctionSetupWorkspace } from "./AuctionSetupWorkspace";
import type { AuctionStateResponse } from "@/types/auction";

const addTeamMock = vi.fn();
const removeTeamMock = vi.fn();
const addPlayerMock = vi.fn();
const removePlayerMock = vi.fn();
const goLiveMock = vi.fn();
const cancelMock = vi.fn();

const updatePlayerMock = vi.fn();

vi.mock("@/store/api/auctionApi", () => ({
  useAddAuctionTeamMutation: () => [addTeamMock, { isLoading: false }],
  useRemoveAuctionTeamMutation: () => [removeTeamMock, { isLoading: false }],
  useAddAuctionPlayerMutation: () => [addPlayerMock, { isLoading: false }],
  useUpdateAuctionPlayerMutation: () => [
    updatePlayerMock,
    { isLoading: false },
  ],
  useRemoveAuctionPlayerMutation: () => [
    removePlayerMock,
    { isLoading: false },
  ],
  useGoLiveAuctionMutation: () => [goLiveMock, { isLoading: false }],
  useCancelAuctionMutation: () => [cancelMock, { isLoading: false }],
}));

vi.mock("@/store/api/playerApi", () => ({
  useLazySearchPlayersQuery: () => [
    vi.fn(async () => ({ data: { players: [] } })),
    { isFetching: false },
  ],
  useLazySearchPlayerMobileQuery: () => [
    vi.fn(async () => ({ data: { player: null } })),
    { isFetching: false },
  ],
  useCreatePlayerMutation: () => [
    vi.fn(async () => ({ unwrap: async () => ({ player: { id: "p-new" } }) })),
    { isLoading: false },
  ],
}));

function buildState(ready: boolean): AuctionStateResponse {
  return {
    auction: {
      id: "auc-1",
      sportType: SPORT_TYPES.CRICKET,
      tournamentId: "tour-1",
      title: "Premier Cricket Auction",
      status: "DRAFT",
      config: {
        startingPurse: 500000,
        minAuctionPlayers: 6,
        maxAuctionPlayers: 10,
        defaultBasePrice: 10000,
        bidIncrements: [10000, 25000, 50000],
      },
      currentLot: null,
      screenState: {
        activeScene: "AUTO",
        spotlightTeamId: null,
        showMaxBid: true,
        showBidHistory: true,
        pauseEndsAt: null,
      },
      version: 1,
      finalizedAt: null,
      importedAt: null,
      createdBy: "u-1",
      updatedBy: "u-1",
      createdAt: "2026-12-21T00:00:00.000Z",
      updatedAt: "2026-12-21T00:00:00.000Z",
    },
    teams: [
      {
        id: "t-1",
        auctionId: "auc-1",
        name: "Team Alpha",
        nameLower: "team alpha",
        shortName: "ALP",
        logoUrl: null,
        primaryColor: "#1E40AF",
        captainPlayerId: "cap-1",
        captainUserId: null,
        startingPurse: 500000,
        remainingPurse: 500000,
        boughtCount: 0,
        createdTeamId: null,
        maxBid: 450000,
        remainingMinSlots: 6,
        remainingMaxSlots: 10,
        createdAt: "2026-12-21T00:00:00.000Z",
        updatedAt: "2026-12-21T00:00:00.000Z",
      },
    ],
    players: [
      {
        id: "ap-1",
        auctionId: "auc-1",
        playerId: "p-1",
        playerNameSnapshot: "Virat Demo",
        playerImageSnapshot: null,
        sportSummarySnapshot: { playerRole: "BATTER" },
        basePrice: 10000,
        category: "Marquee",
        badge: "STAR",
        jerseyName: "VIRAT",
        jerseyNumber: 18,
        tshirtSize: "L",
        status: "AVAILABLE",
        queueOrder: 1,
        roundNumber: 1,
        soldPrice: null,
        soldToTeamId: null,
        createdAt: "2026-12-21T00:00:00.000Z",
        updatedAt: "2026-12-21T00:00:00.000Z",
      },
    ],
    readiness: ready
      ? { ready: true, reasons: [] }
      : {
          ready: false,
          reasons: [
            "AT_LEAST_TWO_TEAMS_REQUIRED",
            "INSUFFICIENT_PLAYER_POOL_FOR_MIN_SQUADS",
          ],
        },
  };
}

describe("AuctionSetupWorkspace", () => {
  beforeEach(() => {
    addTeamMock.mockReset();
    removeTeamMock.mockReset();
    addPlayerMock.mockReset();
    removePlayerMock.mockReset();
    goLiveMock.mockReset();
    cancelMock.mockReset();
  });

  it("displays team purse/MaxBid stats, readiness blockers, and disables Go Live until ready", () => {
    render(<AuctionSetupWorkspace state={buildState(false)} />);

    expect(screen.getByText(/team alpha/i)).toBeTruthy();
    expect(screen.getByText(/450,000|4,50,000/)).toBeTruthy();
    expect(screen.getByText(/at least 2 teams/i)).toBeTruthy();

    const playersTab = screen.getByRole("button", {
      name: /players/i,
    }) as HTMLButtonElement;
    expect(playersTab.disabled).toBe(true);

    const goLiveBtn = screen.getByRole("button", {
      name: /go live/i,
    }) as HTMLButtonElement;
    expect(goLiveBtn.disabled).toBe(true);
  });

  it("switches to Players tab, displays sport summary badge, and triggers Go Live when ready", async () => {
    goLiveMock.mockReturnValue({ unwrap: async () => ({ status: "LIVE" }) });
    const onGoLiveSuccess = vi.fn();

    render(
      <AuctionSetupWorkspace
        state={buildState(true)}
        onGoLiveSuccess={onGoLiveSuccess}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /players/i }));
    expect(screen.getByText(/virat demo/i)).toBeTruthy();
    expect(screen.getByText(/batter/i)).toBeTruthy();

    const goLiveBtn = screen.getByRole("button", {
      name: /go live/i,
    }) as HTMLButtonElement;
    expect(goLiveBtn.disabled).toBe(false);
    fireEvent.click(goLiveBtn);

    await waitFor(() => {
      expect(goLiveMock).toHaveBeenCalledWith("auc-1");
      expect(onGoLiveSuccess).toHaveBeenCalled();
    });
  });
});
