import type {
  AddAuctionPlayerInput,
  Auction,
  AuctionDrawMode,
  AuctionPlayer,
  AuctionPlayerBidsResponse,
  AuctionScreenPayload,
  AuctionScreenScene,
  AuctionStateResponse,
  AuctionTeamView,
  CreateAuctionInput,
  CreateAuctionTeamInput,
  FinalizeAuctionResponse,
  UpdateAuctionPlayerInput,
  UpdateAuctionTeamInput,
} from "@/types/auction";
import type { SportType } from "@/types/sport";
import { baseApi } from "./baseApi";

export const auctionApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    createAuction: builder.mutation<Auction, CreateAuctionInput>({
      query: (body) => ({
        url: "/auctions",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Auction"],
    }),

    getAuctionByTournament: builder.query<
      Auction | null,
      { sportType: SportType; tournamentId: string }
    >({
      query: ({ sportType, tournamentId }) => ({
        url: `/auctions/by-tournament/${sportType}/${tournamentId}`,
      }),
      transformResponse: (
        response: Auction | { auction: Auction | null } | null,
      ): Auction | null => {
        if (response && typeof response === "object" && "auction" in response) {
          return response.auction;
        }
        return response;
      },
      providesTags: ["Auction"],
    }),

    getAuctionState: builder.query<AuctionStateResponse, string>({
      query: (auctionId) => ({
        url: `/auctions/${auctionId}`,
      }),
      providesTags: (_res, _err, auctionId) => [
        { type: "Auction", id: auctionId },
        "Auction",
        "AuctionTeams",
        "AuctionPlayers",
      ],
    }),

    addAuctionTeam: builder.mutation<
      AuctionTeamView,
      { auctionId: string; body: CreateAuctionTeamInput }
    >({
      query: ({ auctionId, body }) => ({
        url: `/auctions/${auctionId}/teams`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
        "AuctionTeams",
      ],
    }),

    updateAuctionTeam: builder.mutation<
      AuctionTeamView,
      { auctionId: string; auctionTeamId: string; body: UpdateAuctionTeamInput }
    >({
      query: ({ auctionId, auctionTeamId, body }) => ({
        url: `/auctions/${auctionId}/teams/${auctionTeamId}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
        "AuctionTeams",
      ],
    }),

    removeAuctionTeam: builder.mutation<
      { success: boolean },
      { auctionId: string; auctionTeamId: string }
    >({
      query: ({ auctionId, auctionTeamId }) => ({
        url: `/auctions/${auctionId}/teams/${auctionTeamId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
        "AuctionTeams",
      ],
    }),

    addAuctionPlayer: builder.mutation<
      AuctionPlayer,
      { auctionId: string; body: AddAuctionPlayerInput }
    >({
      query: ({ auctionId, body }) => ({
        url: `/auctions/${auctionId}/players`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
        "AuctionPlayers",
      ],
    }),

    updateAuctionPlayer: builder.mutation<
      AuctionPlayer,
      {
        auctionId: string;
        auctionPlayerId: string;
        body: UpdateAuctionPlayerInput;
      }
    >({
      query: ({ auctionId, auctionPlayerId, body }) => ({
        url: `/auctions/${auctionId}/players/${auctionPlayerId}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
        "AuctionPlayers",
      ],
    }),

    removeAuctionPlayer: builder.mutation<
      { success: boolean },
      { auctionId: string; auctionPlayerId: string }
    >({
      query: ({ auctionId, auctionPlayerId }) => ({
        url: `/auctions/${auctionId}/players/${auctionPlayerId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
        "AuctionPlayers",
      ],
    }),

    goLiveAuction: builder.mutation<Auction, string>({
      query: (auctionId) => ({
        url: `/auctions/${auctionId}/go-live`,
        method: "POST",
      }),
      invalidatesTags: (_res, _err, auctionId) => [
        { type: "Auction", id: auctionId },
        "Auction",
      ],
    }),

    cancelAuction: builder.mutation<Auction, string>({
      query: (auctionId) => ({
        url: `/auctions/${auctionId}/cancel`,
        method: "POST",
      }),
      invalidatesTags: (_res, _err, auctionId) => [
        { type: "Auction", id: auctionId },
        "Auction",
      ],
    }),

    nextAuctionLot: builder.mutation<
      AuctionScreenPayload,
      {
        auctionId: string;
        body: {
          auctionPlayerId?: string;
          randomize?: boolean;
          drawMode?: AuctionDrawMode;
          autoNext?: boolean;
        };
      }
    >({
      query: ({ auctionId, body }) => ({
        url: `/auctions/${auctionId}/lots/next`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
      ],
    }),

    placeAuctionBid: builder.mutation<
      AuctionScreenPayload,
      {
        auctionId: string;
        body: {
          auctionTeamId: string;
          amount: number;
          expectedLotVersion: number;
        };
      }
    >({
      query: ({ auctionId, body }) => ({
        url: `/auctions/${auctionId}/lots/bid`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
      ],
    }),

    sellAuctionLot: builder.mutation<
      AuctionScreenPayload,
      {
        auctionId: string;
        body: {
          auctionTeamId?: string;
          soldPrice?: number;
          expectedLotVersion: number;
          randomizeNext?: boolean;
        };
      }
    >({
      query: ({ auctionId, body }) => ({
        url: `/auctions/${auctionId}/lots/sell`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
      ],
    }),

    markAuctionPlayerUnsold: builder.mutation<
      AuctionScreenPayload,
      {
        auctionId: string;
        body: { expectedLotVersion: number; randomizeNext?: boolean };
      }
    >({
      query: ({ auctionId, body }) => ({
        url: `/auctions/${auctionId}/lots/unsold`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
      ],
    }),

    parkAuctionPlayer: builder.mutation<
      AuctionScreenPayload,
      {
        auctionId: string;
        body: { expectedLotVersion: number; randomizeNext?: boolean };
      }
    >({
      query: ({ auctionId, body }) => ({
        url: `/auctions/${auctionId}/lots/park`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
      ],
    }),

    putBackAuctionPlayer: builder.mutation<
      AuctionScreenPayload,
      { auctionId: string; auctionPlayerId: string }
    >({
      query: ({ auctionId, auctionPlayerId }) => ({
        url: `/auctions/${auctionId}/players/${auctionPlayerId}/put-back`,
        method: "POST",
      }),
      invalidatesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
      ],
    }),

    undoLastAuctionSale: builder.mutation<AuctionScreenPayload, string>({
      query: (auctionId) => ({
        url: `/auctions/${auctionId}/undo-last-sale`,
        method: "POST",
      }),
      invalidatesTags: (_res, _err, auctionId) => [
        { type: "Auction", id: auctionId },
      ],
    }),

    reopenUnsoldAuctionPlayers: builder.mutation<AuctionScreenPayload, string>({
      query: (auctionId) => ({
        url: `/auctions/${auctionId}/unsold/reopen`,
        method: "POST",
      }),
      invalidatesTags: (_res, _err, auctionId) => [
        { type: "Auction", id: auctionId },
      ],
    }),

    pauseAuction: builder.mutation<
      AuctionScreenPayload,
      { auctionId: string; body: { breakMinutes?: number } }
    >({
      query: ({ auctionId, body }) => ({
        url: `/auctions/${auctionId}/pause`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
      ],
    }),

    resumeAuction: builder.mutation<AuctionScreenPayload, string>({
      query: (auctionId) => ({
        url: `/auctions/${auctionId}/resume`,
        method: "POST",
      }),
      invalidatesTags: (_res, _err, auctionId) => [
        { type: "Auction", id: auctionId },
      ],
    }),

    updateAuctionScreenControl: builder.mutation<
      AuctionScreenPayload,
      {
        auctionId: string;
        body: {
          scene?: AuctionScreenScene;
          spotlightTeamId?: string | null;
          showMaxBid?: boolean;
          showBidHistory?: boolean;
        };
      }
    >({
      query: ({ auctionId, body }) => ({
        url: `/auctions/${auctionId}/screen-control`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
      ],
    }),

    finalizeAuction: builder.mutation<
      FinalizeAuctionResponse,
      { auctionId: string; body: { allowShortSquads?: boolean } }
    >({
      query: ({ auctionId, body }) => ({
        url: `/auctions/${auctionId}/finalize`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
        "Auction",
        "Tournament",
        "TournamentTeam",
        "VolleyballTournament",
        "VolleyballTournamentTeams",
        "Team",
      ],
    }),

    getAuctionScreenSnapshot: builder.query<AuctionScreenPayload, string>({
      query: (auctionId) => ({
        url: `/auctions/${auctionId}/screen`,
      }),
      providesTags: (_res, _err, auctionId) => [
        { type: "Auction", id: auctionId },
      ],
    }),

    getAuctionPlayerBids: builder.query<
      AuctionPlayerBidsResponse,
      { auctionId: string; auctionPlayerId: string }
    >({
      query: ({ auctionId, auctionPlayerId }) => ({
        url: `/auctions/${auctionId}/players/${auctionPlayerId}/bids`,
      }),
      providesTags: (_res, _err, { auctionId }) => [
        { type: "Auction", id: auctionId },
      ],
    }),
  }),
});

export const {
  useCreateAuctionMutation,
  useGetAuctionByTournamentQuery,
  useGetAuctionStateQuery,
  useAddAuctionTeamMutation,
  useUpdateAuctionTeamMutation,
  useRemoveAuctionTeamMutation,
  useAddAuctionPlayerMutation,
  useUpdateAuctionPlayerMutation,
  useRemoveAuctionPlayerMutation,
  useGoLiveAuctionMutation,
  useCancelAuctionMutation,
  useNextAuctionLotMutation,
  usePlaceAuctionBidMutation,
  useSellAuctionLotMutation,
  useMarkAuctionPlayerUnsoldMutation,
  useParkAuctionPlayerMutation,
  usePutBackAuctionPlayerMutation,
  useUndoLastAuctionSaleMutation,
  useReopenUnsoldAuctionPlayersMutation,
  usePauseAuctionMutation,
  useResumeAuctionMutation,
  useUpdateAuctionScreenControlMutation,
  useFinalizeAuctionMutation,
  useGetAuctionScreenSnapshotQuery,
  useGetAuctionPlayerBidsQuery,
  useLazyGetAuctionPlayerBidsQuery,
} = auctionApi;
