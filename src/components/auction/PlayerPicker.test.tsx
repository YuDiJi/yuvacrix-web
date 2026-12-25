import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SPORT_TYPES } from "@/types/sport";
import { PlayerPicker } from "./PlayerPicker";

const searchPlayersTriggerMock = vi.fn();
const searchMobileTriggerMock = vi.fn();
const createPlayerMock = vi.fn();

vi.mock("@/store/api/playerApi", () => ({
  useLazySearchPlayersQuery: () => [
    searchPlayersTriggerMock,
    { isFetching: false },
  ],
  useLazySearchPlayerMobileQuery: () => [
    searchMobileTriggerMock,
    { isFetching: false },
  ],
  useCreatePlayerMutation: () => [createPlayerMock, { isLoading: false }],
}));

describe("PlayerPicker", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queries /players/search with query param and selects from array response", async () => {
    const onSelect = vi.fn();
    searchPlayersTriggerMock.mockReturnValue({
      unwrap: async () => [
        { id: "p-cap-1", fullName: "Captain Rohit", city: "Mumbai" },
      ],
    });

    render(
      <PlayerPicker
        sportType={SPORT_TYPES.CRICKET}
        selectedPlayer={null}
        onSelect={onSelect}
      />,
    );

    fireEvent.change(
      screen.getByPlaceholderText(/search player by name or mobile/i),
      { target: { value: "Rohit" } },
    );
    fireEvent.click(screen.getByRole("button", { name: /^find$/i }));

    await waitFor(() => {
      expect(searchPlayersTriggerMock).toHaveBeenCalledWith({ q: "Rohit" });
    });

    const resultBtn = await screen.findByRole("button", {
      name: /captain rohit/i,
    });
    fireEvent.click(resultBtn);
    expect(onSelect).toHaveBeenCalledWith({
      id: "p-cap-1",
      fullName: "Captain Rohit",
    });
  });

  it("creates a guest captain from direct PlayerEntity response and selects it immediately", async () => {
    const onSelect = vi.fn();
    createPlayerMock.mockReturnValue({
      unwrap: async () => ({
        id: "p-guest-1",
        fullName: "Guest Captain",
      }),
    });

    render(
      <PlayerPicker
        sportType={SPORT_TYPES.VOLLEYBALL}
        actorUserId="507f1f77bcf86cd799439011"
        selectedPlayer={null}
        onSelect={onSelect}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /guest/i }));
    fireEvent.change(screen.getByPlaceholderText(/guest player full name/i), {
      target: { value: "Guest Captain" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^create$/i }));

    await waitFor(() => {
      expect(onSelect).toHaveBeenCalledWith({
        id: "p-guest-1",
        fullName: "Guest Captain",
      });
    });
  });
});
