import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminLoginPage from "./page";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  dispatch: vi.fn(),
  loginAdmin: vi.fn(),
  reset: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: mocks.replace }) }));
vi.mock("@/store/hooks", () => ({ useAppDispatch: () => mocks.dispatch }));
vi.mock("@/store/api/adminApi", () => ({
  useLoginAdminMutation: () => [mocks.loginAdmin, { isLoading: false, reset: mocks.reset }],
}));

describe("standalone admin login route", () => {
  beforeEach(() => {
    mocks.replace.mockReset();
    mocks.dispatch.mockReset();
    mocks.reset.mockReset();
    mocks.loginAdmin.mockReset();
  });

  it("uses the admin login mutation and routes without changing consumer credentials", async () => {
    const user = userEvent.setup();
    mocks.loginAdmin.mockReturnValue({ unwrap: vi.fn().mockResolvedValue({ success: true }) });
    render(<AdminLoginPage />);

    await user.type(screen.getByLabelText(/admin email/i), "ops@example.test");
    await user.type(screen.getByLabelText(/password/i), "synthetic-admin-password");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(mocks.loginAdmin).toHaveBeenCalledWith({
        email: "ops@example.test",
        password: "synthetic-admin-password",
      });
      expect(mocks.replace).toHaveBeenCalledWith("/admin/pin-management");
      expect(mocks.reset).toHaveBeenCalledOnce();
      expect(mocks.dispatch).not.toHaveBeenCalled();
    });
    expect((screen.getByLabelText(/password/i) as HTMLInputElement).value).toBe("");
  });

  it("keeps login failures generic and does not route into consumer auth", async () => {
    const user = userEvent.setup();
    mocks.loginAdmin.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({ status: 401, data: { message: "INVALID_ADMIN_CREDENTIALS" } }),
    });
    render(<AdminLoginPage />);
    await user.type(screen.getByLabelText(/admin email/i), "ops@example.test");
    await user.type(screen.getByLabelText(/password/i), "synthetic-admin-password");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Unable to sign in with those details.",
    );
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(screen.queryByText(/INVALID_ADMIN_CREDENTIALS/i)).toBeNull();
  });
});
