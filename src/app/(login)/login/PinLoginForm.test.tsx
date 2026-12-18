import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { setCredentials } from "@/store/auth/authSlice";
import { PinLoginForm } from "./PinLoginForm";

const dispatch = vi.fn();
const push = vi.fn();
const loginPin = vi.fn();
const reset = vi.fn();
const loginPinState = { isLoading: false, error: null, reset };

vi.mock("@/store/hooks", () => ({ useAppDispatch: () => dispatch }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/store/api/authApi", () => ({
  useLoginPinMutation: () => [loginPin, loginPinState],
  completePinRegistrationEphemerally: vi.fn(),
  isLoginMethodDisabled: (error: unknown) =>
    (error as { data?: { code?: string } })?.data?.code === "LOGIN_METHOD_DISABLED",
}));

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

async function completeForm(pin = "004271") {
  const actor = userEvent.setup();
  await actor.type(screen.getByLabelText(/mobile number/i), "9876543210");
  await actor.click(screen.getByLabelText("PIN digit 1"));
  await actor.paste(pin);
  return actor;
}

describe("PinLoginForm", () => {
  beforeEach(() => {
    dispatch.mockReset();
    push.mockReset();
    loginPin.mockReset();
    reset.mockReset();
    loginPinState.isLoading = false;
  });

  it("validates the canonical Indian mobile and six-digit PIN", async () => {
    const actor = userEvent.setup();
    render(<PinLoginForm onLoginMethodDisabled={vi.fn()} />);

    await actor.type(screen.getByLabelText(/mobile number/i), "12345");
    expect(
      (screen.getByRole("button", { name: /sign in with pin/i }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(screen.getByRole("alert").textContent).toMatch(/10-digit mobile/i);
  });

  it("disables submission and announces progress while login is pending", async () => {
    loginPinState.isLoading = true;
    render(<PinLoginForm onLoginMethodDisabled={vi.fn()} />);
    await completeForm();

    expect(
      (screen.getByRole("button", { name: /signing in/i }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it("sets credentials and preserves completed-profile routing on success", async () => {
    const response = { success: true, user };
    loginPin.mockReturnValue({ unwrap: vi.fn().mockResolvedValue(response) });
    render(<PinLoginForm onLoginMethodDisabled={vi.fn()} />);
    const actor = await completeForm();

    await actor.click(screen.getByRole("button", { name: /sign in with pin/i }));

    await waitFor(() => {
      expect(loginPin).toHaveBeenCalledWith({ mobile: "9876543210", pin: "004271" });
      expect(dispatch).toHaveBeenCalledWith(setCredentials(response));
      expect(push).toHaveBeenCalledWith("/mode");
    });
  });

  it("routes incomplete profiles to onboarding", async () => {
    const response = { success: true, user: { ...user, isProfileCompleted: false } };
    loginPin.mockReturnValue({ unwrap: vi.fn().mockResolvedValue(response) });
    render(<PinLoginForm onLoginMethodDisabled={vi.fn()} />);
    const actor = await completeForm();
    await actor.click(screen.getByRole("button", { name: /sign in with pin/i }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/on-boarding"));
  });

  it("shows only the generic authentication error after a rejected PIN", async () => {
    loginPin.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({
        status: 401,
        data: { code: "INVALID_CREDENTIALS", message: "Unable to authenticate" },
      }),
    });
    render(<PinLoginForm onLoginMethodDisabled={vi.fn()} />);
    const actor = await completeForm();
    await actor.click(screen.getByRole("button", { name: /sign in with pin/i }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Unable to authenticate",
    );
    expect(push).not.toHaveBeenCalled();
    expect((screen.getByLabelText("PIN digit 1") as HTMLInputElement).value).toBe("");
  });

  it("requests an authoritative policy refetch when PIN mode is disabled", async () => {
    const onLoginMethodDisabled = vi.fn();
    loginPin.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({
        status: 403,
        data: { code: "LOGIN_METHOD_DISABLED", message: "Login method is disabled" },
      }),
    });
    render(<PinLoginForm onLoginMethodDisabled={onLoginMethodDisabled} />);
    const actor = await completeForm();
    await actor.click(screen.getByRole("button", { name: /sign in with pin/i }));

    await waitFor(() => expect(onLoginMethodDisabled).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Login method is disabled")).toBeNull();
  });

  it("omits temporary-PIN activation, opens mobile registration, and shows admin forgot-PIN guidance", async () => {
    render(<PinLoginForm onLoginMethodDisabled={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /activate with temporary pin/i })).toBeNull();
    expect(screen.getByText(/forgot your pin\? contact your administrator/i)).toBeTruthy();
    const actor = userEvent.setup();

    await actor.click(
      screen.getByRole("button", { name: /create account with mobile/i }),
    );
    expect(screen.getByRole("heading", { name: /create your account/i })).toBeTruthy();

    await actor.click(screen.getByRole("button", { name: /back to sign in/i }));
    expect(screen.getByRole("button", { name: /sign in with pin/i })).toBeTruthy();
  });
});
