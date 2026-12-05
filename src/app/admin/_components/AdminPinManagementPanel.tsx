"use client";

import type { AdminPrincipal, AdminUser } from "@/types/admin";
import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/common/Button";

export interface AdminPinManagementPanelProps {
  admin: AdminPrincipal;
  users: AdminUser[];
  isSearching: boolean;
  searchError?: unknown;
  onSearch: (search: string) => void;
  onAssign: (userId: string, reason: string) => Promise<string>;
  onReset: (userId: string, reason: string) => Promise<string>;
  onLogout: () => Promise<void>;
}

function safeErrorMessage(error: unknown): string {
  const status = (error as { status?: unknown } | null)?.status;
  if (status === 401) return "Your admin session expired. Sign in again.";
  if (status === 403) return "You are not authorized to perform this action.";
  if (status === 404) return "The selected user could not be found.";
  if (status === 409) return "This user cannot be changed right now.";
  if (status === 429) return "Too many attempts. Try again later.";
  return "The service is temporarily unavailable. Try again later.";
}

export function AdminPinManagementPanel({
  admin,
  users,
  isSearching,
  searchError,
  onSearch,
  onAssign,
  onReset,
  onLogout,
}: AdminPinManagementPanelProps) {
  const permissions = new Set(admin.permissions);
  const canSearch = permissions.has("users.read");
  const canAssign = permissions.has("pin.assign");
  const canReset = permissions.has("pin.reset");
  const [searchText, setSearchText] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [assignReason, setAssignReason] = useState("");
  const [resetReason, setResetReason] = useState("");
  const [showResetConfirmation, setShowResetConfirmation] = useState(false);
  const [temporaryPin, setTemporaryPin] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const cancelResetRef = useRef<HTMLButtonElement>(null);
  const confirmResetRef = useRef<HTMLButtonElement>(null);

  const selectedUser = users.find((user) => user.id === selectedUserId);

  useEffect(() => {
    if (showResetConfirmation) cancelResetRef.current?.focus();
  }, [showResetConfirmation]);

  function handleConfirmationKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      setShowResetConfirmation(false);
      return;
    }
    if (event.key !== "Tab") return;
    if (event.shiftKey && document.activeElement === cancelResetRef.current) {
      event.preventDefault();
      confirmResetRef.current?.focus();
    } else if (!event.shiftKey && document.activeElement === confirmResetRef.current) {
      event.preventDefault();
      cancelResetRef.current?.focus();
    }
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = searchText.trim();
    setTemporaryPin(null);
    setSelectedUserId(null);
    setError(null);
    if (canSearch && normalized.length >= 2) onSearch(normalized);
  }

  function validReason(reason: string, kind: "assignment" | "reset") {
    const normalized = reason.trim();
    if (normalized.length < 3 || normalized.length > 500) {
      setError(`Enter a ${kind} reason between 3 and 500 characters.`);
      return null;
    }
    setError(null);
    return normalized;
  }

  async function handleAssign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canAssign || !selectedUser) return;
    const reason = validReason(assignReason, "assignment");
    if (!reason) return;
    setTemporaryPin(null);
    setIsMutating(true);
    try {
      setTemporaryPin(await onAssign(selectedUser.id, reason));
      setAssignReason("");
    } catch (mutationError) {
      setError(safeErrorMessage(mutationError));
    } finally {
      setIsMutating(false);
    }
  }

  function requestReset() {
    if (!canReset || !selectedUser) return;
    if (!validReason(resetReason, "reset")) return;
    setTemporaryPin(null);
    setShowResetConfirmation(true);
  }

  async function confirmReset() {
    if (!canReset || !selectedUser) return;
    const reason = validReason(resetReason, "reset");
    if (!reason) return;
    setShowResetConfirmation(false);
    setIsMutating(true);
    try {
      setTemporaryPin(await onReset(selectedUser.id, reason));
      setResetReason("");
    } catch (mutationError) {
      setError(safeErrorMessage(mutationError));
    } finally {
      setIsMutating(false);
    }
  }

  function dismissTemporaryPin() {
    setTemporaryPin(null);
  }

  async function logout() {
    setTemporaryPin(null);
    setShowResetConfirmation(false);
    setAssignReason("");
    setResetReason("");
    setSelectedUserId(null);
    try {
      await onLogout();
    } catch {
      setError("Unable to safely end the admin session. Try again.");
    }
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
            YuvaCrix administration
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-950 sm:text-3xl">
            PIN management
          </h1>
          <p className="mt-2 break-all text-sm text-slate-600">
            Signed in as {admin.email}
          </p>
        </div>
        <Button disabled={isMutating} onClick={() => void logout()} type="button" variant="outline">
          Log out
        </Button>
      </header>

      {!canSearch ? (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" role="status">
          Your account does not have permission to search for users.
        </p>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-slate-950">Find a user</h2>
          <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={handleSearch}>
            <div className="flex-1">
              <label className="sr-only" htmlFor="admin-user-search">Search users</label>
              <input
                autoComplete="off"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                id="admin-user-search"
                onChange={(event) => {
                  setSearchText(event.target.value);
                  setSelectedUserId(null);
                  setTemporaryPin(null);
                }}
                placeholder="Name, username, or mobile"
                value={searchText}
              />
            </div>
            <Button disabled={isSearching || searchText.trim().length < 2} loading={isSearching} type="submit">
              Search
            </Button>
          </form>

          {searchError != null && (
            <p className="mt-3 text-sm text-red-800" role="alert">
              {safeErrorMessage(searchError)}
            </p>
          )}

          {users.length > 0 && (
            <fieldset className="mt-5 space-y-2">
              <legend className="mb-2 text-sm font-medium text-slate-700">Select a user</legend>
              {users.map((user) => (
                <label
                  className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 hover:border-blue-400 focus-within:ring-2 focus-within:ring-blue-200"
                  key={user.id}
                >
                  <input
                    checked={selectedUserId === user.id}
                    className="mt-1 h-4 w-4 accent-blue-700"
                    disabled={isMutating}
                    name="admin-pin-user"
                    onChange={() => {
                      setSelectedUserId(user.id);
                      setTemporaryPin(null);
                      setError(null);
                    }}
                    type="radio"
                    value={user.id}
                  />
                  <span className="min-w-0">
                    <span className="block break-words font-medium text-slate-950">
                      {user.fullName || user.username || "Unnamed user"}
                    </span>
                    {user.mobile && <span className="block text-sm text-slate-600">{user.mobile}</span>}
                  </span>
                </label>
              ))}
            </fieldset>
          )}

          {selectedUser && (canAssign || canReset) && (
            <div className="mt-6 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
              {canAssign && (
                <form className="space-y-3" onSubmit={handleAssign}>
                  <h3 className="font-semibold text-slate-950">Assign temporary PIN</h3>
                  <div>
                    <label className="mb-1 block text-sm font-medium" htmlFor="assign-reason">Reason for assignment</label>
                    <textarea
                      className="min-h-24 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                      id="assign-reason"
                      maxLength={500}
                      minLength={3}
                      onChange={(event) => setAssignReason(event.target.value)}
                      required
                      value={assignReason}
                    />
                  </div>
                  <Button disabled={isMutating || !selectedUser} loading={isMutating} type="submit">
                    Assign temporary PIN
                  </Button>
                </form>
              )}
              {canReset && (
                <section className="space-y-3">
                  <h3 className="font-semibold text-slate-950">Reset PIN</h3>
                  <div>
                    <label className="mb-1 block text-sm font-medium" htmlFor="reset-reason">Reason for reset</label>
                    <textarea
                      className="min-h-24 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                      id="reset-reason"
                      maxLength={500}
                      minLength={3}
                      onChange={(event) => setResetReason(event.target.value)}
                      required
                      value={resetReason}
                    />
                  </div>
                  <Button disabled={isMutating} onClick={requestReset} type="button" variant="danger">
                    Reset PIN
                  </Button>
                </section>
              )}
            </div>
          )}
        </section>
      )}

      {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}

      {temporaryPin && (
        <section aria-live="polite" className="mt-5 rounded-2xl border border-emerald-300 bg-emerald-50 p-5" role="status">
          <h2 className="font-semibold text-emerald-950">Temporary PIN — show once</h2>
          <output aria-label="Temporary PIN" className="mt-2 block select-all font-mono text-3xl tracking-[0.3em] text-emerald-950">
            {temporaryPin}
          </output>
          <p className="mt-2 text-sm text-emerald-900">Share this securely with the user. It will not be shown again.</p>
          <Button className="mt-4" onClick={dismissTemporaryPin} type="button" variant="outline">
            Dismiss temporary PIN
          </Button>
        </section>
      )}

      {showResetConfirmation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <section aria-labelledby="reset-confirmation-title" aria-modal="true" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl sm:p-6" onKeyDown={handleConfirmationKeyDown} role="dialog" tabIndex={-1}>
            <h2 className="text-lg font-bold text-slate-950" id="reset-confirmation-title">Confirm PIN reset</h2>
            <p className="mt-2 text-sm text-slate-700">This replaces the current temporary PIN and revokes the user’s existing PIN sessions. Continue only if this reset is intended.</p>
            <div className="mt-5 flex flex-col-reverse justify-end gap-2 sm:flex-row">
              <Button ref={cancelResetRef} onClick={() => setShowResetConfirmation(false)} type="button" variant="outline">Cancel reset</Button>
              <Button ref={confirmResetRef} disabled={isMutating} loading={isMutating} onClick={() => void confirmReset()} type="button" variant="danger">Confirm reset</Button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
