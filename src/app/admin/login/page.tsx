"use client";

import { useRouter } from "next/navigation";
import { AdminLoginForm } from "../_components/AdminLoginForm";
import { useLoginAdminMutation } from "@/store/api/adminApi";

export default function AdminLoginPage() {
  const router = useRouter();
  const [loginAdmin, { isLoading, reset }] = useLoginAdminMutation();

  async function login(credentials: { email: string; password: string }) {
    try {
      await loginAdmin(credentials).unwrap();
    } finally {
      reset();
    }
  }

  return (
    <AdminLoginForm
      isLoading={isLoading}
      onAuthenticated={() => router.replace("/admin/pin-management")}
      onLogin={login}
    />
  );
}
