"use client";

import { FormEvent, useState } from "react";
import { Button } from "@/components/common/Button";

export interface AdminLoginFormProps {
  onLogin: (credentials: { email: string; password: string }) => Promise<void>;
  onAuthenticated: () => void;
  isLoading: boolean;
}

export function AdminLoginForm({
  onLogin,
  onAuthenticated,
  isLoading,
}: AdminLoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onLogin({ email: email.trim(), password });
      setPassword("");
      onAuthenticated();
    } catch {
      setPassword("");
      setError("Unable to sign in with those details.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md items-center px-4 py-10">
      <section className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
          YuvaCrix administration
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-950">Admin sign in</h1>
        <p className="mt-2 text-sm text-slate-600">
          Use your platform-admin account to continue.
        </p>
        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="admin-email">
              Admin email
            </label>
            <input
              autoComplete="username"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              id="admin-email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="admin-password">
              Password
            </label>
            <input
              autoComplete="current-password"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              id="admin-password"
              minLength={12}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </div>
          {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
          <Button
            className="w-full"
            disabled={submitting || isLoading}
            loading={submitting || isLoading}
            type="submit"
          >
            Sign in
          </Button>
        </form>
      </section>
    </main>
  );
}
