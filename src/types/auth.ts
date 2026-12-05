import type { User } from "./user";

export type LoginMethod = "OTP" | "PIN";

export interface LoginPolicyResponse {
  success: true;
  loginMethod: LoginMethod;
}

export interface AuthenticatedUserResponse {
  success: true;
  user: User;
}

export interface LoginPinRequest {
  mobile: string;
  pin: string;
}

export interface ApiErrorBody {
  success?: false;
  code?: string;
  message?: string;
}
