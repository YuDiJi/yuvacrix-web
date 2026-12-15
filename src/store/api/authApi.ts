import type {
  ApiErrorBody,
  ActivatePinRequest,
  AuthenticatedUserResponse,
  CompletePinRegistrationRequest,
  LoginPinRequest,
  LoginPolicyResponse,
  VerifyTemporaryPinRequest,
  VerifyTemporaryPinResponse,
} from "@/types/auth";
import { MeResponse } from "@/types/user";
import { baseApi } from "./baseApi";
import type { AppDispatch } from "@/store";

export function isLoginMethodDisabled(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("data" in error)) return false;
  const data = error.data as ApiErrorBody | undefined;
  return data?.code === "LOGIN_METHOD_DISABLED";
}

export function completePinRegistrationEphemerally(
  dispatch: AppDispatch,
  input: CompletePinRegistrationRequest,
) {
  return dispatch(
    authApi.endpoints.completePinRegistration.initiate(input, { track: false }),
  ).unwrap();
}

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getLoginPolicy: builder.query<LoginPolicyResponse, void>({
      query: () => ({
        url: "/auth/login-policy",
        method: "GET",
      }),
      keepUnusedDataFor: 0,
    }),

    sendOtp: builder.mutation<
      {
        success: boolean;
        message: string;
        cooldownSeconds: number;
        validForSeconds: number;
      },
      string
    >({
      query: (mobile) => ({
        url: "/auth/send-otp",
        method: "POST",
        body: {
          mobile,
        },
      }),
      invalidatesTags: ["Auth"],
    }),

    verifyOtp: builder.mutation<
      AuthenticatedUserResponse,
      {
        mobile: string;
        otp: string;
      }
    >({
      query: ({ mobile, otp }) => ({
        url: "/auth/verify-otp",
        method: "POST",
        body: {
          mobile,
          otp,
        },
      }),
      invalidatesTags: ["Auth"],
    }),

    loginPin: builder.mutation<AuthenticatedUserResponse, LoginPinRequest>({
      query: ({ mobile, pin }) => ({
        url: "/auth/login-pin",
        method: "POST",
        body: { mobile, pin },
      }),
      invalidatesTags: ["Auth"],
    }),

    verifyTemporaryPin: builder.mutation<
      VerifyTemporaryPinResponse,
      VerifyTemporaryPinRequest
    >({
      query: ({ mobile, temporaryPin }) => ({
        url: "/auth/verify-temporary-pin",
        method: "POST",
        body: { mobile, temporaryPin },
      }),
    }),

    activatePin: builder.mutation<AuthenticatedUserResponse, ActivatePinRequest>({
      query: ({ grant, privatePin }) => ({
        url: "/auth/activate-pin",
        method: "POST",
        headers: { Authorization: `Activation ${grant}` },
        body: { privatePin },
      }),
      invalidatesTags: ["Auth"],
    }),

    completePinRegistration: builder.mutation<
      AuthenticatedUserResponse,
      CompletePinRegistrationRequest
    >({
      query: ({ mobile, privatePin }) => ({
        url: "/auth/register/complete",
        method: "POST",
        body: { mobile, privatePin },
      }),
      invalidatesTags: ["Auth"],
    }),

    getMe: builder.query<MeResponse, void>({
      query: () => ({
        url: "/users/me",
        method: "GET",
      }),
      providesTags: ["Auth"],
    }),

    updateProfile: builder.mutation({
      query: (body) => ({
        url: "/users/me",
        method: "PATCH",
        body,
      }),

      invalidatesTags: ["Auth"],
    }),

    logout: builder.mutation<void, void>({
      query: () => ({
        url: "/auth/logout",
        method: "POST",
      }),
      invalidatesTags: ["Auth"],
    }),
  }),
});

export const {
  useGetLoginPolicyQuery,
  useSendOtpMutation,
  useVerifyOtpMutation,
  useLoginPinMutation,
  useVerifyTemporaryPinMutation,
  useActivatePinMutation,
  useUpdateProfileMutation,
  useLazyGetMeQuery,
  useGetMeQuery,
  useLogoutMutation,
} = authApi;
