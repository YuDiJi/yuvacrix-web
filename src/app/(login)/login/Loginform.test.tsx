import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { setCredentials } from "@/store/auth/authSlice";
import { LoginForm } from "./Loginform";

const dispatch = vi.fn();
const push = vi.fn();
const sendOtp = vi.fn();
const verifyOtp = vi.fn();
const resetSend = vi.fn();
const resetVerify = vi.fn();

vi.mock("@/store/hooks", () => ({ useAppDispatch: () => dispatch }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/store/api/authApi", () => ({
  isLoginMethodDisabled: (error: unknown) =>
    (error as { data?: { code?: string } })?.data?.code === "LOGIN_METHOD_DISABLED",
  useLazyGetMeQuery: () => [vi.fn()],
  useSendOtpMutation: () => [sendOtp, { isLoading: false, error: null, reset: resetSend }],
  useVerifyOtpMutation: () => [verifyOtp, { isLoading: false, error: null, reset: resetVerify }],
}));

describe("existing OTP login regression", () => {
  beforeEach(() => {
    dispatch.mockReset();
    push.mockReset();
    sendOtp.mockReset();
    verifyOtp.mockReset();
    resetSend.mockReset();
    resetVerify.mockReset();
  });

  it("keeps send, verify, credentials and completed-profile routing intact", async () => {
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
    const response = { success: true, user };
    sendOtp.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ cooldownSeconds: 30, validForSeconds: 300 }),
    });
    verifyOtp.mockReturnValue({ unwrap: vi.fn().mockResolvedValue(response) });
    const actor = userEvent.setup();
    render(<LoginForm />);

    await actor.type(screen.getByLabelText(/mobile number/i), "9876543210");
    await actor.click(screen.getByRole("button", { name: /get otp/i }));
    expect(sendOtp).toHaveBeenCalledWith("9876543210");

    await actor.click(screen.getByLabelText("OTP digit 1"));
    await actor.paste("123456");
    await waitFor(() => {
      expect(verifyOtp).toHaveBeenCalledWith({ mobile: "9876543210", otp: "123456" });
      expect(dispatch).toHaveBeenCalledWith(setCredentials(response));
      expect(push).toHaveBeenCalledWith("/mode");
    });
  });

  it("requests a policy refetch when OTP mode is disabled", async () => {
    const onLoginMethodDisabled = vi.fn();
    sendOtp.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({
        status: 403,
        data: { code: "LOGIN_METHOD_DISABLED", message: "Login method is disabled" },
      }),
    });
    const actor = userEvent.setup();
    render(<LoginForm onLoginMethodDisabled={onLoginMethodDisabled} />);

    await actor.type(screen.getByLabelText(/mobile number/i), "9876543210");
    await actor.click(screen.getByRole("button", { name: /get otp/i }));

    await waitFor(() => expect(onLoginMethodDisabled).toHaveBeenCalledTimes(1));
  });
});
