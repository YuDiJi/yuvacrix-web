import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { setCredentials } from "@/store/auth/authSlice";
import { PinRegistrationFlow } from "./PinRegistrationFlow";

const mocks = vi.hoisted(() => ({
  dispatch: vi.fn(),
  push: vi.fn(),
  completePinRegistrationEphemerally: vi.fn(),
  isLoginMethodDisabled: vi.fn(),
}));

vi.mock("@/store/hooks", () => ({ useAppDispatch: () => mocks.dispatch }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/store/api/authApi", () => ({
  completePinRegistrationEphemerally: mocks.completePinRegistrationEphemerally,
  isLoginMethodDisabled: mocks.isLoginMethodDisabled,
}));

const user = {
  id: "registered-user",
  mobile: "9876543210",
  username: "new-user",
  roles: ["USER"],
  status: "ACTIVE",
  isMobileVerified: false,
  isProfileCompleted: false,
  createdAt: "2026-12-15T00:00:00.000Z",
  updatedAt: "2026-12-15T00:00:00.000Z",
};

describe("PIN registration flow (direct mobile + PIN + confirm PIN)", () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset());
    mocks.isLoginMethodDisabled.mockImplementation(
      (error: unknown) =>
        (error as { data?: { code?: string } })?.data?.code === "LOGIN_METHOD_DISABLED",
    );
  });

  it("collects mobile and private PIN, confirms the PIN, and signs the new user in without OTP", async () => {
    mocks.completePinRegistrationEphemerally.mockResolvedValue({ success: true, user });
    const actor = userEvent.setup();
    render(<PinRegistrationFlow onCancel={vi.fn()} onLoginMethodDisabled={vi.fn()} />);

    expect(screen.queryByLabelText(/OTP digit 1/i)).toBeNull();
    await actor.type(screen.getByLabelText(/mobile number/i), "9876543210");
    await actor.click(screen.getByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /continue/i }));

    await waitFor(() => expect(screen.getByRole("heading", { name: /confirm your pin/i })).toBeTruthy());
    expect((await screen.findByLabelText("PIN digit 1") as HTMLInputElement).type).toBe("password");

    await actor.click(screen.getByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(mocks.completePinRegistrationEphemerally).toHaveBeenCalledWith(
        mocks.dispatch,
        { mobile: "9876543210", privatePin: "804271" },
      );
      expect(mocks.dispatch).toHaveBeenCalledWith(expect.objectContaining({
        type: setCredentials.type,
        payload: expect.objectContaining({ user }),
      }));
      expect(mocks.push).toHaveBeenCalledWith("/on-boarding");
    });
  });

  it("rejects mismatched confirmation PIN without calling the registration API", async () => {
    const actor = userEvent.setup();
    render(<PinRegistrationFlow onCancel={vi.fn()} onLoginMethodDisabled={vi.fn()} />);

    await actor.type(screen.getByLabelText(/mobile number/i), "9876543210");
    await actor.click(screen.getByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /continue/i }));

    await actor.click(await screen.findByLabelText("PIN digit 1"));
    await actor.paste("804272");

    expect(screen.getByRole("alert").textContent).toMatch(/pins do not match/i);
    expect((screen.getByRole("button", { name: /create account/i }) as HTMLButtonElement).disabled).toBe(true);
    expect(mocks.completePinRegistrationEphemerally).not.toHaveBeenCalled();
  });

  it("normalizes pasted +91 mobile numbers and enforces PIN_POLICY_V1", async () => {
    const actor = userEvent.setup();
    render(<PinRegistrationFlow onCancel={vi.fn()} onLoginMethodDisabled={vi.fn()} />);

    const input = screen.getByLabelText(/mobile number/i) as HTMLInputElement;
    await actor.click(input);
    await actor.paste("+919876543210");
    expect(input.value).toBe("9876543210");

    await actor.click(screen.getByLabelText("PIN digit 1"));
    await actor.paste("543210");
    expect(screen.getByRole("alert").textContent).toMatch(/security requirements/i);
    expect((screen.getByRole("button", { name: /continue/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("clears PIN state on failure, surfaces generic/throttle/503 errors, supports Back from confirm, handles LOGIN_METHOD_DISABLED, and routes completed profiles to /mode", async () => {
    const onLoginMethodDisabled = vi.fn();
    mocks.completePinRegistrationEphemerally
      .mockRejectedValueOnce({ status: 401 })
      .mockRejectedValueOnce({ status: 429 })
      .mockRejectedValueOnce({ status: 503 })
      .mockRejectedValueOnce({ status: 403, data: { code: "LOGIN_METHOD_DISABLED" } })
      .mockResolvedValueOnce({ success: true, user: { ...user, isProfileCompleted: true } });

    const actor = userEvent.setup();
    render(<PinRegistrationFlow onCancel={vi.fn()} onLoginMethodDisabled={onLoginMethodDisabled} />);

    await actor.type(screen.getByLabelText(/mobile number/i), "9876543210");
    await actor.click(screen.getByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /continue/i }));
    await actor.click(await screen.findByRole("button", { name: /^back$/i }));
    expect(screen.getByRole("heading", { name: /create your account/i })).toBeTruthy();

    await actor.click(screen.getByRole("button", { name: /continue/i }));
    await actor.click(await screen.findByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => expect(screen.getByRole("heading", { name: /create your account/i })).toBeTruthy());
    expect(screen.getByRole("alert").textContent).toMatch(/unable to complete registration/i);
    expect((screen.getByLabelText("PIN digit 1") as HTMLInputElement).value).toBe("");

    await actor.click(screen.getByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /continue/i }));
    await actor.click(await screen.findByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /create account/i }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/too many attempts/i);

    await actor.click(screen.getByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /continue/i }));
    await actor.click(await screen.findByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /create account/i }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/temporarily unavailable/i);

    await actor.click(screen.getByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /continue/i }));
    await actor.click(await screen.findByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /create account/i }));
    await waitFor(() => expect(onLoginMethodDisabled).toHaveBeenCalledTimes(1));

    await actor.click(screen.getByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /continue/i }));
    await actor.click(await screen.findByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /create account/i }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/mode"));
  });
});
