"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";

import { cn } from "@/lib/cn";
import {
  isLoginMethodDisabled,
  useActivatePinMutation,
  useVerifyTemporaryPinMutation,
} from "@/store/api/authApi";
import { setCredentials } from "@/store/auth/authSlice";
import { useAppDispatch } from "@/store/hooks";
import { PinInput } from "./PinInput";
import { isValidPrivatePin } from "./privatePinPolicy";

interface PinActivationFlowProps {
  onCancel: () => void;
  onLoginMethodDisabled: () => void | Promise<void>;
}

type FlowStep = "verify-temporary" | "create-private";

function httpStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object" || !("status" in error)) {
    return undefined;
  }
  return typeof error.status === "number" ? error.status : undefined;
}

export function PinActivationFlow({
  onCancel,
  onLoginMethodDisabled,
}: PinActivationFlowProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [verifyTemporaryPin, verification] = useVerifyTemporaryPinMutation();
  const [activatePin, activation] = useActivatePinMutation();
  const { isLoading: verificationIsLoading, reset: resetVerification } =
    verification;
  const { isLoading: activationIsLoading, reset: resetActivation } = activation;
  const [step, setStep] = useState<FlowStep>("verify-temporary");
  const [mobile, setMobile] = useState("");
  const [temporaryPin, setTemporaryPin] = useState("");
  const [privatePin, setPrivatePin] = useState("");
  const [activationGrant, setActivationGrant] = useState<string | null>(null);
  const [grantExpiresAt, setGrantExpiresAt] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mobileDigits = mobile.replace(/[^0-9]/g, "");
  const temporaryPinDigits = temporaryPin.replace(/[^0-9]/g, "");
  const privatePinDigits = privatePin.replace(/[^0-9]/g, "");
  const mobileValid = /^[6-9][0-9]{9}$/.test(mobileDigits);
  const temporaryPinValid = /^[0-9]{6}$/.test(temporaryPinDigits);
  const privatePinValid = isValidPrivatePin(privatePinDigits, mobileDigits);

  useEffect(
    () => () => {
      resetVerification();
      resetActivation();
    },
    [resetVerification, resetActivation],
  );

  useEffect(() => {
    if (
      step !== "create-private" ||
      !activationGrant ||
      grantExpiresAt === null
    ) {
      return;
    }

    const timeout = window.setTimeout(() => {
      resetActivation();
      setActivationGrant(null);
      setGrantExpiresAt(null);
      setPrivatePin("");
      setStep("verify-temporary");
      setErrorMessage(
        "This setup has expired. Ask your administrator for a new temporary PIN.",
      );
    }, Math.max(0, grantExpiresAt - Date.now()));

    return () => window.clearTimeout(timeout);
  }, [step, activationGrant, grantExpiresAt, resetActivation]);

  async function handleVerifyTemporaryPin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mobileValid || !temporaryPinValid || verificationIsLoading) return;
    setErrorMessage(null);

    try {
      const result = await verifyTemporaryPin({
        mobile: mobileDigits,
        temporaryPin: temporaryPinDigits,
      }).unwrap();
      resetVerification();
      setTemporaryPin("");
      setMobile(mobileDigits);
      setActivationGrant(result.activationGrant);
      setGrantExpiresAt(Date.now() + result.expiresInSeconds * 1000);
      setStep("create-private");
    } catch (error) {
      resetVerification();
      setTemporaryPin("");
      if (isLoginMethodDisabled(error)) {
        await onLoginMethodDisabled();
        return;
      }
      const status = httpStatus(error);
      setErrorMessage(
        status === 429
          ? "Too many attempts. Please wait before trying again."
          : status === 503
            ? "Verification is temporarily unavailable. Please try again."
            : "Unable to verify temporary PIN. Check the PIN and try again.",
      );
    }
  }

  function clearActivationGrant() {
    resetActivation();
    setActivationGrant(null);
    setGrantExpiresAt(null);
    setPrivatePin("");
    setStep("verify-temporary");
  }

  async function handleActivatePin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activationGrant || !privatePinValid || activationIsLoading) return;
    setErrorMessage(null);

    try {
      const response = await activatePin({
        grant: activationGrant,
        privatePin: privatePinDigits,
      }).unwrap();
      clearActivationGrant();
      resetVerification();
      dispatch(setCredentials(response));
      router.push(response.user.isProfileCompleted ? "/mode" : "/on-boarding");
    } catch (error) {
      const disabled = isLoginMethodDisabled(error);
      const status = httpStatus(error);
      clearActivationGrant();
      if (disabled) {
        await onLoginMethodDisabled();
        return;
      }
      setErrorMessage(
        status === 429
          ? "Too many attempts. Please wait and ask your administrator for a new temporary PIN."
          : status === 503
            ? "Activation is temporarily unavailable. Ask your administrator for a new temporary PIN."
            : status === 422
              ? "This PIN does not meet the activation requirements. Ask your administrator for a new temporary PIN to restart."
              : "This setup has expired or is no longer valid. Ask your administrator for a new temporary PIN.",
      );
    }
  }

  function cancel() {
    clearActivationGrant();
    resetVerification();
    onCancel();
  }

  return (
    <section className="flex flex-1 flex-col" aria-live="polite">
      <button
        type="button"
        onClick={cancel}
        className="mb-5 inline-flex w-fit items-center gap-2 text-sm font-semibold text-(--color-text-secondary)"
      >
        <ArrowLeft size={16} /> Back to PIN login
      </button>

      {step === "verify-temporary" ? (
        <form onSubmit={handleVerifyTemporaryPin} className="flex flex-1 flex-col">
          <h2 className="font-(family-name:--font-display) text-2xl font-black uppercase text-(--color-text-primary)">
            Verify temporary PIN
          </h2>
          <p className="mt-1 text-sm text-(--color-text-secondary)">
            Enter the mobile number and temporary PIN from your administrator.
          </p>

          <div className="mt-7 flex flex-1 flex-col gap-5">
            <div>
              <label
                htmlFor="activation-mobile-number"
                className="text-section-label mb-2 block"
              >
                Mobile Number
              </label>
              <div className="flex items-center overflow-hidden rounded-2xl border-2 border-(--color-bg-border) focus-within:border-(--color-sky)">
                <div className="flex h-14 shrink-0 items-center gap-1.5 border-r-2 border-(--color-bg-border) bg-(--color-bg-base) px-3.5">
                  <span aria-hidden="true">🇮🇳</span>
                  <span className="font-(family-name:--font-display) font-bold text-(--color-text-primary)">
                    +91
                  </span>
                </div>
                <input
                  id="activation-mobile-number"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  pattern="[6-9][0-9]{9}"
                  maxLength={10}
                  placeholder="99999 99999"
                  value={mobile}
                  disabled={verificationIsLoading}
                  aria-invalid={Boolean(mobile) && !mobileValid}
                  onChange={(event) => {
                    setMobile(event.target.value.replace(/[^0-9]/g, "").slice(0, 10));
                    setTemporaryPin("");
                    setErrorMessage(null);
                    resetVerification();
                  }}
                  className="h-14 flex-1 bg-transparent px-4 font-(family-name:--font-display) text-xl font-bold tracking-[0.08em] text-(--color-text-primary) outline-none placeholder:text-base placeholder:font-medium placeholder:tracking-normal placeholder:text-(--color-text-muted)"
                />
                {mobileValid && (
                  <ShieldCheck size={18} className="mr-3.5 shrink-0 text-(--color-four)" />
                )}
              </div>
              {mobile.length > 0 && !mobileValid && (
                <p role="alert" className="mt-2 text-sm font-medium text-(--color-live)">
                  Enter a valid 10-digit mobile number beginning with 6–9.
                </p>
              )}
            </div>

            <div>
              <label className="text-section-label mb-3 block">
                Enter 6-digit temporary PIN
              </label>
              <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-base) p-4">
                <PinInput
                  value={temporaryPin}
                  onChange={(value) => {
                    setTemporaryPin(value);
                    setErrorMessage(null);
                    resetVerification();
                  }}
                  disabled={verificationIsLoading}
                />
              </div>
            </div>

            {errorMessage && (
              <p role="alert" className="text-sm font-medium text-(--color-live)">
                {errorMessage}
              </p>
            )}

            <div className="flex-1" />
            <button
              type="submit"
              disabled={!mobileValid || !temporaryPinValid || verificationIsLoading}
              className={cn(
                "flex h-14 w-full items-center justify-center gap-2 rounded-2xl",
                "font-(family-name:--font-display) text-lg font-black uppercase tracking-[0.06em] text-white",
                mobileValid && temporaryPinValid && !verificationIsLoading
                  ? "bg-(--color-brand) shadow-(--shadow-button)"
                  : "bg-(--color-bg-border) text-(--color-text-muted)",
              )}
            >
              {verificationIsLoading ? "Verifying…" : "Verify temporary PIN"}
              {!verificationIsLoading && <ArrowRight size={18} />}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleActivatePin} className="flex flex-1 flex-col">
          <h2 className="font-(family-name:--font-display) text-2xl font-black uppercase text-(--color-text-primary)">
            Create your private PIN
          </h2>
          <p className="mt-1 text-sm text-(--color-text-secondary)">
            Choose a six-digit PIN you can remember. Complete setup within five minutes.
          </p>

          <div className="mt-7 flex flex-1 flex-col gap-5">
            <div>
              <label className="text-section-label mb-3 block">
                Enter 6-digit private PIN
              </label>
              <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-base) p-4">
                <PinInput
                  value={privatePin}
                  onChange={(value) => {
                    setPrivatePin(value);
                    setErrorMessage(null);
                    resetActivation();
                  }}
                  disabled={activationIsLoading}
                />
              </div>
              <p className="mt-2 text-xs text-(--color-text-secondary)">
                Avoid repeated, sequential, or mobile-derived PINs.
              </p>
            </div>

            {errorMessage && (
              <p role="alert" className="text-sm font-medium text-(--color-live)">
                {errorMessage}
              </p>
            )}

            <div className="flex-1" />
            <button
              type="submit"
              disabled={!privatePinValid || activationIsLoading || !activationGrant}
              className={cn(
                "flex h-14 w-full items-center justify-center gap-2 rounded-2xl",
                "font-(family-name:--font-display) text-lg font-black uppercase tracking-[0.06em] text-white",
                privatePinValid && !activationIsLoading && activationGrant
                  ? "bg-(--color-brand) shadow-(--shadow-button)"
                  : "bg-(--color-bg-border) text-(--color-text-muted)",
              )}
            >
              {activationIsLoading ? "Activating…" : "Activate PIN"}
              {!activationIsLoading && <ArrowRight size={18} />}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
