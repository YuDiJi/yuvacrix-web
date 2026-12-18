import { describe, expect, it } from "vitest";

import {
  sanitizeDevToolsAction,
  sanitizeDevToolsState,
} from "./sanitizeDevToolsAction";

describe("sanitizeDevToolsAction", () => {
  it("redacts OTP and grant material from RTK Query mutation actions", () => {
    const action = {
      type: "api/executeMutation/pending",
      meta: {
        arg: {
          endpointName: "completePinRegistration",
          originalArgs: { mobile: "9876543210", privatePin: "804271" },
        },
      },
      payload: { registrationGrant: "response-secret" },
    };

    expect(sanitizeDevToolsAction(action)).toEqual({
      type: "api/executeMutation/pending",
      meta: {
        arg: {
          endpointName: "completePinRegistration",
          originalArgs: { mobile: "9876543210", privatePin: "[REDACTED]" },
        },
      },
      payload: { registrationGrant: "[REDACTED]" },
    });
    expect(action.meta.arg.originalArgs.privatePin).toBe("804271");
  });

  it("redacts sensitive fields from RTK Query mutation state snapshots", () => {
    const state = {
      auth: { user: { id: "user-1" } },
      api: {
        mutations: {
          req1: {
            originalArgs: { mobile: "9876543210", pin: "804271" },
            data: { activationGrant: "secret-grant" },
          },
        },
      },
    };

    expect(sanitizeDevToolsState(state)).toEqual({
      auth: { user: { id: "user-1" } },
      api: {
        mutations: {
          req1: {
            originalArgs: { mobile: "9876543210", pin: "[REDACTED]" },
            data: { activationGrant: "[REDACTED]" },
          },
        },
      },
    });
  });
});
