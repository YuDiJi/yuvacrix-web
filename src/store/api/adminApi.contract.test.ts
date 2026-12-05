import { describe, expect, it } from "vitest";
import { adminApi } from "./adminApi";

describe("adminApi backend contract", () => {
  it("exposes only the existing platform-admin session and PIN operations", () => {
    expect(Object.keys(adminApi.endpoints).sort()).toEqual([
      "assignAdminPin",
      "getAdminMe",
      "getAdminUsers",
      "loginAdmin",
      "logoutAdmin",
      "resetAdminPin",
    ]);
  });
});
