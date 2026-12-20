import type {
  ForgotPasswordInput,
  ForgotPasswordResult,
  LoginInput,
  LoginResult,
  RecoveryStatusResult,
  ResendVerificationInput,
  ResendVerificationResult,
  ResetPasswordInput,
  ResetPasswordResult,
  SignupInput,
  SignupResult,
  VerificationStatusResult,
} from "@/lib/auth/contracts";
import { requestIntegration } from "./http";

/**
 * Typed Prompt 6 boundary. The same-origin handlers currently return an
 * explicit not_configured response; no mock account or session is created.
 */
export async function signupSeller(input: SignupInput) {
  return requestIntegration<SignupResult>("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function loginSeller(input: LoginInput) {
  return requestIntegration<LoginResult>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function requestPasswordReset(input: ForgotPasswordInput) {
  return requestIntegration<ForgotPasswordResult>("/api/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updatePassword(input: ResetPasswordInput) {
  return requestIntegration<ResetPasswordResult>("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function resendVerification(input: ResendVerificationInput) {
  return requestIntegration<ResendVerificationResult>("/api/auth/resend-verification", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getVerificationStatus() {
  return requestIntegration<VerificationStatusResult>("/api/auth/verification-status", {
    cache: "no-store",
  });
}

export async function getRecoveryStatus() {
  return requestIntegration<RecoveryStatusResult>("/api/auth/recovery-status", {
    cache: "no-store",
  });
}
