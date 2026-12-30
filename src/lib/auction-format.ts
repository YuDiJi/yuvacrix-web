import { SPORT_TYPES, type SportType } from "@/types/sport";

export function formatAuctionCurrency(value: number): string {
  return value.toLocaleString("en-IN");
}

export function formatSportSummaryEntries(
  summary: Record<string, unknown>,
): string[] {
  return Object.entries(summary)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `${k.replace(/([A-Z])/g, " $1").trim()}: ${String(v)}`);
}

export function getTournamentBackPath(
  sportType: SportType,
  tournamentId: string,
): string {
  if (sportType === SPORT_TYPES.VOLLEYBALL) {
    return `/volleyball/tournaments/${tournamentId}`;
  }
  return `/tournaments/${tournamentId}`;
}

const ERROR_MESSAGES: Record<string, string> = {
  MAX_BID_EXCEEDED: "Bid exceeds team MaxBid reserve limit.",
  SQUAD_FULL: "Team has already reached max auction picks.",
  BID_AMOUNT_TOO_LOW: "Bid must exceed the current highest bid.",
  NO_BID_FOR_PLAYER: "Place at least one bid before selling this player.",
  LOT_VERSION_CONFLICT: "Lot changed on another action; state refreshed.",
  TEAM_BELOW_MIN_AUCTION_PLAYERS:
    "One or more teams are below minimum picks. Enable short squad override to proceed.",
  NO_UNSOLD_OR_PARKED_PLAYERS: "No unsold or parked players to re-open.",
  NO_SALE_TO_UNDO: "No completed sale is available to undo.",
};

export function getApiErrorStatus(error: unknown): number | undefined {
  if (error && typeof error === "object" && "status" in error) {
    const s = (error as { status?: unknown }).status;
    return typeof s === "number" ? s : undefined;
  }
  return undefined;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (
    error &&
    typeof error === "object" &&
    "data" in error &&
    error.data &&
    typeof error.data === "object" &&
    "message" in error.data
  ) {
    const raw = (error.data as { message?: unknown }).message;
    const code = Array.isArray(raw) ? String(raw[0] ?? "") : String(raw ?? "");
    if (code && ERROR_MESSAGES[code]) {
      return ERROR_MESSAGES[code];
    }
    if (code) {
      return code;
    }
  }
  return fallback;
}
