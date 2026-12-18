import { describe, expect, it } from "vitest";

import { isValidPrivatePin } from "./privatePinPolicy";

describe("PIN_POLICY_V1 client validation", () => {
  it("accepts a six-digit PIN that is not derived from the mobile", () => {
    expect(isValidPrivatePin("804271", "9876543210")).toBe(true);
  });

  it.each([
    ["short PIN", "12345", "9876543210"],
    ["non-ASCII digits", "１２３４５６", "9876543210"],
    ["repeated digits", "777777", "9876543210"],
    ["ascending sequence", "234567", "9876543210"],
    ["descending sequence", "876543", "9876543210"],
    ["alternating pair", "121212", "9876543210"],
    ["repeating triple", "123123", "9876543210"],
    ["explicitly disallowed pattern", "159753", "9876543210"],
    ["mobile suffix", "765432", "9876543210"],
    ["invalid mobile", "804271", "123"],
  ])("rejects %s", (_label, pin, mobile) => {
    expect(isValidPrivatePin(pin, mobile)).toBe(false);
  });
});
