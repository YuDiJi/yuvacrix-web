import {
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
  createApi,
  fetchBaseQuery,
} from "@reduxjs/toolkit/query/react";
import type {
  AdminPinMutationResponse,
  AdminPrincipal,
  AdminUsersResponse,
} from "@/types/admin";

const rawAdminBaseQuery = fetchBaseQuery({
  baseUrl: process.env.NEXT_PUBLIC_API_URL,
  credentials: "include",
});

type AdminBaseQueryResult = Awaited<ReturnType<typeof rawAdminBaseQuery>>;
let adminRefreshInFlight: Promise<AdminBaseQueryResult> | null = null;

function expireAdminSession(dispatch: (action: unknown) => unknown) {
  dispatch(adminApi.util.resetApiState());
  if (
    typeof window !== "undefined" &&
    window.location.pathname !== "/admin/login"
  ) {
    window.location.replace("/admin/login");
  }
}

const adminBaseQuery: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawAdminBaseQuery(args, api, extraOptions);
  const path = typeof args === "string" ? args : args.url;

  if (
    result.error?.status === 401 &&
    path !== "/admin/auth/login" &&
    path !== "/admin/auth/refresh"
  ) {
    if (!adminRefreshInFlight) {
      adminRefreshInFlight = Promise.resolve(
        rawAdminBaseQuery(
          { url: "/admin/auth/refresh", method: "POST" },
          api,
          extraOptions,
        ),
      ).finally(() => {
        adminRefreshInFlight = null;
      });
    }

    const refreshResult = await adminRefreshInFlight;
    if (refreshResult.data) {
      result = await rawAdminBaseQuery(args, api, extraOptions);
      if (result.error?.status === 401) expireAdminSession(api.dispatch);
    } else {
      expireAdminSession(api.dispatch);
    }
  }

  return result;
};

interface AdminAuthResponse {
  success: true;
  admin: AdminPrincipal;
}

interface AdminCsrfResponse {
  success: true;
  csrfToken: string;
}

interface AdminCredentials {
  email: string;
  password: string;
}

interface AdminUserSearch {
  search: string;
  skip: number;
  limit: number;
}

interface PinMutationArgs {
  userId: string;
  reason: string;
}

async function csrfProtectedPinRequest(
  path: string,
  args: PinMutationArgs,
  baseQuery: Parameters<NonNullable<Parameters<typeof createApi>[0]["baseQuery"]>>[0],
) {
  const csrfResult = await baseQuery({
    url: "/admin/csrf-token",
    method: "GET",
    cache: "no-store",
  });
  if (csrfResult.error) return { error: csrfResult.error };

  const csrfToken = (csrfResult.data as AdminCsrfResponse | undefined)?.csrfToken;
  if (typeof csrfToken !== "string" || csrfToken.length === 0) {
    return {
      error: {
        status: "CUSTOM_ERROR" as const,
        error: "ADMIN_CSRF_TOKEN_UNAVAILABLE",
      },
    };
  }

  const result = await baseQuery({
    url: `/admin/users/${encodeURIComponent(args.userId)}/pin/${path}`,
    method: "POST",
    body: { reason: args.reason.trim() },
    headers: { "X-Yuvacrix-CSRF": csrfToken },
    cache: "no-store",
  });
  return result;
}

export const adminApi = createApi({
  reducerPath: "adminApi",
  baseQuery: adminBaseQuery,
  endpoints: (builder) => ({
    loginAdmin: builder.mutation<AdminAuthResponse, AdminCredentials>({
      query: (body) => ({
        url: "/admin/auth/login",
        method: "POST",
        body,
        cache: "no-store",
      }),
    }),
    getAdminMe: builder.query<AdminAuthResponse, void>({
      query: () => ({ url: "/admin/auth/me", cache: "no-store" }),
    }),
    getAdminUsers: builder.query<AdminUsersResponse, AdminUserSearch>({
      query: ({ search, skip, limit }) => ({
        url: "/admin/users",
        params: { search, skip, limit },
        cache: "no-store",
      }),
      transformResponse: (response: AdminUsersResponse): AdminUsersResponse => ({
        ...response,
        items: response.items.map(({ id, fullName, username, mobile }) => ({
          id,
          fullName,
          username,
          mobile,
        })),
      }),
      keepUnusedDataFor: 0,
    }),
    logoutAdmin: builder.mutation<{ success: true }, void>({
      query: () => ({ url: "/admin/auth/logout", method: "POST" }),
    }),
    assignAdminPin: builder.mutation<AdminPinMutationResponse, PinMutationArgs>({
      queryFn: (args, api, extraOptions, baseQuery) =>
        csrfProtectedPinRequest("assign", args, baseQuery),
    }),
    resetAdminPin: builder.mutation<AdminPinMutationResponse, PinMutationArgs>({
      queryFn: (args, api, extraOptions, baseQuery) =>
        csrfProtectedPinRequest("reset", args, baseQuery),
    }),
  }),
});

export const {
  useLoginAdminMutation,
  useGetAdminMeQuery,
  useGetAdminUsersQuery,
  useLazyGetAdminUsersQuery,
  useLogoutAdminMutation,
  useAssignAdminPinMutation,
  useResetAdminPinMutation,
} = adminApi;
