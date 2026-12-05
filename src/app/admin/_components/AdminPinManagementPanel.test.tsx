import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AdminPinManagementPanel } from "./AdminPinManagementPanel";

const target = {
  id: "user-1",
  fullName: "Synthetic Player",
  mobile: "9876500001",
};

function renderPanel(
  permissions: string[],
  overrides: Partial<React.ComponentProps<typeof AdminPinManagementPanel>> = {},
) {
  const props = {
    admin: { adminId: "admin-1", email: "ops@example.test", permissions },
    users: [target],
    isSearching: false,
    onSearch: vi.fn(),
    onAssign: vi.fn().mockResolvedValue("742816"),
    onReset: vi.fn().mockResolvedValue("193604"),
    onLogout: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
  return { ...render(<AdminPinManagementPanel {...props} />), props };
}

describe("AdminPinManagementPanel permissions and secret handling", () => {
  it("does not expose user search or PIN actions without their effective permissions", () => {
    renderPanel([]);
    expect(screen.queryByLabelText(/search users/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /assign temporary pin/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /^reset pin$/i })).toBeNull();
  });

  it("requires users.read for search and independently gates assign and reset", async () => {
    const actor = userEvent.setup();
    const { props } = renderPanel(["users.read", "pin.assign"]);
    await actor.type(screen.getByLabelText(/search users/i), "Synthetic");
    await actor.click(screen.getByRole("button", { name: /^search$/i }));
    expect(props.onSearch).toHaveBeenCalledWith("Synthetic");
    expect(screen.getByText("Synthetic Player")).toBeTruthy();
    await actor.click(screen.getByRole("radio", { name: /synthetic player/i }));
    expect(screen.getByRole("button", { name: /assign temporary pin/i })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^reset pin$/i })).toBeNull();
  });

  it("validates assignment reason and reveals a successful PIN once", async () => {
    const actor = userEvent.setup();
    const { props } = renderPanel(["users.read", "pin.assign"]);
    await actor.click(screen.getByRole("radio", { name: /synthetic player/i }));
    await actor.click(screen.getByRole("button", { name: /assign temporary pin/i }));
    expect(props.onAssign).not.toHaveBeenCalled();

    await actor.type(screen.getByLabelText(/reason for assignment/i), "Initial setup");
    await actor.click(screen.getByRole("button", { name: /assign temporary pin/i }));
    await waitFor(() =>
      expect(props.onAssign).toHaveBeenCalledWith("user-1", "Initial setup"),
    );
    expect(screen.getByLabelText(/temporary pin/i).textContent).toBe("742816");
    expect(window.localStorage.length).toBe(0);
    expect(window.location.href).not.toContain("742816");
    await actor.click(screen.getByRole("button", { name: /dismiss temporary pin/i }));
    expect(screen.queryByText("742816")).toBeNull();
  });

  it("requires explicit reset confirmation and clears a prior reveal on logout", async () => {
    const actor = userEvent.setup();
    const { props } = renderPanel(["users.read", "pin.reset"]);
    expect(screen.queryByRole("button", { name: /assign temporary pin/i })).toBeNull();
    await actor.click(screen.getByRole("radio", { name: /synthetic player/i }));
    expect(screen.getByRole("button", { name: /^reset pin$/i })).toBeTruthy();
    await actor.type(screen.getByLabelText(/reason for reset/i), "Compromised");
    await actor.click(screen.getByRole("button", { name: /^reset pin$/i }));
    expect(props.onReset).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
    const cancelButton = screen.getByRole("button", { name: /cancel reset/i });
    const confirmButton = screen.getByRole("button", { name: /confirm reset/i });
    expect(document.activeElement).toBe(cancelButton);
    await actor.tab();
    expect(document.activeElement).toBe(confirmButton);
    await actor.tab();
    expect(document.activeElement).toBe(cancelButton);
    await actor.click(screen.getByRole("button", { name: /cancel reset/i }));
    expect(props.onReset).not.toHaveBeenCalled();

    await actor.click(screen.getByRole("button", { name: /^reset pin$/i }));
    await actor.click(screen.getByRole("button", { name: /confirm reset/i }));
    await waitFor(() => expect(props.onReset).toHaveBeenCalledWith("user-1", "Compromised"));
    expect(screen.getByLabelText(/temporary pin/i).textContent).toBe("193604");

    await actor.click(screen.getByRole("button", { name: /log out/i }));
    expect(props.onLogout).toHaveBeenCalledOnce();
    expect(screen.queryByText("193604")).toBeNull();
  });

  it("clears a revealed PIN when the panel unmounts", async () => {
    const actor = userEvent.setup();
    const { unmount } = renderPanel(["users.read", "pin.assign"]);
    await actor.click(screen.getByRole("radio", { name: /synthetic player/i }));
    await actor.type(screen.getByLabelText(/reason for assignment/i), "Initial setup");
    await actor.click(screen.getByRole("button", { name: /assign temporary pin/i }));
    await screen.findByLabelText(/temporary pin/i);
    unmount();
    expect(screen.queryByText("742816")).toBeNull();
  });

  it("shows generic service errors without rendering backend details", async () => {
    const actor = userEvent.setup();
    const onAssign = vi.fn().mockRejectedValue({
      status: 503,
      data: { message: "INTERNAL_DB_URI_AND_SECRET" },
    });
    renderPanel(["users.read", "pin.assign"], { onAssign });
    await actor.click(screen.getByRole("radio", { name: /synthetic player/i }));
    await actor.type(screen.getByLabelText(/reason for assignment/i), "Initial setup");
    await actor.click(screen.getByRole("button", { name: /assign temporary pin/i }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("temporarily unavailable");
    expect(screen.queryByText(/INTERNAL_DB_URI_AND_SECRET/i)).toBeNull();
  });

  it.each([
    [401, "Your admin session expired"],
    [403, "not authorized"],
    [404, "could not be found"],
    [409, "cannot be changed"],
    [429, "Too many attempts"],
  ])("maps HTTP %s to a safe user-facing error", async (status, expected) => {
    const actor = userEvent.setup();
    renderPanel(["users.read", "pin.assign"], {
      onAssign: vi.fn().mockRejectedValue({ status, data: { message: "INTERNAL_SECRET" } }),
    });
    await actor.click(screen.getByRole("radio", { name: /synthetic player/i }));
    await actor.type(screen.getByLabelText(/reason for assignment/i), "Initial setup");
    await actor.click(screen.getByRole("button", { name: /assign temporary pin/i }));
    expect((await screen.findByRole("alert")).textContent).toContain(expected);
    expect(screen.queryByText(/INTERNAL_SECRET/i)).toBeNull();
  });
});
