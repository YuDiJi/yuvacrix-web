import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AdminLoginForm } from "./AdminLoginForm";

describe("AdminLoginForm", () => {
  it("submits the admin credentials and reports successful navigation", async () => {
    const user = userEvent.setup();
    const onLogin = vi.fn().mockResolvedValue(undefined);
    const onAuthenticated = vi.fn();
    render(
      <AdminLoginForm
        onLogin={onLogin}
        onAuthenticated={onAuthenticated}
        isLoading={false}
      />,
    );

    await user.type(screen.getByLabelText(/admin email/i), "ops@example.test");
    await user.type(
      screen.getByLabelText(/password/i),
      "synthetic-admin-password",
    );
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(onLogin).toHaveBeenCalledWith({
      email: "ops@example.test",
      password: "synthetic-admin-password",
    });
    expect(onAuthenticated).toHaveBeenCalledOnce();
  });

  it("shows a generic error and never renders backend credential details", async () => {
    const user = userEvent.setup();
    const onLogin = vi.fn().mockRejectedValue({
      status: 401,
      data: { message: "INVALID_ADMIN_CREDENTIALS" },
    });
    render(
      <AdminLoginForm
        onLogin={onLogin}
        onAuthenticated={vi.fn()}
        isLoading={false}
      />,
    );

    await user.type(screen.getByLabelText(/admin email/i), "ops@example.test");
    await user.type(screen.getByLabelText(/password/i), "synthetic-password");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Unable to sign in with those details.",
    );
    expect(screen.queryByText(/INVALID_ADMIN_CREDENTIALS/i)).toBeNull();
  });
});
