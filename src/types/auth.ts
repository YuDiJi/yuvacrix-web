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

export interface VerifyTemporaryPinRequest {
  mobile: string;
  temporaryPin: string;
}

export interface VerifyTemporaryPinResponse {
  success: true;
  activationGrant: string;
  expiresInSeconds: 300;
}

export interface ActivatePinRequest {
  grant: string;
  privatePin: string;
}

export interface CompletePinRegistrationRequest {
  mobile: string;
  privatePin: string;
}

export interface ApiErrorBody {
  success?: false;
  code?: string;
  message?: string;
}
