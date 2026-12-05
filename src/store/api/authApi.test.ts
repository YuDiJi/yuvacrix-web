import { configureStore } from "@reduxjs/toolkit";
import { afterEach, describe, expect, it, vi } from "vitest";

const user = {
  id: "user-1",
  mobile: "9876543210",
  username: "player",
  roles: ["USER"],
  status: "ACTIVE",
  isMobileVerified: true,
  isProfileCompleted: true,
  createdAt: "2026-12-05T00:00:00.000Z",
  updatedAt: "2026-12-05T00:00:00.000Z",
};

async function loadApi() {
  vi.resetModules();
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.test/api/v1";
  const { authApi } = await import("./authApi");
  const store = configureStore({
    reducer: { [authApi.reducerPath]: authApi.reducer },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(authApi.middleware),
  });
  return { authApi, store };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("YC-0001 auth API contracts", () => {
  it("requests the authoritative login policy with included credentials", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      jsonResponse({ success: true, loginMethod: "PIN" }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { authApi, store } = await loadApi();

    expect(authApi.endpoints.getLoginPolicy).toBeDefined();
    const response = await store
      .dispatch(authApi.endpoints.getLoginPolicy.initiate())
      .unwrap();

    expect(response).toEqual({ success: true, loginMethod: "PIN" });
    const request = fetchMock.mock.calls[0][0] as Request;
    expect(request.url).toBe("https://api.example.test/api/v1/auth/login-policy");
    expect(request.method).toBe("GET");
    expect(request.credentials).toBe("include");
  });

  it("posts a private PIN and retains the authenticated user envelope", async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit) =>
        jsonResponse({ success: true, user }, 201),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { authApi, store } = await loadApi();

    expect(authApi.endpoints.loginPin).toBeDefined();
    const response = await store
      .dispatch(
        authApi.endpoints.loginPin.initiate({
          mobile: "9876543210",
          pin: "004271",
        }),
      )
      .unwrap();

    expect(response).toEqual({ success: true, user });
    const request = fetchMock.mock.calls[0][0] as Request;
    expect(request.url).toBe("https://api.example.test/api/v1/auth/login-pin");
    expect(request.method).toBe("POST");
    expect(request.credentials).toBe("include");
    expect(await request.clone().json()).toEqual({
      mobile: "9876543210",
      pin: "004271",
    });
  });

  it("does not treat a public PIN-login 401 as an expired session", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        {
          success: false,
          code: "INVALID_CREDENTIALS",
          message: "Unable to authenticate",
        },
        401,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { authApi, store } = await loadApi();

    const result = await store.dispatch(
      authApi.endpoints.loginPin.initiate({
        mobile: "9876543210",
        pin: "004271",
      }),
    );

    expect(result.error).toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
