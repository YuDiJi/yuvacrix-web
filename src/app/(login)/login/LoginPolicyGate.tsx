"use client";

import { useGetLoginPolicyQuery } from "@/store/api/authApi";
import { LoginForm } from "./Loginform";
import { PinLoginForm } from "./PinLoginForm";

export function LoginPolicyGate() {
  const { data, isLoading, isFetching, isError, refetch } =
    useGetLoginPolicyQuery(undefined, {
      refetchOnMountOrArgChange: true,
    });

  async function refreshPolicy() {
    await refetch();
  }

  if (isLoading || isFetching) {
    return (
      <div role="status" aria-live="polite" className="py-8 text-center">
        <span className="mx-auto block h-6 w-6 animate-spin rounded-full border-2 border-(--color-bg-border) border-t-(--color-brand)" />
        <p className="mt-3 text-sm text-(--color-text-secondary)">
          Checking login method…
        </p>
      </div>
    );
  }

  if (isError || !data || !["OTP", "PIN"].includes(data.loginMethod)) {
    return (
      <div className="py-5 text-center">
        <p role="alert" className="text-sm font-medium text-(--color-live)">
          Login is unavailable right now. Please try again.
        </p>
        <button
          type="button"
          onClick={() => void refreshPolicy()}
          className="mt-4 h-11 rounded-xl bg-(--color-brand) px-6 font-bold text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return data.loginMethod === "OTP" ? (
    <LoginForm onLoginMethodDisabled={refreshPolicy} />
  ) : (
    <PinLoginForm onLoginMethodDisabled={refreshPolicy} />
  );
}
