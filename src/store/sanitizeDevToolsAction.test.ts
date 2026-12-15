import { describe, expect, it } from "vitest";

import { sanitizeDevToolsAction } from "./sanitizeDevToolsAction";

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
});
