import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { SPORT_TYPES } from "@/types/sport";
import { TournamentAuctionBanner } from "./TournamentAuctionBanner";

const pushMock = vi.fn();
const createAuctionMock = vi.fn();
const useGetAuctionByTournamentQueryMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("@/store/api/auctionApi", () => ({
  useGetAuctionByTournamentQuery: (...args: unknown[]) =>
    useGetAuctionByTournamentQueryMock(...args),
  useCreateAuctionMutation: () => [
    createAuctionMock,
    { isLoading: false, error: null },
  ],
}));

describe("TournamentAuctionBanner", () => {
  beforeEach(() => {
    pushMock.mockReset();
    createAuctionMock.mockReset();
    useGetAuctionByTournamentQueryMock.mockReset();
  });

  it("lets organizer create an auction on an eligible DRAFT tournament with 0 teams and 0 fixtures", async () => {
    useGetAuctionByTournamentQueryMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: { status: 404 },
    });
    createAuctionMock.mockReturnValue({
      unwrap: async () => ({ id: "auc-new-1" }),
    });

    render(
      <TournamentAuctionBanner
        sportType={SPORT_TYPES.CRICKET}
        tournamentId="tour-1"
        tournamentStatus="DRAFT"
        teamCount={0}
        fixtureCount={0}
        canManage
      />,
    );

    const setupBtn = screen.getByRole("button", {
      name: /setup player auction/i,
    });
    fireEvent.click(setupBtn);

    const submitBtn = screen.getByRole("button", {
      name: /create auction/i,
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(createAuctionMock).toHaveBeenCalledWith(
        expect.objectContaining({
          sportType: SPORT_TYPES.CRICKET,
          tournamentId: "tour-1",
          startingPurse: 500000,
          minAuctionPlayers: 6,
          maxAuctionPlayers: 10,
          defaultBasePrice: 10000,
        }),
      );
      expect(pushMock).toHaveBeenCalledWith("/auctions/auc-new-1");
    });
  });

  it("hides auction setup when tournament already has teams or fixtures", () => {
    useGetAuctionByTournamentQueryMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: { status: 404 },
    });

    const { container } = render(
      <TournamentAuctionBanner
        sportType={SPORT_TYPES.VOLLEYBALL}
        tournamentId="tour-vb-1"
        tournamentStatus="DRAFT"
        teamCount={2}
        fixtureCount={0}
        canManage
      />,
    );

    expect(container.textContent).toBe("");
  });

  it("renders Open Auction Console and Watch Live Screen actions when auction exists", () => {
    useGetAuctionByTournamentQueryMock.mockReturnValue({
      data: {
        id: "auc-live-1",
        title: "Volleyball Auction 2026",
        status: "LIVE",
      },
      isLoading: false,
      error: null,
    });

    render(
      <TournamentAuctionBanner
        sportType={SPORT_TYPES.VOLLEYBALL}
        tournamentId="tour-vb-1"
        tournamentStatus="DRAFT"
        teamCount={0}
        fixtureCount={0}
        canManage
      />,
    );

    expect(screen.getByText(/volleyball auction 2026/i)).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /open auction console/i }),
    );
    expect(pushMock).toHaveBeenCalledWith("/auctions/auc-live-1");

    fireEvent.click(
      screen.getByRole("button", { name: /watch live screen/i }),
    );
    expect(pushMock).toHaveBeenCalledWith("/auctions/auc-live-1/screen");
  });
});
