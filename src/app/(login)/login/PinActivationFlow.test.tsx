import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { setCredentials } from "@/store/auth/authSlice";
import { PinActivationFlow } from "./PinActivationFlow";

const mocks = vi.hoisted(() => ({
  dispatch: vi.fn(),
  push: vi.fn(),
  verifyTemporaryPin: vi.fn(),
  resetVerification: vi.fn(),
  activatePin: vi.fn(),
  resetActivation: vi.fn(),
}));

vi.mock("@/store/hooks", () => ({ useAppDispatch: () => mocks.dispatch }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/store/api/authApi", () => ({
  useVerifyTemporaryPinMutation: () => [
    mocks.verifyTemporaryPin,
    { isLoading: false, reset: mocks.resetVerification },
  ],
  useActivatePinMutation: () => [
    mocks.activatePin,
    { isLoading: false, reset: mocks.resetActivation },
  ],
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

async function completeTemporaryPin() {
  const actor = userEvent.setup();
  await actor.type(screen.getByLabelText(/mobile number/i), "9876543210");
  await actor.click(screen.getByLabelText("PIN digit 1"));
  await actor.paste("004271");
  await actor.click(screen.getByRole("button", { name: /verify temporary pin/i }));
  return actor;
}

describe("PinActivationFlow", () => {
  beforeEach(() => {
    mocks.dispatch.mockReset();
    mocks.push.mockReset();
    mocks.verifyTemporaryPin.mockReset();
    mocks.resetVerification.mockReset();
    mocks.activatePin.mockReset();
    mocks.resetActivation.mockReset();
  });

  it("validates mobile and masked six-digit temporary PIN input", async () => {
    render(<PinActivationFlow onCancel={vi.fn()} onLoginMethodDisabled={vi.fn()} />);
    const actor = userEvent.setup();
    await actor.type(screen.getByLabelText(/mobile number/i), "12345");

    expect(screen.getByRole("alert").textContent).toMatch(/10-digit mobile/i);
    expect(
      (screen.getByRole("button", { name: /verify temporary pin/i }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect((screen.getByLabelText("PIN digit 1") as HTMLInputElement).type).toBe(
      "password",
    );
  });

  it("verifies the temporary PIN, keeps the grant in flow state, then creates an authenticated session", async () => {
    const grant = "a".repeat(43);
    mocks.verifyTemporaryPin.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        success: true,
        activationGrant: grant,
        expiresInSeconds: 300,
      }),
    });
    mocks.activatePin.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ success: true, user }),
    });
    render(<PinActivationFlow onCancel={vi.fn()} onLoginMethodDisabled={vi.fn()} />);

    const actor = await completeTemporaryPin();
    await waitFor(() => {
      expect(mocks.verifyTemporaryPin).toHaveBeenCalledWith({
        mobile: "9876543210",
        temporaryPin: "004271",
      });
      expect(screen.getByRole("heading", { name: /create your private pin/i })).toBeTruthy();
    });
    expect(mocks.resetVerification).toHaveBeenCalled();
    expect(screen.queryByText(grant)).toBeNull();
    expect(localStorage.getItem("activationGrant")).toBeNull();
    expect(sessionStorage.getItem("activationGrant")).toBeNull();

    await actor.click(screen.getByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /activate pin/i }));

    await waitFor(() => {
      expect(mocks.activatePin).toHaveBeenCalledWith({
        grant,
        privatePin: "804271",
      });
      expect(mocks.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          type: setCredentials.type,
          payload: expect.objectContaining({ user }),
        }),
      );
      expect(mocks.push).toHaveBeenCalledWith("/mode");
    });
    expect(mocks.resetActivation).toHaveBeenCalled();
  });

  it("rejects PIN_POLICY_V1 values before submitting", async () => {
    mocks.verifyTemporaryPin.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        success: true,
        activationGrant: "a".repeat(43),
        expiresInSeconds: 300,
      }),
    });
    render(<PinActivationFlow onCancel={vi.fn()} onLoginMethodDisabled={vi.fn()} />);
    const actor = await completeTemporaryPin();

    await screen.findByRole("heading", { name: /create your private pin/i });
    await actor.click(screen.getByLabelText("PIN digit 1"));
    await actor.paste("765432");

    expect(
      (screen.getByRole("button", { name: /activate pin/i }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(mocks.activatePin).not.toHaveBeenCalled();
  });

  it("shows a generic temporary-PIN error and clears the submitted PIN", async () => {
    mocks.verifyTemporaryPin.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({
        status: 401,
        data: { code: "INVALID_CREDENTIALS", message: "Unable to authenticate" },
      }),
    });
    render(<PinActivationFlow onCancel={vi.fn()} onLoginMethodDisabled={vi.fn()} />);
    const actor = await completeTemporaryPin();

    expect((await screen.findByRole("alert")).textContent).toMatch(
      /unable to verify temporary pin/i,
    );
    expect((screen.getByLabelText("PIN digit 1") as HTMLInputElement).value).toBe("");
    expect(screen.queryByText(/invalid_credentials/i)).toBeNull();
  });

  it("shows a generic throttle message after temporary-PIN rate limiting", async () => {
    mocks.verifyTemporaryPin.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({ status: 429 }),
    });
    render(<PinActivationFlow onCancel={vi.fn()} onLoginMethodDisabled={vi.fn()} />);
    const actor = await completeTemporaryPin();

    expect((await screen.findByRole("alert")).textContent).toMatch(
      /too many attempts/i,
    );
    expect(screen.queryByText(/retry-after/i)).toBeNull();
    expect(mocks.activatePin).not.toHaveBeenCalled();
  });

  it("clears an expired activation grant and restarts with a new temporary PIN", async () => {
    mocks.verifyTemporaryPin.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        success: true,
        activationGrant: "a".repeat(43),
        expiresInSeconds: 300,
      }),
    });
    mocks.activatePin.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({
        status: 401,
        data: { code: "INVALID_CREDENTIALS", message: "Unable to authenticate" },
      }),
    });
    render(<PinActivationFlow onCancel={vi.fn()} onLoginMethodDisabled={vi.fn()} />);
    const actor = await completeTemporaryPin();
    await screen.findByRole("heading", { name: /create your private pin/i });
    await actor.click(screen.getByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /activate pin/i }));

    expect((await screen.findByRole("alert")).textContent).toMatch(
      /ask your administrator for a new temporary pin/i,
    );
    expect(screen.getByRole("button", { name: /verify temporary pin/i })).toBeTruthy();
    expect(mocks.resetActivation).toHaveBeenCalled();
  });

  it("routes new users to onboarding after successful activation", async () => {
    mocks.verifyTemporaryPin.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        success: true,
        activationGrant: "a".repeat(43),
        expiresInSeconds: 300,
      }),
    });
    mocks.activatePin.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        success: true,
        user: { ...user, isProfileCompleted: false },
      }),
    });
    render(<PinActivationFlow onCancel={vi.fn()} onLoginMethodDisabled={vi.fn()} />);
    const actor = await completeTemporaryPin();
    await screen.findByRole("heading", { name: /create your private pin/i });
    await actor.click(screen.getByLabelText("PIN digit 1"));
    await actor.paste("804271");
    await actor.click(screen.getByRole("button", { name: /activate pin/i }));

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/on-boarding"));
  });

  it("clears mutation results when the activation flow unmounts", () => {
    const { unmount } = render(
      <PinActivationFlow onCancel={vi.fn()} onLoginMethodDisabled={vi.fn()} />,
    );
    unmount();

    expect(mocks.resetVerification).toHaveBeenCalled();
    expect(mocks.resetActivation).toHaveBeenCalled();
  });
});
