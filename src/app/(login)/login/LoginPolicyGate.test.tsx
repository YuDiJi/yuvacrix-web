import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LoginPolicyGate } from "./LoginPolicyGate";

const { useGetLoginPolicyQuery } = vi.hoisted(() => ({
  useGetLoginPolicyQuery: vi.fn(),
}));

vi.mock("@/store/api/authApi", () => ({ useGetLoginPolicyQuery }));
vi.mock("./Loginform", () => ({
  LoginForm: () => <div data-testid="otp-login">OTP login</div>,
}));
vi.mock("./PinLoginForm", () => ({
  PinLoginForm: () => <div data-testid="pin-login">PIN login</div>,
}));

function queryState(overrides: Record<string, unknown> = {}) {
  return {
    data: undefined,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
    ...overrides,
  };
}

describe("LoginPolicyGate", () => {
  beforeEach(() => {
    useGetLoginPolicyQuery.mockReset();
  });

  it("shows a loading state while policy is being fetched", () => {
    useGetLoginPolicyQuery.mockReturnValue(queryState({ isLoading: true }));
    render(<LoginPolicyGate />);
    expect(screen.getByRole("status").textContent).toMatch(/checking login method/i);
  });

  it.each([
    ["OTP", "otp-login"],
    ["PIN", "pin-login"],
  ])("renders only the %s form selected by the server", (loginMethod, testId) => {
    useGetLoginPolicyQuery.mockReturnValue(
      queryState({ data: { success: true, loginMethod } }),
    );
    render(<LoginPolicyGate />);
    expect(screen.getByTestId(testId)).toBeTruthy();
    expect(screen.queryAllByTestId(/-login$/)).toHaveLength(1);
  });

  it("fails closed and lets the user retry when policy is unavailable", async () => {
    const refetch = vi.fn();
    useGetLoginPolicyQuery.mockReturnValue(queryState({ isError: true, refetch }));
    render(<LoginPolicyGate />);

    expect(screen.getByRole("alert").textContent).toMatch(/login is unavailable/i);
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("does not render stale policy while a policy refetch is active", () => {
    useGetLoginPolicyQuery.mockReturnValue(
      queryState({
        data: { success: true, loginMethod: "OTP" },
        isFetching: true,
      }),
    );
    render(<LoginPolicyGate />);

    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.queryByTestId("otp-login")).toBeNull();
  });
});
