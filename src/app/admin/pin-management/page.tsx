"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AdminPinManagementPanel } from "../_components/AdminPinManagementPanel";
import { Button } from "@/components/common/Button";
import { adminApi, useAssignAdminPinMutation, useGetAdminMeQuery, useLazyGetAdminUsersQuery, useLogoutAdminMutation, useResetAdminPinMutation } from "@/store/api/adminApi";
import { useAppDispatch } from "@/store/hooks";

function LoadingPanel() {
  return (
    <main aria-busy="true" className="mx-auto min-h-screen w-full max-w-3xl px-4 py-10">
      <p className="text-sm text-slate-600">Verifying admin session…</p>
    </main>
  );
}

export default function AdminPinManagementPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { data: authResponse, isLoading: isLoadingAdmin, error: adminError } = useGetAdminMeQuery();
  const [searchUsers, { currentData: usersData, isFetching: isSearching, error: searchError, reset: resetUsers }] = useLazyGetAdminUsersQuery();
  const [assignPin, assignState] = useAssignAdminPinMutation();
  const [resetPin, resetState] = useResetAdminPinMutation();
  const [logoutAdmin] = useLogoutAdminMutation();
  const admin = authResponse?.admin;
  const canReadUsers = admin?.permissions.includes("users.read") ?? false;

  useEffect(() => {
    if (!canReadUsers) resetUsers();
  }, [canReadUsers, resetUsers]);

  if (isLoadingAdmin) return <LoadingPanel />;
  if (!admin) {
    const isUnauthorized = (adminError as { status?: unknown } | undefined)?.status === 401;
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-start justify-center px-4 py-10">
        <h1 className="text-2xl font-bold text-slate-950">Admin session unavailable</h1>
        <p className="mt-2 text-sm text-slate-700">
          {isUnauthorized
            ? "Sign in again to continue."
            : "We could not verify your admin session. Try again."}
        </p>
        <Button className="mt-5" onClick={() => router.replace("/admin/login")} type="button">
          Go to admin sign in
        </Button>
      </main>
    );
  }

  async function assign(userId: string, reason: string) {
    try {
      const response = await assignPin({ userId, reason }).unwrap();
      return response.temporaryPin;
    } finally {
      assignState.reset();
    }
  }

  async function reset(userId: string, reason: string) {
    try {
      const response = await resetPin({ userId, reason }).unwrap();
      return response.temporaryPin;
    } finally {
      resetState.reset();
    }
  }

  async function logout() {
    await logoutAdmin().unwrap();
    dispatch(adminApi.util.resetApiState());
    router.replace("/admin/login");
  }

  return (
    <AdminPinManagementPanel
      admin={admin}
      isSearching={isSearching}
      onAssign={assign}
      onLogout={logout}
      onReset={reset}
      onSearch={(search) => {
        if (canReadUsers) void searchUsers({ search, skip: 0, limit: 20 });
      }}
      searchError={searchError}
      users={canReadUsers ? usersData?.items ?? [] : []}
    />
  );
}
