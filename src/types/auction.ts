import { SportType } from "./sport";

export const AUCTION_STATUSES = {
  DRAFT: "DRAFT",
  LIVE: "LIVE",
  PAUSED: "PAUSED",
  AWAITING_FINALIZATION: "AWAITING_FINALIZATION",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
} as const;

export type AuctionStatus =
  (typeof AUCTION_STATUSES)[keyof typeof AUCTION_STATUSES];

export const AUCTION_PLAYER_STATUSES = {
  AVAILABLE: "AVAILABLE",
  IN_AUCTION: "IN_AUCTION",
  SOLD: "SOLD",
  UNSOLD: "UNSOLD",
  PARKED: "PARKED",
} as const;

export type AuctionPlayerStatus =
  (typeof AUCTION_PLAYER_STATUSES)[keyof typeof AUCTION_PLAYER_STATUSES];

export const AUCTION_SCREEN_SCENES = {
  AUTO: "AUTO",
  PLAYER_CARD: "PLAYER_CARD",
  TEAM_PURSES: "TEAM_PURSES",
  TEAM_SQUAD: "TEAM_SQUAD",
  TOP_BUYS: "TOP_BUYS",
  RESULTS: "RESULTS",
} as const;

export type AuctionScreenScene =
  (typeof AUCTION_SCREEN_SCENES)[keyof typeof AUCTION_SCREEN_SCENES];

export type AuctionBidActionType =
  | "BID"
  | "SALE"
  | "UNDO"
  | "UNSOLD"
  | "PARK";

export interface AuctionConfig {
  startingPurse: number;
  minAuctionPlayers: number;
  maxAuctionPlayers: number;
  defaultBasePrice: number;
  bidIncrements: number[];
}

export interface AuctionCurrentLot {
  auctionPlayerId: string;
  currentBidAmount: number;
  highestBidderTeamId: string | null;
  lotVersion: number;
  autoNext: boolean;
}

export interface AuctionScreenState {
  activeScene: AuctionScreenScene;
  spotlightTeamId: string | null;
  showMaxBid: boolean;
  showBidHistory: boolean;
  pauseEndsAt: string | null;
}

export interface Auction {
  id: string;
  sportType: SportType;
  tournamentId: string;
  title: string;
  status: AuctionStatus;
  config: AuctionConfig;
  currentLot: AuctionCurrentLot | null;
  screenState: AuctionScreenState;
  version: number;
  finalizedAt: string | null;
  importedAt: string | null;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuctionTeamView {
  id: string;
  auctionId: string;
  name: string;
  nameLower: string;
  shortName: string | null;
  logoUrl: string | null;
  primaryColor: string;
  captainPlayerId: string;
  captainUserId: string | null;
  startingPurse: number;
  remainingPurse: number;
  boughtCount: number;
  createdTeamId: string | null;
  maxBid: number;
  remainingMinSlots: number;
  remainingMaxSlots: number;
  createdAt: string;
  updatedAt: string;
}

export interface AuctionPlayer {
  id: string;
  auctionId: string;
  playerId: string;
  playerNameSnapshot: string;
  playerImageSnapshot: string | null;
  sportSummarySnapshot: Record<string, unknown>;
  basePrice: number;
  category: string | null;
  badge: string | null;
  jerseyName: string | null;
  jerseyNumber: number | null;
  tshirtSize: string | null;
  status: AuctionPlayerStatus;
  queueOrder: number;
  roundNumber: number;
  soldPrice: number | null;
  soldToTeamId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuctionBid {
  id: string;
  auctionId: string;
  auctionPlayerId: string;
  auctionTeamId: string | null;
  roundNumber: number;
  sequence: number;
  actionType: AuctionBidActionType;
  amount: number;
  revertedByActionId: string | null;
  actorUserId: string;
  createdAt: string;
}

export interface AuctionReadinessResult {
  ready: boolean;
  reasons: string[];
}

export interface AuctionStateResponse {
  auction: Auction;
  teams: AuctionTeamView[];
  players: AuctionPlayer[];
  readiness: AuctionReadinessResult;
}

export interface AuctionScreenPayload {
  auction: Pick<
    Auction,
    | "id"
    | "sportType"
    | "tournamentId"
    | "title"
    | "status"
    | "config"
    | "currentLot"
    | "screenState"
    | "version"
  >;
  currentLotPlayer: AuctionPlayer | null;
  teams: AuctionTeamView[];
  topBuys: AuctionPlayer[];
  recentBids: AuctionBid[];
  poolSummary: {
    total: number;
    available: number;
    sold: number;
    unsold: number;
    parked: number;
    inAuction: number;
  };
}

export interface CreateAuctionInput {
  sportType: SportType;
  tournamentId: string;
  title?: string;
  startingPurse: number;
  minAuctionPlayers: number;
  maxAuctionPlayers: number;
  defaultBasePrice: number;
  bidIncrements?: number[];
}

export interface CreateAuctionTeamInput {
  name: string;
  shortName?: string;
  logoUrl?: string;
  primaryColor?: string;
  captainPlayerId: string;
  startingPurse?: number;
}

export interface UpdateAuctionTeamInput {
  name?: string;
  shortName?: string;
  logoUrl?: string;
  primaryColor?: string;
  captainPlayerId?: string;
  startingPurse?: number;
}

export interface AddAuctionPlayerInput {
  playerId: string;
  basePrice?: number;
  category?: string;
  badge?: string;
  jerseyName?: string;
  jerseyNumber?: number;
  tshirtSize?: string;
}

export interface UpdateAuctionPlayerInput {
  basePrice?: number;
  category?: string;
  badge?: string;
  jerseyName?: string;
  jerseyNumber?: number;
  tshirtSize?: string;
  queueOrder?: number;
}

export interface FinalizeAuctionResponse {
  auction: Auction;
  teams: AuctionTeamView[];
  importedCount: number;
  alreadyFinalized: boolean;
}
