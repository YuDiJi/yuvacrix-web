import { configureStore } from "@reduxjs/toolkit";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("adminApi session isolation", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("refreshes only the admin session after an admin request expires", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:3006/api/v1");
    vi.resetModules();
    const { adminApi } = await import("./adminApi");
    const requestUrls: string[] = [];
    let meRequests = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = input instanceof Request ? input.url : String(input);
        requestUrls.push(url);
        if (url.endsWith("/admin/auth/me")) {
          meRequests += 1;
          if (meRequests === 1) {
            return new Response(JSON.stringify({ statusCode: 401 }), {
              status: 401,
              headers: { "Content-Type": "application/json" },
            });
          }
          return new Response(
            JSON.stringify({
              success: true,
              admin: { id: "admin-1", permissions: ["users.read"] },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.endsWith("/admin/auth/refresh")) {
          return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response("unexpected request", { status: 500 });
      }),
    );

    const testApi = adminApi.injectEndpoints({
      endpoints: (builder) => ({
        adminMeProbe: builder.query<
          { admin: { id: string; permissions: string[] } },
          void
        >({ query: () => "/admin/auth/me" }),
      }),
      overrideExisting: true,
    });
    const store = configureStore({
      reducer: { [testApi.reducerPath]: testApi.reducer },
      middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware().concat(testApi.middleware),
    });

    await expect(
      store.dispatch(testApi.endpoints.adminMeProbe.initiate()).unwrap(),
    ).resolves.toEqual({
      success: true,
      admin: { id: "admin-1", permissions: ["users.read"] },
    });
    expect(requestUrls.map((url) => new URL(url).pathname)).toEqual([
      "/api/v1/admin/auth/me",
      "/api/v1/admin/auth/refresh",
      "/api/v1/admin/auth/me",
    ]);
    expect(
      requestUrls.some((url) => url.endsWith("/api/v1/auth/refresh")),
    ).toBe(false);
    store.dispatch(testApi.util.resetApiState());
  });

  it("logs in through the admin endpoint using only cookie credentials", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:3006/api/v1");
    vi.resetModules();
    const { adminApi } = await import("./adminApi");
    const requests: Request[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const request = input instanceof Request ? input : new Request(input);
        requests.push(request);
        return new Response(
          JSON.stringify({
            success: true,
            admin: {
              adminId: "admin-1",
              email: "ops@example.test",
              permissions: ["users.read"],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );
    const store = configureStore({
      reducer: { [adminApi.reducerPath]: adminApi.reducer },
      middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware().concat(adminApi.middleware),
    });

    await store.dispatch(
      adminApi.endpoints.loginAdmin.initiate({
        email: "ops@example.test",
        password: "synthetic-admin-password",
      }),
    ).unwrap();

    expect(new URL(requests[0].url).pathname).toBe("/api/v1/admin/auth/login");
    expect(requests[0].credentials).toBe("include");
    expect(await requests[0].clone().json()).toEqual({
      email: "ops@example.test",
      password: "synthetic-admin-password",
    });
    store.dispatch(adminApi.util.resetApiState());
  });

  it("does not refresh an admin session after rejected login credentials", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:3006/api/v1");
    vi.resetModules();
    const { adminApi } = await import("./adminApi");
    const paths: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const request = input instanceof Request ? input : new Request(input);
        paths.push(new URL(request.url).pathname);
        return new Response(JSON.stringify({ statusCode: 401, message: "INVALID_ADMIN_CREDENTIALS" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }),
    );
    const store = configureStore({
      reducer: { [adminApi.reducerPath]: adminApi.reducer },
      middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware().concat(adminApi.middleware),
    });

    await expect(
      store.dispatch(adminApi.endpoints.loginAdmin.initiate({
        email: "ops@example.test",
        password: "synthetic-admin-password",
      })).unwrap(),
    ).rejects.toMatchObject({ status: 401 });
    expect(paths).toEqual(["/api/v1/admin/auth/login"]);
    store.dispatch(adminApi.util.resetApiState());
  });

  it("bootstraps CSRF and sends the returned token only as a mutation header", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:3006/api/v1");
    vi.resetModules();
    const { adminApi } = await import("./adminApi");
    const requests: Request[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const request = input instanceof Request ? input : new Request(input);
        requests.push(request);
        if (request.url.endsWith("/admin/csrf-token")) {
          return new Response(JSON.stringify({ success: true, csrfToken: "memory-only-csrf" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({ success: true, temporaryPin: "742816", expiresAt: "2030-01-01T00:00:00.000Z" }),
          { status: 201, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } },
        );
      }),
    );
    const store = configureStore({
      reducer: { [adminApi.reducerPath]: adminApi.reducer },
      middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware().concat(adminApi.middleware),
    });

    const result = await store.dispatch(
      adminApi.endpoints.assignAdminPin.initiate({
        userId: "64b000000000000000000001",
        reason: "  Initial setup  ",
      }),
    ).unwrap();

    expect(result.temporaryPin).toBe("742816");
    expect(requests.map((request) => new URL(request.url).pathname)).toEqual([
      "/api/v1/admin/csrf-token",
      "/api/v1/admin/users/64b000000000000000000001/pin/assign",
    ]);
    expect(requests.every((request) => request.credentials === "include")).toBe(true);
    expect(requests[1].headers.get("X-Yuvacrix-CSRF")).toBe("memory-only-csrf");
    expect(requests[1].url).not.toContain("memory-only-csrf");
    expect(await requests[1].clone().json()).toEqual({ reason: "Initial setup" });
    expect(requests[1].cache).toBe("no-store");
    store.dispatch(adminApi.util.resetApiState());
  });

  it("does not submit a PIN mutation when CSRF bootstrap fails", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:3006/api/v1");
    vi.resetModules();
    const { adminApi } = await import("./adminApi");
    const paths: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const request = input instanceof Request ? input : new Request(input);
        paths.push(new URL(request.url).pathname);
        return new Response(JSON.stringify({ statusCode: 503 }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      }),
    );
    const store = configureStore({
      reducer: { [adminApi.reducerPath]: adminApi.reducer },
      middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware().concat(adminApi.middleware),
    });

    await expect(
      store.dispatch(adminApi.endpoints.resetAdminPin.initiate({
        userId: "64b000000000000000000001",
        reason: "Compromised account",
      })).unwrap(),
    ).rejects.toMatchObject({ status: 503 });
    expect(paths).toEqual(["/api/v1/admin/csrf-token"]);
    store.dispatch(adminApi.util.resetApiState());
  });

  it("uses the dedicated reset endpoint after successful CSRF bootstrap", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:3006/api/v1");
    vi.resetModules();
    const { adminApi } = await import("./adminApi");
    const requests: Request[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const request = input instanceof Request ? input : new Request(input);
        requests.push(request);
        const body = request.url.endsWith("/admin/csrf-token")
          ? { success: true, csrfToken: "memory-only-csrf" }
          : { success: true, temporaryPin: "193604", expiresAt: "2030-01-01T00:00:00.000Z" };
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
        });
      }),
    );
    const store = configureStore({
      reducer: { [adminApi.reducerPath]: adminApi.reducer },
      middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware().concat(adminApi.middleware),
    });

    const response = await store.dispatch(
      adminApi.endpoints.resetAdminPin.initiate({
        userId: "64b000000000000000000001",
        reason: "Compromised account",
      }),
    ).unwrap();
    expect(response.temporaryPin).toBe("193604");
    expect(new URL(requests[1].url).pathname).toBe(
      "/api/v1/admin/users/64b000000000000000000001/pin/reset",
    );
    expect(requests[1].headers.get("X-Yuvacrix-CSRF")).toBe("memory-only-csrf");
    store.dispatch(adminApi.util.resetApiState());
  });

  it("reduces admin user lookup results to the fields the UI is allowed to render", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:3006/api/v1");
    vi.resetModules();
    const { adminApi } = await import("./adminApi");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            items: [
              {
                id: "user-1",
                fullName: "Synthetic Player",
                username: "synthetic",
                mobile: "9876500001",
                email: "private@example.test",
                passwordHash: "must-not-reach-ui",
              },
            ],
            pagination: { skip: 0, limit: 20, total: 1, hasMore: false },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
    const store = configureStore({
      reducer: { [adminApi.reducerPath]: adminApi.reducer },
      middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware().concat(adminApi.middleware),
    });

    const result = await store.dispatch(
      adminApi.endpoints.getAdminUsers.initiate({
        search: "Synthetic",
        skip: 0,
        limit: 20,
      }),
    ).unwrap();

    expect(result.items[0]).toEqual({
      id: "user-1",
      fullName: "Synthetic Player",
      username: "synthetic",
      mobile: "9876500001",
    });
    expect(JSON.stringify(result)).not.toContain("must-not-reach-ui");
    store.dispatch(adminApi.util.resetApiState());
  });
});
