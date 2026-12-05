import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminPinManagementPage from "./page";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  dispatch: vi.fn(),
  searchUsers: vi.fn(),
  resetUsers: vi.fn(),
  assignPin: vi.fn(),
  resetAssign: vi.fn(),
  resetPin: vi.fn(),
  resetReset: vi.fn(),
  logoutAdmin: vi.fn(),
  resetApiState: vi.fn(() => ({ type: "adminApi/resetApiState" })),
  admin: {
    adminId: "admin-1",
    email: "ops@example.test",
    permissions: ["users.read", "pin.assign"],
  } as { adminId: string; email: string; permissions: string[] },
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: mocks.replace }) }));
vi.mock("@/store/hooks", () => ({ useAppDispatch: () => mocks.dispatch }));
vi.mock("@/store/api/adminApi", () => ({
  adminApi: { util: { resetApiState: mocks.resetApiState } },
  useGetAdminMeQuery: () => ({ data: { success: true, admin: mocks.admin }, isLoading: false }),
  useLazyGetAdminUsersQuery: () => [mocks.searchUsers, {
    currentData: {
      items: [{ id: "user-1", fullName: "Synthetic Player", mobile: "9876500001" }],
    },
    isFetching: false,
    reset: mocks.resetUsers,
  }],
  useAssignAdminPinMutation: () => [mocks.assignPin, { reset: mocks.resetAssign }],
  useResetAdminPinMutation: () => [mocks.resetPin, { reset: mocks.resetReset }],
  useLogoutAdminMutation: () => [mocks.logoutAdmin],
}));

describe("standalone admin PIN management route", () => {
  beforeEach(() => {
    mocks.replace.mockReset();
    mocks.dispatch.mockReset();
    mocks.searchUsers.mockReset();
    mocks.resetUsers.mockReset();
    mocks.assignPin.mockReset();
    mocks.resetAssign.mockReset();
    mocks.resetPin.mockReset();
    mocks.resetReset.mockReset();
    mocks.logoutAdmin.mockReset();
    mocks.resetApiState.mockClear();
    mocks.admin.permissions = ["users.read", "pin.assign"];
  });

  it("does not search unless effective users.read is present", () => {
    mocks.admin.permissions = ["pin.assign", "pin.reset"];
    render(<AdminPinManagementPage />);
    expect(screen.queryByLabelText(/search users/i)).toBeNull();
    expect(mocks.searchUsers).not.toHaveBeenCalled();
  });

  it("uses admin API hooks, reveals one response, and logs out by clearing only admin API state", async () => {
    const actor = userEvent.setup();
    mocks.assignPin.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        success: true,
        temporaryPin: "742816",
        expiresAt: "2030-01-01T00:00:00.000Z",
      }),
    });
    mocks.logoutAdmin.mockReturnValue({ unwrap: vi.fn().mockResolvedValue({ success: true }) });
    render(<AdminPinManagementPage />);

    await actor.type(screen.getByLabelText(/search users/i), "Synthetic");
    await actor.click(screen.getByRole("button", { name: /^search$/i }));
    expect(mocks.searchUsers).toHaveBeenCalledWith({ search: "Synthetic", skip: 0, limit: 20 });
    await actor.click(screen.getByRole("radio", { name: /synthetic player/i }));
    await actor.type(screen.getByLabelText(/reason for assignment/i), "Initial setup");
    await actor.click(screen.getByRole("button", { name: /assign temporary pin/i }));
    await waitFor(() => {
      expect(mocks.assignPin).toHaveBeenCalledWith({ userId: "user-1", reason: "Initial setup" });
      expect(mocks.resetAssign).toHaveBeenCalledOnce();
    });
    expect(screen.getByLabelText(/temporary pin/i).textContent).toBe("742816");

    await actor.click(screen.getByRole("button", { name: /log out/i }));
    await waitFor(() => {
      expect(mocks.logoutAdmin).toHaveBeenCalledOnce();
      expect(mocks.dispatch).toHaveBeenCalledWith({ type: "adminApi/resetApiState" });
      expect(mocks.replace).toHaveBeenCalledWith("/admin/login");
    });
    expect(screen.queryByText("742816")).toBeNull();
  });
});
